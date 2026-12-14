"""Write operations and business rules of the sites module.

Rules:
- Every create/update/delete of sites data goes through this file (Facade pattern):
  views, the admin and other modules never write the models directly.
- Services do not check permissions (the view does) and do not know about HTTP.
  They raise django.core.exceptions.ValidationError when a business rule fails.
"""
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import validate_image_file_extension
from django.db import transaction
from django.utils import timezone
from PIL import Image

from . import events
from .models import (
    ConstructionSite,
    GeometryKind,
    Milestone,
    ProgressRecord,
    RoadClosure,
    SiteImage,
)

Status = ConstructionSite.Status

# Fields an administrator may change with update_site().
# physical_progress and estimated_end_date change only through register_progress() (BR-22).
EDITABLE_SITE_FIELDS = {
    "name", "description", "type", "status",
    "geometry_kind", "geometry",
    "budget", "start_date", "contractual_end_date",
    "locality", "contractor", "responsible_entity",
}

# Statuses that do not accept new progress records.
CLOSED_STATUSES = {Status.FINISHED, Status.SUSPENDED}

MAX_IMAGE_SIZE = 5 * 1024 * 1024  # 5 MB (Nginx accepts up to 10 MB per request)

GEOJSON_TYPE_BY_KIND = {
    GeometryKind.POINT: "Point",
    GeometryKind.LINE: "LineString",
}


# ---------------------------------------------------------------------------
# Internal helpers
# ---------------------------------------------------------------------------

def _validate_geometry(kind, geometry, field):
    """The GeoJSON type must match the declared kind (POINT -> Point, LINE -> LineString)."""
    expected = GEOJSON_TYPE_BY_KIND.get(kind)
    if not isinstance(geometry, dict) or geometry.get("type") != expected:
        raise ValidationError({field: f"Expected a GeoJSON {expected} for kind {kind}."})
    coordinates = geometry.get("coordinates")
    if not isinstance(coordinates, list) or not coordinates:
        raise ValidationError({field: "GeoJSON coordinates are missing."})
    if kind == GeometryKind.LINE and len(coordinates) < 2:
        raise ValidationError({field: "A line needs at least two points."})


def _touch(site, data_source=None):
    """BR-21: record the date (and optionally the source) of the last data update."""
    site.last_data_update = timezone.localdate()
    fields = ["last_data_update"]
    if data_source:
        site.data_source = data_source
        fields.append("data_source")
    site.save(update_fields=fields)


def _delete_file_after_commit(field_file):
    """Remove a stored file only once the database change is committed."""
    if field_file:
        storage, name = field_file.storage, field_file.name
        transaction.on_commit(lambda: storage.delete(name))


# ---------------------------------------------------------------------------
# Public validators (used by the services below and by the admin forms)
# ---------------------------------------------------------------------------

def validate_site_rules(*, status, start_date, geometry_kind, geometry) -> None:
    """Rules of a site that the database constraints cannot express.

    - The GeoJSON geometry must match its kind.
    - BR-15: an in-progress site must have a start date.
    """
    _validate_geometry(geometry_kind, geometry, "geometry")
    if status == Status.IN_PROGRESS and start_date is None:
        raise ValidationError({"start_date": "An in-progress site must have a start date."})


def validate_road_section(*, road_section_kind, road_section) -> None:
    _validate_geometry(road_section_kind, road_section, "road_section")


def validate_completion_date(actual_date) -> None:
    """BR-23: a milestone cannot be completed in the future."""
    if actual_date and actual_date > timezone.localdate():
        raise ValidationError({"actual_date": "The completion date cannot be in the future."})


