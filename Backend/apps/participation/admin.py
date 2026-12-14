from django.contrib import admin

from . import services
from .models import Comment, CommentReport, Rating, Subscription


class CitizenContentAdmin(admin.ModelAdmin):
    """Content created by citizens: administrators can view and delete it, not write it."""

    def has_add_permission(self, request):
        """Only citizens create it, from the website."""
        return False

    def has_change_permission(self, request, obj=None):
        """Nobody edits what a citizen wrote."""
        return False


@admin.register(Rating)
class RatingAdmin(CitizenContentAdmin):
    """Ratings of the sites."""

    list_display = ("construction_site", "citizen", "score", "created_at")
    list_filter = ("score",)
    search_fields = ("construction_site__name", "citizen__email")
    list_select_related = ("construction_site", "citizen")


@admin.register(Comment)
class CommentAdmin(CitizenContentAdmin):
    """Comments; deleting one also deletes its reports (BR-28, BR-30)."""

    list_display = ("text", "author", "construction_site", "published_at")
    search_fields = ("text", "author__email", "construction_site__name")
    list_select_related = ("author", "construction_site")


@admin.register(CommentReport)
class CommentReportAdmin(CitizenContentAdmin):
    """Reports waiting for review, with an action to dismiss them (BR-30)."""

    list_display = ("comment_text", "reason", "reporter", "status", "created_at", "resolved_by")
    list_filter = ("status", "reason")
    search_fields = ("comment__text", "reporter__email")
    list_select_related = ("comment", "reporter", "resolved_by")
    ordering = ("created_at",)
    actions = ["resolve_reports"]

    @admin.display(description="Comentario")
    def comment_text(self, report):
        """Reported text, so it can be reviewed from the list."""
        return report.comment.text

    @admin.action(description="Descartar reportes seleccionados (el comentario se queda)")
    def resolve_reports(self, request, queryset):
        """Resolve the pending reports among the selected ones."""
        pending = list(queryset.filter(status=CommentReport.Status.PENDING))
        for report in pending:
            services.resolve_report(report=report, admin=request.user)
        self.message_user(request, f"Reportes descartados: {len(pending)}.")


@admin.register(Subscription)
class SubscriptionAdmin(CitizenContentAdmin):
    """Subscriptions of citizens to sites."""

    list_display = ("citizen", "construction_site", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("citizen__email", "construction_site__name")
    list_select_related = ("citizen", "construction_site")