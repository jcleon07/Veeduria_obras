"""Create the sources of each site from the GeoJSON file and the data already loaded.

Usage:
    python manage.py seed_source_links                         # uses data/sites.geojson
    python manage.py seed_source_links otro_archivo.geojson

- Pages: the URLs of each feature's "sources" list that come from an accepted site
  (official, trusted or press; see sources/trust.py). The datos.gov.co API URL is skipped.
- SECOP II contracts: the contract numbers written in data_source ("SECOP II contrato IDU-1771-2023 (...)"),
  in the description ("Contrato IDU-1771-2023") or in the verification notes.
Running it again does not duplicate anything.
"""
import json
import re
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError

from apps.datasync.models import SourceLink
from apps.datasync.sources import trust
from apps.sites.models import ConstructionSite

CONTRACT_PATTERNS = [
    re.compile(r"SECOP II contrato\s+([^\s(;]+(?:\s[^\s(;]+)*?)\s*\("),
    re.compile(r"[Cc]ontrato(?: de obra)?(?: No\.?| n\.?º)?\s+((?:[A-Z]{2,}[A-Z0-9]*-)+\d{1,5}-\d{4}|\d{2,5}-\d{4})\b"),
]
SKIPPED_URLS = ("datos.gov.co/resource/",)


def contract_references(*texts: str) -> set[str]:
    found = set()
    for text in texts:
        for pattern in CONTRACT_PATTERNS:
            for match in pattern.finditer(text or ""):
                found.add(match.group(1).strip().rstrip("."))
    return found


class Command(BaseCommand):
    help = "Crea las fuentes (contratos SECOP II y páginas) que revisa la actualización automática."

    def add_arguments(self, parser):
        parser.add_argument("path", nargs="?", default=str(Path(settings.BASE_DIR) / "data" / "sites.geojson"))

    def handle(self, *args, path, **options):
        features = {}
        file = Path(path)
        if file.exists():
            try:
                data = json.loads(file.read_text(encoding="utf-8"))
            except ValueError as error:
                raise CommandError(f"El archivo no es JSON válido: {error}") from error
            features = {f["properties"]["name"]: f["properties"] for f in data.get("features", []) if f.get("properties", {}).get("name")}
        else:
            self.stdout.write(self.style.WARNING(f"No existe {path}: solo se usan los datos de la base de datos."))

        created = {SourceLink.Kind.PAGE: 0, SourceLink.Kind.SECOP_CONTRACT: 0}
        for site in ConstructionSite.objects.all():
            props = features.get(site.name, {})
            notes = " ".join(props.get("verification_notes", []) or [])
            for reference in contract_references(site.data_source, site.description, props.get("data_source", ""), notes):
                _, new = SourceLink.objects.get_or_create(
                    construction_site=site, kind=SourceLink.Kind.SECOP_CONTRACT, value=reference[:500],
                )
                created[SourceLink.Kind.SECOP_CONTRACT] += new
            for url in props.get("sources", []) or []:
                if any(skip in url for skip in SKIPPED_URLS) or trust.classify(url)[0] is None:
                    continue
                _, new = SourceLink.objects.get_or_create(
                    construction_site=site, kind=SourceLink.Kind.PAGE, value=url[:500],
                )
                created[SourceLink.Kind.PAGE] += new

        self.stdout.write(self.style.SUCCESS(
            f"Fuentes nuevas: {created[SourceLink.Kind.SECOP_CONTRACT]} contratos SECOP II y "
            f"{created[SourceLink.Kind.PAGE]} páginas."
        ))