def validate_image(image) -> None:
    """Size limit, image extension and real image content.

    The model's ImageField does not check any of this (only the form field does),
    so services must do it explicitly.
    """
    if not image:
        return
    if image.size > MAX_IMAGE_SIZE:
        raise ValidationError({"image": "The image cannot be larger than 5 MB."})
    try:
        validate_image_file_extension(image)
    except ValidationError as error:
        raise ValidationError({"image": error.messages})
    try:
        image.seek(0)
        Image.open(image).verify()  # rejects files renamed to .jpg/.png that are not images
    except Exception:
        raise ValidationError({"image": "The file is not a valid image."})
    finally:
        image.seek(0)


# ---------------------------------------------------------------------------
# Construction sites
# ---------------------------------------------------------------------------

@transaction.atomic
def create_site(*, data_source: str, **fields) -> ConstructionSite:
    """Create a site. Progress always starts at 0; it changes only by registering progress."""
    unknown = set(fields) - EDITABLE_SITE_FIELDS - {"estimated_end_date"}
    if unknown:
        raise ValidationError(f"Fields not allowed on creation: {', '.join(sorted(unknown))}.")

    site = ConstructionSite(
        **fields,
        physical_progress=Decimal("0"),
        data_source=data_source,
        last_data_update=timezone.localdate(),
    )
    validate_site_rules(
        status=site.status, start_date=site.start_date,
        geometry_kind=site.geometry_kind, geometry=site.geometry,
    )
    site.full_clean()  # field types, choices and CHECK constraints
    site.save()
    return site


@transaction.atomic
def update_site(*, site: ConstructionSite, data_source: str, **fields) -> ConstructionSite:
    """Update the editable fields of a site and record the data source (BR-21)."""
    forbidden = set(fields) - EDITABLE_SITE_FIELDS
    if forbidden:
        raise ValidationError(
            f"These fields cannot be edited directly: {', '.join(sorted(forbidden))}."
        )

    for name, value in fields.items():
        setattr(site, name, value)
    site.data_source = data_source
    site.last_data_update = timezone.localdate()

    validate_site_rules(
        status=site.status, start_date=site.start_date,
        geometry_kind=site.geometry_kind, geometry=site.geometry,
    )
    site.full_clean()
    site.save()
    return site


def delete_site(*, site: ConstructionSite) -> None:
    """BR-25: the database cascades to progress, milestones, closures, images and participation.
    Image files are removed from storage after the commit."""
    with transaction.atomic():
        for image in site.images.all():
            _delete_file_after_commit(image.image)
        site.delete()


# ---------------------------------------------------------------------------
# Progress (BR-22)
# ---------------------------------------------------------------------------

def validate_new_progress(*, site: ConstructionSite, progress, estimated_end_date) -> Decimal:
    """Check the progress rules without writing anything (also used by the admin form).

    - Finished or suspended sites do not accept progress.
    - Progress is between 0 and 100 and never lower than the current one.
    - The estimated end date cannot be before the start date (or today, if the site has not started).
    """
    if site.status in CLOSED_STATUSES:
        raise ValidationError(
            {"construction_site": f"Cannot register progress on a {site.get_status_display().lower()} site."}
        )

    progress = Decimal(str(progress))
    if not Decimal("0") <= progress <= Decimal("100"):
        raise ValidationError({"physical_progress": "Progress must be between 0 and 100."})
    if site.physical_progress is not None and progress < site.physical_progress:
        raise ValidationError(
            {"physical_progress": f"Progress cannot be lower than the current one ({site.physical_progress}%)."}
        )

    start = site.start_date or timezone.localdate()
    if estimated_end_date < start:
        raise ValidationError(
            {"estimated_end_date": "The estimated end date cannot be before the start date."}
        )
    return progress


