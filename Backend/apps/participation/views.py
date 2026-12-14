from django.core.exceptions import ObjectDoesNotExist
from django.core.exceptions import ValidationError as DjangoValidationError
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.permissions import SAFE_METHODS, AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdministrator
from apps.sites.selectors import get_site

from . import selectors, services
from .permissions import IsCitizen, IsCommentAuthorOrAdministrator
from .serializers import (
    CommentCreateSerializer,
    CommentReportCreateSerializer,
    CommentReportSerializer,
    CommentSerializer,
    ModerationReportSerializer,
    RatingCreateSerializer,
    RatingSerializer,
    RatingSummarySerializer,
    ReportMonthCountSerializer,
    SubscriptionSerializer,
    UserCommentSerializer,
)

SITE_NOT_FOUND = "La obra no existe."
COMMENT_NOT_FOUND = "El comentario no existe."
REPORT_NOT_FOUND = "El reporte no existe."


def _get_or_404(getter, object_id, message):
    """Return the object, or answer 404 when it does not exist."""
    try:
        return getter(object_id)
    except ObjectDoesNotExist as error:
        raise NotFound(message) from error


def _validated(serializer_class, request):
    """Check the data sent by the page and return it, or answer 400."""
    serializer = serializer_class(data=request.data)
    serializer.is_valid(raise_exception=True)
    return serializer.validated_data


def _run(service, **data):
    """Call a service and turn a broken business rule into a 400 response."""
    try:
        return service(**data)
    except DjangoValidationError as error:
        detail = error.message_dict if hasattr(error, "error_dict") else error.messages
        raise ValidationError(detail) from error


class SiteRatingSummaryView(APIView):
    """GET sites/<id>/rating/: average and number of ratings (BR-26)."""

    permission_classes = [AllowAny]

    def get(self, request, pk):
        """Return the satisfaction score of the site."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        return Response(RatingSummarySerializer(selectors.get_rating_summary(site)).data)


class SiteRatingView(ListAPIView):
    """GET and POST sites/<id>/ratings/: public list of ratings, citizens rate (BR-01, BR-26).

    The list is not paginated, newest first, and only shows id, score and created_at:
    it never says which citizen rated.
    """

    serializer_class = RatingSerializer
    pagination_class = None
    filter_backends = []

    def get_permissions(self):
        """Anyone reads; only citizens rate."""
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsCitizen()]

    def get_queryset(self):
        """Ratings of the site, newest first."""
        site = _get_or_404(get_site, self.kwargs["pk"], SITE_NOT_FOUND)
        return selectors.list_site_ratings(site)

    def post(self, request, pk):
        """Add a new rating."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        data = _validated(RatingCreateSerializer, request)
        rating = _run(services.add_rating, citizen=request.user, site=site, **data)
        return Response(RatingSerializer(rating).data, status=status.HTTP_201_CREATED)


