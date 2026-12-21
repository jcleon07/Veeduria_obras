from django.contrib.auth import get_user_model
from datetime import date, datetime

from django.db.models import Avg, Count, Q, QuerySet
from django.db.models.functions import TruncMonth
from django.utils import timezone
from .models import Comment, CommentReport, Rating, Subscription

def get_rating_summary(site) -> dict:
    """Satisfaction score of a site (BR-26). average is None without ratings."""
    summary = Rating.objects.filter(construction_site=site).aggregate(
        average=Avg("score"), count=Count("id")
    )
    if summary["average"] is not None:
        summary["average"] = round(summary["average"], 2)
    return summary


def list_site_ratings(site) -> QuerySet[Rating]:
    """Every rating of a site, newest first, without who sent it (BR-26)."""
    return Rating.objects.filter(construction_site=site).order_by("-created_at", "-pk")


def list_site_comments(site) -> QuerySet[Comment]:
    """Comments of a site, newest first. Reported ones stay visible (BR-30)."""
    return (
        Comment.objects.filter(construction_site=site)
        .select_related("author")
        .order_by("-published_at", "-pk")
    )

def list_user_comments(user) -> QuerySet[Comment]:
    """Comment history of a user, newest first (BR-31)."""
    return (
        Comment.objects.filter(author=user)
        .select_related("author", "construction_site")
        .order_by("-published_at", "-pk")
    )

def get_comment(comment_id: int) -> Comment:
    """Raises Comment.DoesNotExist."""
    return Comment.objects.select_related("author", "construction_site").get(pk=comment_id)


def list_reports(*, status: str | None = None) -> QuerySet[CommentReport]:
    """Reports for moderation, oldest first."""
    qs = CommentReport.objects.select_related(
        "comment__author", "comment__construction_site", "reporter", "resolved_by"
    )
    if status:
        qs = qs.filter(status=status)
    return qs.order_by("created_at", "pk")

def list_pending_reports() -> QuerySet[CommentReport]:
    """Reports waiting for an administrator (BR-30)."""
    return list_reports(status=CommentReport.Status.PENDING)

def get_report(report_id: int) -> CommentReport:
    """Raises CommentReport.DoesNotExist."""
    return list_reports().get(pk=report_id)


def list_user_subscriptions(user) -> QuerySet[Subscription]:
    """Active subscriptions of a citizen."""
    return (
        Subscription.objects.filter(citizen=user, is_active=True)
        .select_related("construction_site")
        .order_by("-created_at", "-pk")
    )


def is_subscribed(user, site) -> bool:
    """Whether the citizen has an active subscription to the site."""
    return Subscription.objects.filter(citizen=user, construction_site=site, is_active=True).exists()


def list_active_subscribers(site) -> QuerySet:
    """Users to notify about a site (BR-33): active subscription and active account."""
    return (
        get_user_model()
        .objects.filter(
            is_active=True,
            subscriptions__construction_site=site,
            subscriptions__is_active=True,
        )
        .order_by("pk")
    )


def _shift_month(month: date, offset: int) -> date:
    """First day of the month `offset` months away (negative goes back)."""
    index = month.year * 12 + month.month - 1 + offset
    return date(index // 12, index % 12 + 1, 1)


def count_reports_by_month(*, months: int = 6) -> list[dict]:
    """Reports created per month in the last `months` months (this one included), oldest first.

    Months are local (TIME_ZONE) and months without reports come with zeros.
    Reports of deleted comments are gone too (cascade), so they do not count.
    """
    current = timezone.localdate().replace(day=1)
    first = _shift_month(current, -(months - 1))
    start = timezone.make_aware(datetime(first.year, first.month, 1))
    rows = (
        CommentReport.objects.filter(created_at__gte=start)
        .annotate(month=TruncMonth("created_at"))
        .values("month")
        .annotate(
            total=Count("pk"),
            pending=Count("pk", filter=Q(status=CommentReport.Status.PENDING)),
            resolved=Count("pk", filter=Q(status=CommentReport.Status.RESOLVED)),
        )
    )
    found = {}
    for row in rows:
        month = row["month"]
        if hasattr(month, "date"):  # a datetime on some backends
            month = timezone.localtime(month).date() if timezone.is_aware(month) else month.date()
        found[month.replace(day=1)] = row
    result = []
    for offset in range(months):
        month = _shift_month(first, offset)
        row = found.get(month, {})
        result.append({
            "month": month,
            "total": row.get("total", 0),
            "pending": row.get("pending", 0),
            "resolved": row.get("resolved", 0),
        })
    return result
