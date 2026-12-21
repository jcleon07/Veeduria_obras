from django.urls import path

from . import views

app_name = "participation"

urlpatterns = [
    path("sites/<int:pk>/rating/", views.SiteRatingSummaryView.as_view(), name="site-rating"),
    path("sites/<int:pk>/ratings/", views.SiteRatingView.as_view(), name="site-ratings"),
    path("sites/<int:pk>/comments/", views.SiteCommentView.as_view(), name="site-comments"),
    path("sites/<int:pk>/subscription/", views.SiteSubscriptionView.as_view(), name="site-subscription"),
    path("comments/<int:pk>/", views.CommentView.as_view(), name="comment-detail"),
    path("comments/<int:pk>/reports/", views.CommentReportCreateView.as_view(), name="comment-report-create"),
    path("me/comments/", views.MyCommentListView.as_view(), name="my-comments"),
    path("me/subscriptions/", views.MySubscriptionListView.as_view(), name="my-subscriptions"),
    path("reports/", views.ReportListView.as_view(), name="report-list"),
    path("reports/stats/by-month/", views.ReportStatsByMonthView.as_view(), name="report-stats-by-month"),
    path("reports/<int:pk>/resolve/", views.ReportResolveView.as_view(), name="report-resolve"),
]