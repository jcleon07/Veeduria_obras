from apps.participation.selectors import get_rating_summary
from apps.sites.selectors import get_site_detail


def get_site_sheet_data(site_id: int) -> dict:
    """Everything the site data sheet shows (BR-05). Raises ConstructionSite.DoesNotExist."""
    site = get_site_detail(site_id)
    return {
        "site": site,
        "milestones": list(site.milestones.all()),
        "road_closures": list(site.road_closures.all()),
        "rating": get_rating_summary(site),
        "planned_progress": site.planned_progress(),
        "performance_index": site.performance_index(),
    }