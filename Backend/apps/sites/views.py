"""API views for the sites module.

- Views are thin: reads come from selectors, writes go through services, and
  serializers render the result.
- DRF generic views fix the request algorithm; each view only fills in its hooks
  (get_queryset / get_object): Template Method pattern.
- Permissions, filters and pagination are interchangeable strategies set per view:
  Strategy pattern. Reads are public; writes require IsAdministrator.
"""
from django.core.exceptions import ValidationError as DjangoValidationError
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import SAFE_METHODS, AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdministrator

from . import selectors, services
from .filters import RoadClosureFilter, SiteFilter
from .models import ConstructionSite, Milestone, RoadClosure, SiteImage
from .serializers import (
    ActiveRoadClosureSerializer,
    ContractorSerializer,
    LocalityStatusCountSerializer,
    LocalityWithCountSerializer,
    MilestoneCompleteSerializer,
    MilestoneCreateSerializer,
    MilestoneSerializer,
    ProgressCreateSerializer,
    ProgressRecordSerializer,
    PublicEntitySerializer,
    RoadClosureCreateSerializer,
    RoadClosureEndSerializer,
    RoadClosureSerializer,
    SiteComparisonSerializer,
    SiteCreateSerializer,
    SiteDetailSerializer,
    SiteImageCreateSerializer,
    SiteImageSerializer,
    SiteListSerializer,
    SiteMapSerializer,
    SiteUpdateSerializer,
)

MIN_COMPARED_SITES = 2
MAX_COMPARED_SITES = 4


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

class PublicReadAdminWriteMixin:
    """GET is public; POST, PATCH and DELETE are for administrators only."""

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsAdministrator()]


def _api_error(error):
    """Turn a service's Django ValidationError into a DRF 400 response."""
    if hasattr(error, "message_dict"):
        return ValidationError(error.message_dict)
    return ValidationError(error.messages)


def _get_or_404(getter, object_id, message):
    try:
        return getter(object_id)
    except (ConstructionSite.DoesNotExist, Milestone.DoesNotExist,
            RoadClosure.DoesNotExist, SiteImage.DoesNotExist):
        raise NotFound(message)


SITE_NOT_FOUND = "Construction site not found."


# ---------------------------------------------------------------------------
# Construction sites
# ---------------------------------------------------------------------------

