from rest_framework import serializers

from apps.sites.models import ConstructionSite

from .models import Comment, CommentReport, Rating, Subscription


def _display_name(user):
    """Public name of a user. Never the username, because it is their email."""
    if user is None:
        return None
    return user.get_full_name() or "Usuario"


class SiteBriefSerializer(serializers.ModelSerializer):
    """Only what is needed to show and link a site."""

    class Meta:
        model = ConstructionSite
        fields = ["id", "name"]


class RatingSummarySerializer(serializers.Serializer):
    """Satisfaction score of a site (BR-26)."""

    average = serializers.FloatField(allow_null=True)
    count = serializers.IntegerField()


class RatingSerializer(serializers.ModelSerializer):
    """Rating returned after it is created."""

    class Meta:
        model = Rating
        fields = ["id", "score", "created_at"]


class RatingCreateSerializer(serializers.Serializer):
    """Data a citizen sends to rate a site (BR-01)."""

    score = serializers.IntegerField()


class CommentSerializer(serializers.ModelSerializer):
    """Public comment of a site."""

    author_name = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()

    class Meta:
        model = Comment
        fields = ["id", "author_name", "text", "published_at", "is_mine"]

    def get_author_name(self, comment):
        """Name shown next to the comment."""
        return _display_name(comment.author)

    def get_is_mine(self, comment):
        """Whether the logged-in user wrote it, to show the delete or report button."""
        request = self.context.get("request")
        return bool(request and request.user.pk == comment.author_id)


class UserCommentSerializer(CommentSerializer):
    """Comment plus its site, for the comment history (BR-31)."""

    construction_site = SiteBriefSerializer(read_only=True)

    class Meta(CommentSerializer.Meta):
        fields = CommentSerializer.Meta.fields + ["construction_site"]


class CommentCreateSerializer(serializers.Serializer):
    """Data a citizen sends to publish a comment (BR-02)."""

    text = serializers.CharField()


class CommentReportSerializer(serializers.ModelSerializer):
    """Report returned to the citizen who created it."""

    class Meta:
        model = CommentReport
        fields = ["id", "reason", "details", "status", "created_at"]


class ModerationReportSerializer(CommentReportSerializer):
    """Report with everything an administrator needs to review it (BR-30)."""

    comment = UserCommentSerializer(read_only=True)
    reporter_name = serializers.SerializerMethodField()
    resolved_by_name = serializers.SerializerMethodField()

    class Meta(CommentReportSerializer.Meta):
        fields = CommentReportSerializer.Meta.fields + [
            "resolved_at", "comment", "reporter_name", "resolved_by_name",
        ]

    def get_reporter_name(self, report):
        """Name of the citizen who reported the comment."""
        return _display_name(report.reporter)

    def get_resolved_by_name(self, report):
        """Name of the administrator who resolved it, or null while pending."""
        return _display_name(report.resolved_by)


class CommentReportCreateSerializer(serializers.Serializer):
    """Data a citizen sends to report a comment (BR-03)."""

    reason = serializers.ChoiceField(choices=CommentReport.Reason.choices)
    details = serializers.CharField(required=False, allow_blank=True, default="")


class SubscriptionSerializer(serializers.ModelSerializer):
    """Subscription of a citizen to a site (BR-32)."""

    construction_site = SiteBriefSerializer(read_only=True)

    class Meta:
        model = Subscription
        fields = ["id", "construction_site", "created_at", "is_active"]


class ReportMonthCountSerializer(serializers.Serializer):
    """Reports created in one month: total and how many are still pending or already resolved."""

    month = serializers.SerializerMethodField()
    total = serializers.IntegerField()
    pending = serializers.IntegerField()
    resolved = serializers.IntegerField()

    def get_month(self, row) -> str:
        """The month as YYYY-MM."""
        return row["month"].strftime("%Y-%m")
