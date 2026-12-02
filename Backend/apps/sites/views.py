"""Read-only API views for the sites module.

- Views are thin: they get data from selectors and render it with serializers.
- DRF generic views fix the request algorithm; each view only fills in its hooks
  (get_queryset / get_object): Template Method pattern.
- Permissions, filters and pagination are interchangeable strategies set per view:
  Strategy pattern.
"""
from rest_framework.exceptions import NotFound
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny
from django_filters.rest_framework import DjangoFilterBackend

from . import selectors
from .filters import RoadClosureFilter, SiteFilter
from .models import ConstructionSite
from .serializers import (
    ActiveRoadClosureSerializer,
    ContractorSerializer,
    LocalityWithCountSerializer,
    ProgressRecordSerializer,
    PublicEntitySerializer,
    SiteDetailSerializer,
    SiteListSerializer,
    SiteMapSerializer,
)


# ---------------------------------------------------------------------------
# Construction sites
# ---------------------------------------------------------------------------

class SiteListView(ListAPIView):
    """GET /api/v1/sites/  — paginated list of active sites (BR-15, BR-16) with filters, search and ordering."""
    permission_classes = [AllowAny]
    serializer_class = SiteListSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = SiteFilter
    search_fields = ["name", "description"]
    ordering_fields = ["name", "start_date", "estimated_end_date", "physical_progress", "budget"]
    ordering = ["name"]

    def get_queryset(self):
        return selectors.list_active_sites()


class SiteMapView(ListAPIView):
    """GET /api/v1/sites/map/  — every active site (BR-15) with its geometry, not paginated."""
    permission_classes = [AllowAny]
    serializer_class = SiteMapSerializer
    pagination_class = None
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_class = SiteFilter
    search_fields = ["name", "description"]

    def get_queryset(self):
        return selectors.list_active_sites_for_map()


class SiteDetailView(RetrieveAPIView):
    """GET /api/v1/sites/<id>/  — full site with milestones, images and active closures."""
    permission_classes = [AllowAny]
    serializer_class = SiteDetailSerializer

    def get_object(self):
        try:
            return selectors.get_site_detail(self.kwargs["pk"])
        except ConstructionSite.DoesNotExist:
            raise NotFound("Construction site not found.")


class SiteProgressView(ListAPIView):
    """GET /api/v1/sites/<id>/progress/  — progress history, oldest first."""
    permission_classes = [AllowAny]
    serializer_class = ProgressRecordSerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        site_id = self.kwargs["pk"]
        if not selectors.site_exists(site_id):
            raise NotFound("Construction site not found.")
        return selectors.get_progress_history(site_id)


# ---------------------------------------------------------------------------
# Road closures
# ---------------------------------------------------------------------------

class ActiveRoadClosureListView(ListAPIView):
    """GET /api/v1/sites/road-closures/active/  — closures in force today (BR-24)."""
    permission_classes = [AllowAny]
    serializer_class = ActiveRoadClosureSerializer
    pagination_class = None
    filter_backends = [DjangoFilterBackend]
    filterset_class = RoadClosureFilter

    def get_queryset(self):
        return selectors.list_active_road_closures()


# ---------------------------------------------------------------------------
# Catalogs (for the frontend filter dropdowns)
# ---------------------------------------------------------------------------

class LocalityListView(ListAPIView):
    """GET /api/v1/sites/localities/"""
    permission_classes = [AllowAny]
    serializer_class = LocalityWithCountSerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return selectors.list_localities(with_site_count=True)


class ContractorListView(ListAPIView):
    """GET /api/v1/sites/contractors/"""
    permission_classes = [AllowAny]
    serializer_class = ContractorSerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return selectors.list_contractors()


class PublicEntityListView(ListAPIView):
    """GET /api/v1/sites/entities/"""
    permission_classes = [AllowAny]
    serializer_class = PublicEntitySerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return selectors.list_public_entities()