class SiteListView(PublicReadAdminWriteMixin, ListAPIView):
    """GET  /api/v1/sites/  — paginated list of active sites (BR-15, BR-16) with filters, search and ordering.
         ?include_inactive=true — administrators only: also finished sites and planned ones without
         a start date (the dashboard lists every site of a locality). Ignored for everyone else.
    POST /api/v1/sites/  — create a site (administrator)."""
    serializer_class = SiteListSerializer
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = SiteFilter
    search_fields = ["name", "description"]
    ordering_fields = ["name", "start_date", "estimated_end_date", "physical_progress", "budget"]
    ordering = ["name"]

    def get_queryset(self):
        wants_all = self.request.query_params.get("include_inactive", "").lower() in ("true", "1")
        if wants_all and IsAdministrator().has_permission(self.request, self):
            return selectors.list_sites()
        return selectors.list_active_sites()

    def post(self, request):
        serializer = SiteCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        data_source = data.pop("data_source")
        try:
            site = services.create_site(data_source=data_source, **data)
        except DjangoValidationError as error:
            raise _api_error(error) from error
        detail = selectors.get_site_detail(site.pk)
        return Response(
            SiteDetailSerializer(detail, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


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


class SiteDetailView(PublicReadAdminWriteMixin, RetrieveAPIView):
    """GET    /api/v1/sites/<id>/  — full site with milestones, images, active closures and BR-20 index.
    PATCH  /api/v1/sites/<id>/  — update a site (administrator).
    DELETE /api/v1/sites/<id>/  — delete a site and everything related to it (administrator, BR-25)."""
    serializer_class = SiteDetailSerializer
    throttle_scope = "site_detail"  # NFR_03: 60 queries per minute per user (or IP if anonymous)

    def get_throttles(self):
        # Only reading a site counts toward the limit; the administrator's writes do not.
        return [ScopedRateThrottle()] if self.request.method in SAFE_METHODS else []

    def get_object(self):
        return _get_or_404(selectors.get_site_detail, self.kwargs["pk"], SITE_NOT_FOUND)

    def patch(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        serializer = SiteUpdateSerializer(site, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        data = dict(serializer.validated_data)
        data_source = data.pop("data_source", None) or site.data_source
        try:
            services.update_site(site=site, data_source=data_source, **data)
        except DjangoValidationError as error:
            raise _api_error(error) from error
        detail = selectors.get_site_detail(pk)
        return Response(SiteDetailSerializer(detail, context={"request": request}).data)

    def delete(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        services.delete_site(site=site)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SiteProgressView(PublicReadAdminWriteMixin, ListAPIView):
    """GET  /api/v1/sites/<id>/progress/  — progress history, oldest first.
    POST /api/v1/sites/<id>/progress/  — register progress (administrator, BR-22)."""
    serializer_class = ProgressRecordSerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        site_id = self.kwargs["pk"]
        if not selectors.site_exists(site_id):
            raise NotFound(SITE_NOT_FOUND)
        return selectors.get_progress_history(site_id)

    def post(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        serializer = ProgressCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            record = services.register_progress(
                site=site,
                progress=serializer.validated_data["physical_progress"],
                estimated_end_date=serializer.validated_data["estimated_end_date"],
                admin=request.user,
            )
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(ProgressRecordSerializer(record).data, status=status.HTTP_201_CREATED)


class SiteComparisonView(APIView):
    """GET /api/v1/sites/compare/?ids=1,2,3  — 2 to 4 sites side by side (registered users only)."""
    permission_classes = [IsAuthenticated]

    def get(self, request):
        raw = request.query_params.get("ids", "")
        try:
            ids = list(dict.fromkeys(int(part) for part in raw.split(",") if part.strip()))
        except ValueError:
            raise ValidationError({"ids": "Use comma-separated site ids, e.g. ?ids=1,2."})
        if not MIN_COMPARED_SITES <= len(ids) <= MAX_COMPARED_SITES:
            raise ValidationError(
                {"ids": f"Choose between {MIN_COMPARED_SITES} and {MAX_COMPARED_SITES} different sites."}
            )
        sites = list(selectors.get_sites_for_comparison(ids))
        missing = sorted(set(ids) - {site.pk for site in sites})
        if missing:
            raise ValidationError({"ids": f"These sites do not exist: {', '.join(map(str, missing))}."})
        return Response(SiteComparisonSerializer(sites, many=True).data)


# ---------------------------------------------------------------------------
# Milestones (administrator)
# ---------------------------------------------------------------------------

class SiteMilestoneCreateView(APIView):
    """POST /api/v1/sites/<id>/milestones/"""
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        serializer = MilestoneCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            milestone = services.add_milestone(site=site, **serializer.validated_data)
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(MilestoneSerializer(milestone).data, status=status.HTTP_201_CREATED)


class MilestoneView(APIView):
    """DELETE /api/v1/sites/milestones/<id>/"""
    permission_classes = [IsAdministrator]

    def delete(self, request, pk):
        milestone = _get_or_404(selectors.get_milestone, pk, "Milestone not found.")
        services.delete_milestone(milestone=milestone)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MilestoneCompleteView(APIView):
    """POST /api/v1/sites/milestones/<id>/complete/  — BR-23 (default date: today)."""
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        milestone = _get_or_404(selectors.get_milestone, pk, "Milestone not found.")
        serializer = MilestoneCompleteSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            milestone = services.complete_milestone(
                milestone=milestone, actual_date=serializer.validated_data.get("actual_date")
            )
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(MilestoneSerializer(milestone).data)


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


class SiteRoadClosureCreateView(APIView):
    """POST /api/v1/sites/<id>/road-closures/  — administrator; no end_date = indefinite (BR-24)."""
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        serializer = RoadClosureCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            closure = services.create_road_closure(site=site, **serializer.validated_data)
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(RoadClosureSerializer(closure).data, status=status.HTTP_201_CREATED)


class RoadClosureEndView(APIView):
    """POST /api/v1/sites/road-closures/<id>/end/  — administrator (default date: today)."""
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        closure = _get_or_404(selectors.get_road_closure, pk, "Road closure not found.")
        serializer = RoadClosureEndSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            closure = services.end_road_closure(
                closure=closure, end_date=serializer.validated_data.get("end_date")
            )
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(RoadClosureSerializer(closure).data)


# ---------------------------------------------------------------------------
# Images (administrator)
# ---------------------------------------------------------------------------

class SiteImageCreateView(APIView):
    """POST /api/v1/sites/<id>/images/  — multipart/form-data with `image` and optional `caption`."""
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        site = _get_or_404(selectors.get_site, pk, SITE_NOT_FOUND)
        serializer = SiteImageCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            image = services.add_site_image(
                site=site,
                image=serializer.validated_data["image"],
                caption=serializer.validated_data.get("caption") or None,
            )
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(
            SiteImageSerializer(image, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


class SiteImageView(APIView):
    """DELETE /api/v1/sites/images/<id>/  — also removes the file."""
    permission_classes = [IsAdministrator]

    def delete(self, request, pk):
        image = _get_or_404(selectors.get_site_image, pk, "Image not found.")
        services.delete_site_image(site_image=image)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ---------------------------------------------------------------------------
# Statistics (administrator dashboard)
# ---------------------------------------------------------------------------

class SiteStatsByLocalityView(ListAPIView):
    """GET /api/v1/sites/stats/by-locality/  — every locality with its number of sites per status.

    Administrators only. Counts every site, also planned sites without a start date,
    which the public list leaves out (BR-15).
    """
    permission_classes = [IsAdministrator]
    serializer_class = LocalityStatusCountSerializer
    pagination_class = None
    filter_backends = []

    def get_queryset(self):
        return selectors.count_sites_by_locality_and_status()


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
