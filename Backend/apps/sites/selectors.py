from django.db.models import Count, Prefetch, Q, QuerySet
from django.utils import timezone

from .models import (
    ConstructionSite,
    Contractor,
    Locality,
    Milestone,
    ProgressRecord,
    PublicEntity,
    RoadClosure,
    SiteImage,
    )

# ---------------------------------------------------------------------------
# Construction sites
# ---------------------------------------------------------------------------

def list_sites(
    *,
    locality_id: int | None = None,
    status: str | None = None,
    site_type: str | None = None,
    contractor_id: int | None = None,
    responsible_entity_id: int | None = None,
    search: str | None = None,
) -> QuerySet[ConstructionSite]:
    
    qs = ConstructionSite.objects.select_related("locality", "contractor", "responsible_entity")
    
    if locality_id:
        qs = qs.filter(locality_id=locality_id)
    if status:
        qs = qs.filter(status=status)
    if site_type:
        qs = qs.filter(type=site_type)
    if contractor_id:
        qs = qs.filter(contractor_id=contractor_id)
    if responsible_entity_id:
        qs = qs.filter(responsible_entity_id=responsible_entity_id)
    if search:
        qs = qs.filter(Q(name__icontains=search) | Q(description__icontains=search))
    return qs.order_by("name")

def list_sites_for_map(
    *, locality_id: int | None = None, status: str | None = None, site_type: str | None = None
):
    qs = list_sites(locality_id=locality_id, status=status, site_type=site_type)
    return qs.values(
        "id", "name", "type", "status", "geometry_kind", "geometry", "physical_progress"
        )


# BR-15: a site is active when it has a start date, is not finished and its progress is below 100%.
ACTIVE_SITE_FILTER = (
    Q(start_date__isnull=False)
    & ~Q(status=ConstructionSite.Status.FINISHED)
    & (Q(physical_progress__lt=100) | Q(physical_progress__isnull=True))  # unknown progress counts as active
)


def list_active_sites(**filters) -> QuerySet[ConstructionSite]:
    """Same filters as list_sites(), restricted to active sites (BR-15, BR-16)."""
    return list_sites(**filters).filter(ACTIVE_SITE_FILTER)


def list_active_sites_for_map(**filters):
    """Same as list_sites_for_map(), restricted to active sites (BR-15)."""
    return list_sites_for_map(**filters).filter(ACTIVE_SITE_FILTER)


def is_site_active(site: ConstructionSite) -> bool:
    """BR-15 for one already loaded site (no query)."""
    return (
        site.start_date is not None
        and site.status != ConstructionSite.Status.FINISHED
        and (site.physical_progress is None or site.physical_progress < 100)
    )


def get_site(site_id: int) -> ConstructionSite:
    return ConstructionSite.objects.select_related("locality", "contractor", "responsible_entity").get(pk=site_id)

def get_site_detail(site_id: int) -> ConstructionSite:
    return(
        ConstructionSite.objects.select_related(
            "locality", "contractor", "responsible_entity"
            )
            .prefetch_related(
                Prefetch("milestones", queryset=Milestone.objects.order_by("planned_date")),
                Prefetch("images", queryset=SiteImage.objects.order_by("-uploaded_at")),
                Prefetch("road_closures", queryset=active_road_closures_queryset()),
            )
            .get(pk=site_id)
        )

def site_exists(site_id: int) -> bool:
    return ConstructionSite.objects.filter(pk=site_id).exists()

def get_sites_for_comparison(site_ids: list[int]) -> QuerySet[ConstructionSite]:
    return (
        ConstructionSite.objects.select_related(
            "locality", "contractor", "responsible_entity"
        )
        .filter(pk__in=site_ids)
        .order_by("name")
    )

# ---------------------------------------------------------------------------
# Progress history and milestones
# ---------------------------------------------------------------------------

def get_progress_history(site_id: int) -> QuerySet[ProgressRecord]:
    return (
        ProgressRecord.objects.filter(construction_site_id=site_id)
        .select_related("registered_by")
        .order_by("recorded_at")
    )

def get_latest_progress(site_id: int) -> ProgressRecord | None:
    return (
        ProgressRecord.objects.filter(construction_site_id=site_id)
        .order_by("-recorded_at")
        .first()
    )

def list_milestones(site_id: int, *, completed: bool | None = None) -> QuerySet[Milestone]:
    qs = Milestone.objects.filter(construction_site_id=site_id)
    
    if completed is True:
        qs = qs.filter(actual_date__isnull=False)
    elif completed is False:
        qs = qs.filter(actual_date__isnull=True)
    return qs.order_by("planned_date")

def get_milestone(milestone_id: int) -> Milestone:
    """Raises Milestone.DoesNotExist."""
    return Milestone.objects.select_related("construction_site").get(pk=milestone_id)

# ---------------------------------------------------------------------------
# Road closures
# ---------------------------------------------------------------------------

def active_road_closures_queryset() -> QuerySet[RoadClosure]:
    today = timezone.localdate()
    return RoadClosure.objects.filter(start_date__lte=today).filter(
        Q(end_date__isnull=True) | Q(end_date__gte=today)
    )

def list_active_road_closures(*, locality_id: int | None = None) -> QuerySet[RoadClosure]:
    qs = active_road_closures_queryset().select_related("construction_site")
    if locality_id:
        qs = qs.filter(construction_site__locality_id=locality_id)
    return qs.order_by("-start_date")

def list_road_closures(site_id: int) -> QuerySet[RoadClosure]:
    return RoadClosure.objects.filter(construction_site_id=site_id).order_by("-start_date")

def get_road_closure(closure_id: int) -> RoadClosure:
    """Raises RoadClosure.DoesNotExist."""
    return RoadClosure.objects.select_related("construction_site").get(pk=closure_id)

# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------

def list_site_images(site_id: int) -> QuerySet[SiteImage]:
    return SiteImage.objects.filter(construction_site_id=site_id).order_by("-uploaded_at")

def get_site_image(image_id: int) -> SiteImage:
    """Raises SiteImage.DoesNotExist."""
    return SiteImage.objects.select_related("construction_site").get(pk=image_id)

# ---------------------------------------------------------------------------
# Catalogs (for filter dropdowns)
# ---------------------------------------------------------------------------

def list_localities(*, with_site_count: bool = False) -> QuerySet[Locality]:
    qs = Locality.objects.all()
    if with_site_count:
        qs = qs.annotate(site_count=Count("sites"))
    return qs.order_by("name")

def list_contractors() -> QuerySet[Contractor]:
    return Contractor.objects.order_by("name")

def list_public_entities() -> QuerySet[PublicEntity]:
    return PublicEntity.objects.order_by("name")

def count_sites_by_status() -> dict[str, int]:
    rows = ConstructionSite.objects.values("status").annotate(total=Count("id"))
    return {row["status"]: row["total"] for row in rows}


def count_sites_by_locality_and_status() -> QuerySet[Locality]:
    """Every locality, also those without sites, with its number of sites per status.

    Counts all sites (not only the active ones of BR-15): planned sites usually have no
    start date yet and would be missing otherwise. Each status adds an annotation
    named count_<status> (count_planned, count_in_progress...), plus total.
    """
    per_status = {
        f"count_{value.lower()}": Count("sites", filter=Q(sites__status=value))
        for value in ConstructionSite.Status.values
    }
    return Locality.objects.annotate(**per_status, total=Count("sites")).order_by("name")
