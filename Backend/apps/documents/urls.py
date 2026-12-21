from django.urls import path

from . import views

app_name = "documents"

urlpatterns = [
    path("petition-guide/", views.PetitionGuideView.as_view(), name="petition-guide"),
    path("sites/<int:pk>/petition/", views.SitePetitionView.as_view(), name="site-petition"),
    path("sites/<int:pk>/sheet/", views.SiteSheetView.as_view(), name="site-sheet"),
]