class SiteCommentView(ListAPIView):
    """GET and POST sites/<id>/comments/: public list, citizens publish (BR-02, BR-27)."""

    serializer_class = CommentSerializer
    filter_backends = []

    def get_permissions(self):
        """Anyone reads; only citizens write."""
        if self.request.method in SAFE_METHODS:
            return [AllowAny()]
        return [IsCitizen()]

    def get_queryset(self):
        """Comments of the site, newest first."""
        site = _get_or_404(get_site, self.kwargs["pk"], SITE_NOT_FOUND)
        return selectors.list_site_comments(site)

    def post(self, request, pk):
        """Publish a comment."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        data = _validated(CommentCreateSerializer, request)
        comment = _run(services.publish_comment, author=request.user, site=site, **data)
        return Response(self.get_serializer(comment).data, status=status.HTTP_201_CREATED)


class CommentView(APIView):
    """DELETE comments/<id>/: the author or an administrator (BR-28)."""

    permission_classes = [IsCommentAuthorOrAdministrator]

    def delete(self, request, pk):
        """Delete the comment and its reports."""
        comment = _get_or_404(selectors.get_comment, pk, COMMENT_NOT_FOUND)
        self.check_object_permissions(request, comment)
        services.delete_comment(comment=comment)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MyCommentListView(ListAPIView):
    """GET me/comments/: comment history of the logged-in citizen (BR-31)."""

    permission_classes = [IsCitizen]
    serializer_class = UserCommentSerializer
    filter_backends = []

    def get_queryset(self):
        """Only their own comments, newest first."""
        return selectors.list_user_comments(self.request.user)


class CommentReportCreateView(APIView):
    """POST comments/<id>/reports/: report a comment once (BR-03, BR-29)."""

    permission_classes = [IsCitizen]

    def post(self, request, pk):
        """Create the report; the comment stays visible."""
        comment = _get_or_404(selectors.get_comment, pk, COMMENT_NOT_FOUND)
        data = _validated(CommentReportCreateSerializer, request)
        report = _run(services.report_comment, reporter=request.user, comment=comment, **data)
        return Response(CommentReportSerializer(report).data, status=status.HTTP_201_CREATED)


class ReportListView(ListAPIView):
    """GET reports/?status=PENDING: reports for the administrator (BR-30)."""

    permission_classes = [IsAdministrator]
    serializer_class = ModerationReportSerializer
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ["status"]

    def get_queryset(self):
        """Every report, oldest first; ?status= narrows the list."""
        return selectors.list_reports()


class ReportStatsByMonthView(APIView):
    """GET reports/stats/by-month/?months=6: reports created per month, for the moderation chart."""

    permission_classes = [IsAdministrator]
    DEFAULT_MONTHS = 6
    MAX_MONTHS = 24

    def get(self, request):
        """Last `months` months (1 to 24, this one included), oldest first, with zeros for empty months."""
        raw = request.query_params.get("months", self.DEFAULT_MONTHS)
        try:
            months = int(raw)
        except (TypeError, ValueError):
            months = 0
        if not 1 <= months <= self.MAX_MONTHS:
            raise ValidationError({"months": f"Debe ser un número entre 1 y {self.MAX_MONTHS}."})
        rows = selectors.count_reports_by_month(months=months)
        return Response(ReportMonthCountSerializer(rows, many=True).data)


class ReportResolveView(APIView):
    """POST reports/<id>/resolve/: dismiss a report (BR-30)."""

    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        """Mark the report as resolved and keep the comment."""
        report = _get_or_404(selectors.get_report, pk, REPORT_NOT_FOUND)
        report = _run(services.resolve_report, report=report, admin=request.user)
        return Response(ModerationReportSerializer(report, context={"request": request}).data)


class SiteSubscriptionView(APIView):
    """GET, POST and DELETE sites/<id>/subscription/: check, subscribe or cancel (BR-04, BR-32)."""

    permission_classes = [IsCitizen]

    def get(self, request, pk):
        """Whether the citizen follows the site, to show "add" or "remove" in the page."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        return Response({"is_subscribed": selectors.is_subscribed(request.user, site)})

    def post(self, request, pk):
        """Subscribe, or reactivate a cancelled subscription."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        subscription = services.subscribe(citizen=request.user, site=site)
        return Response(SubscriptionSerializer(subscription).data)

    def delete(self, request, pk):
        """Cancel the subscription."""
        site = _get_or_404(get_site, pk, SITE_NOT_FOUND)
        services.unsubscribe(citizen=request.user, site=site)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MySubscriptionListView(ListAPIView):
    """GET me/subscriptions/: active subscriptions of the logged-in citizen."""

    permission_classes = [IsCitizen]
    serializer_class = SubscriptionSerializer
    filter_backends = []

    def get_queryset(self):
        """Only their own active subscriptions."""
        return selectors.list_user_subscriptions(self.request.user)