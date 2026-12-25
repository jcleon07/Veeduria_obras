from django.urls import path

from . import views

app_name = "datasync"

urlpatterns = [
    path("proposals/", views.ProposalListView.as_view(), name="proposal-list"),
    path("proposals/<int:pk>/approve/", views.ProposalApproveView.as_view(), name="proposal-approve"),
    path("proposals/<int:pk>/reject/", views.ProposalRejectView.as_view(), name="proposal-reject"),
    path("summary/", views.SummaryView.as_view(), name="summary"),
    path("runs/", views.SyncRunListView.as_view(), name="run-list"),
]
