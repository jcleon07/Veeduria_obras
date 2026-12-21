from django.urls import path

from . import views

app_name = "sites"

urlpatterns = [
    # Sites: GET public, POST/PATCH/DELETE administrator
    path("", views.SiteListView.as_view(), name="site-list"),
    path("map/", views.SiteMapView.as_view(), name="site-map"),
    path("compare/", views.SiteComparisonView.as_view(), name="site-compare"),
    path("<int:pk>/", views.SiteDetailView.as_view(), name="site-detail"),
    path("<int:pk>/progress/", views.SiteProgressView.as_view(), name="site-progress"),

    # Milestones (administrator)
    path("<int:pk>/milestones/", views.SiteMilestoneCreateView.as_view(), name="site-milestone-create"),
    path("milestones/<int:pk>/", views.MilestoneView.as_view(), name="milestone-detail"),
    path("milestones/<int:pk>/complete/", views.MilestoneCompleteView.as_view(), name="milestone-complete"),

    # Road closures
    path("road-closures/active/", views.ActiveRoadClosureListView.as_view(), name="road-closure-active"),
    path("<int:pk>/road-closures/", views.SiteRoadClosureCreateView.as_view(), name="site-road-closure-create"),
    path("road-closures/<int:pk>/end/", views.RoadClosureEndView.as_view(), name="road-closure-end"),

    # Images (administrator)
    path("<int:pk>/images/", views.SiteImageCreateView.as_view(), name="site-image-create"),
    path("images/<int:pk>/", views.SiteImageView.as_view(), name="site-image-detail"),

    # Statistics (administrator)
    path("stats/by-locality/", views.SiteStatsByLocalityView.as_view(), name="site-stats-by-locality"),

    # Catalogs
    path("localities/", views.LocalityListView.as_view(), name="locality-list"),
    path("contractors/", views.ContractorListView.as_view(), name="contractor-list"),
    path("entities/", views.PublicEntityListView.as_view(), name="entity-list"),
]