@transaction.atomic
def register_progress(*, site: ConstructionSite, progress, estimated_end_date, admin) -> ProgressRecord:
    """Store a new progress record and update the site's current progress (BR-22).

    A planned site becomes active (IN_PROGRESS) with its first progress record;
    if it had no start date, today becomes its start date (BR-15).
    A site that reaches 100% becomes FINISHED.
    Once the transaction commits, the progress event is published (Observer, events.py).
    """
    # Lock the row so two simultaneous registrations cannot both pass the "not lower" check.
    site = ConstructionSite.objects.select_for_update().get(pk=site.pk)
    progress = validate_new_progress(site=site, progress=progress, estimated_end_date=estimated_end_date)

    record = ProgressRecord.objects.create(
        construction_site=site,
        physical_progress=progress,
        estimated_end_date=estimated_end_date,
        registered_by=admin,
    )

    site.physical_progress = progress
    site.estimated_end_date = estimated_end_date
    site.last_data_update = timezone.localdate()
    fields = ["physical_progress", "estimated_end_date", "last_data_update"]
    if site.status == Status.PLANNED:
        site.status = Status.IN_PROGRESS
        if site.start_date is None:
            site.start_date = timezone.localdate()
            fields.append("start_date")
    if progress == Decimal("100"):
        site.status = Status.FINISHED
    if site.status != Status.PLANNED and "status" not in fields:
        fields.append("status")
    site.save(update_fields=fields)

    transaction.on_commit(lambda: events.notify_progress_registered(record))
    return record


# ---------------------------------------------------------------------------
# Milestones (BR-23)
# ---------------------------------------------------------------------------

@transaction.atomic
def add_milestone(*, site: ConstructionSite, name: str, planned_date, actual_date=None) -> Milestone:
    milestone = Milestone(
        construction_site=site, name=name, planned_date=planned_date, actual_date=actual_date
    )
    milestone.full_clean()
    milestone.save()
    _touch(site)
    return milestone


@transaction.atomic
def complete_milestone(*, milestone: Milestone, actual_date=None) -> Milestone:
    """A milestone is completed when it gets its actual date (BR-23)."""
    if milestone.is_completed:
        raise ValidationError({"actual_date": "This milestone is already completed."})
    actual_date = actual_date or timezone.localdate()
    validate_completion_date(actual_date)

    milestone.actual_date = actual_date
    milestone.save(update_fields=["actual_date"])
    _touch(milestone.construction_site)
    return milestone


@transaction.atomic
def delete_milestone(*, milestone: Milestone) -> None:
    site = milestone.construction_site
    milestone.delete()
    _touch(site)


# ---------------------------------------------------------------------------
# Road closures (BR-24)
# ---------------------------------------------------------------------------

@transaction.atomic
def create_road_closure(
    *, site: ConstructionSite, road_section_kind, road_section, description, start_date, end_date=None
) -> RoadClosure:
    """end_date=None means the closure stays in force indefinitely (BR-24)."""
    closure = RoadClosure(
        construction_site=site,
        road_section_kind=road_section_kind,
        road_section=road_section,
        description=description,
        start_date=start_date,
        end_date=end_date,
    )
    validate_road_section(road_section_kind=road_section_kind, road_section=road_section)
    closure.full_clean()  # includes end_date >= start_date
    closure.save()
    _touch(site)
    return closure


@transaction.atomic
def end_road_closure(*, closure: RoadClosure, end_date=None) -> RoadClosure:
    """Set or bring forward the end of a closure (default: today)."""
    end_date = end_date or timezone.localdate()
    if end_date < closure.start_date:
        raise ValidationError({"end_date": "The end date cannot be before the start date."})
    if closure.end_date is not None and closure.end_date < timezone.localdate():
        raise ValidationError({"end_date": "This closure has already ended."})

    closure.end_date = end_date
    closure.save(update_fields=["end_date"])
    _touch(closure.construction_site)
    return closure


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------

@transaction.atomic
def add_site_image(*, site: ConstructionSite, image, caption=None) -> SiteImage:
    validate_image(image)

    site_image = SiteImage(construction_site=site, image=image, caption=caption)
    site_image.full_clean()
    site_image.save()
    _touch(site)
    return site_image


@transaction.atomic
def delete_site_image(*, site_image: SiteImage) -> None:
    site = site_image.construction_site
    _delete_file_after_commit(site_image.image)
    site_image.delete()
    _touch(site)
