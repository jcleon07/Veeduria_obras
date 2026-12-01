from django.urls import path

from . import views

app_name = "sites"

urlpatterns = [
    path("", views.SiteListView.as_view(), name="site-list"),
    path("map/", views.SiteMapView.as_view(), name="site-map"),
    path("localities/", views.LocalityListView.as_view(), name="locality-list"),
    path("contractors/", views.ContractorListView.as_view(), name="contractor-list"),
    path("entities/", views.PublicEntityListView.as_view(), name="entity-list"),
    path("road-closures/active/", views.ActiveRoadClosureListView.as_view(), name="road-closure-active"),
    path("<int:pk>/", views.SiteDetailView.as_view(), name="site-detail"),
    path("<int:pk>/progress/", views.SiteProgressView.as_view(), name="site-progress"),
]
