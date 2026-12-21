"""Loads real construction sites from a GeoJSON file prepared by the team.

    python manage.py load_sites data/sites.geojson             # create the new sites
    python manage.py load_sites data/sites.geojson --update    # also update existing ones
    python manage.py load_sites data/sites.geojson --dry-run   # only validate the file

The file format is documented in apps/sites/importers.py; data/sites.template.geojson
is a starting point. Each feature is loaded on its own: an invalid feature is
reported and the rest are still loaded. Sites are matched by name.
"""
import json
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management import call_command
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.sites import services
from apps.sites.importers import SiteFeatureAdapter, get_or_create_contractor, get_or_create_entity
from apps.sites.models import ConstructionSite, Locality, ProgressRecord


class _DryRunRollback(Exception):
    """Raised inside the transaction to undo a feature in --dry-run mode."""


def _messages(error):
    if hasattr(error, "message_dict"):
        return "; ".join(f"{key}: {' '.join(values)}" for key, values in error.message_dict.items())
    return " ".join(error.messages)


def _apply_progress(site, progress, estimated_end_date):
    """Store the progress reported by the source as a history record (BR-22).

    It does not go through services.register_progress() because the source may
    describe a site that is already suspended or finished.
    Unknown progress (None) leaves the site as it is. Without an estimated end date
    the progress is stored on the site but no history record is created.
    """
    if progress is None:
        return
    current = site.physical_progress
    if current is not None and progress < current:
        raise ValidationError(
            {"physical_progress": f"Lower than the current progress ({current}%)."}
        )
    has_history = site.progress_records.exists()
    if progress == current and has_history:
        return
    fields = ["physical_progress"]
    if estimated_end_date is not None:
        if progress > 0 or has_history:
            ProgressRecord.objects.create(
                construction_site=site,
                physical_progress=progress,
                estimated_end_date=estimated_end_date,
            )
        site.estimated_end_date = estimated_end_date
        fields.append("estimated_end_date")
    site.physical_progress = progress
    site.save(update_fields=fields)


class Command(BaseCommand):
    help = "Loads real construction sites from a GeoJSON file (see apps/sites/importers.py)."

    def add_arguments(self, parser):
        parser.add_argument("path", help="GeoJSON FeatureCollection, relative to the Backend folder.")
        parser.add_argument("--update", action="store_true", help="Update sites that already exist.")
        parser.add_argument("--dry-run", action="store_true", help="Validate the file without saving anything.")

    def handle(self, *args, **options):
        features = self._read_features(options["path"])
        if not Locality.objects.exists():
            call_command("load_localities", stdout=self.stdout)

        counts = {"created": 0, "updated": 0, "skipped": 0}
        errors = []
        for number, feature in enumerate(features, start=1):
            name = (feature.get("properties") or {}).get("name") or "(no name)"
            try:
                with transaction.atomic():
                    outcome = self._load_feature(feature, update=options["update"])
                    if options["dry_run"]:
                        raise _DryRunRollback(outcome)
            except _DryRunRollback as rollback:
                outcome = rollback.args[0]
            except ValidationError as error:
                errors.append(f"  #{number} {name}: {_messages(error)}")
                continue
            counts[outcome] += 1

        prefix = "[dry run] nothing was saved. Would have: " if options["dry_run"] else ""
        self.stdout.write(self.style.SUCCESS(
            f"{prefix}{counts['created']} created, {counts['updated']} updated, "
            f"{counts['skipped']} skipped (already exist), {len(errors)} with errors."
        ))
        if errors:
            self.stderr.write("Features with errors:\n" + "\n".join(errors))
            raise CommandError(f"{len(errors)} feature(s) could not be loaded.")

    def _read_features(self, path):
        file_path = Path(path)
        if not file_path.exists():
            raise CommandError(f"File not found: {path}")
        try:
            data = json.loads(file_path.read_text(encoding="utf-8"))
        except json.JSONDecodeError as error:
            raise CommandError(f"Invalid JSON: {error}")
        if data.get("type") != "FeatureCollection" or not isinstance(data.get("features"), list):
            raise CommandError("The file must be a GeoJSON FeatureCollection.")
        return data["features"]

    def _load_feature(self, feature, *, update):
        data = SiteFeatureAdapter(feature).adapt()
        site = ConstructionSite.objects.filter(name=data.site_fields["name"]).first()
        if site is not None and not update:
            return "skipped"

        fields = {
            **data.site_fields,
            "contractor": get_or_create_contractor(data.contractor),
            "responsible_entity": get_or_create_entity(data.entity),
        }

        estimated_end_date = fields.pop("estimated_end_date")
        if site is None:
            site = services.create_site(
                data_source=data.data_source, estimated_end_date=estimated_end_date, **fields
            )
            outcome = "created"
            if data.physical_progress is None:
                site.physical_progress = None  # unknown in the source: shown as "Sin dato"
                site.save(update_fields=["physical_progress"])
        else:
            site = services.update_site(site=site, data_source=data.data_source, **fields)
            outcome = "updated"

        _apply_progress(site, data.physical_progress, estimated_end_date)
        site.last_data_update = data.last_data_update  # date reported by the source (BR-21)
        site.save(update_fields=["last_data_update"])
        return outcome
