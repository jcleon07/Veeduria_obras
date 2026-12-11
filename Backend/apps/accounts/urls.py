from django.urls import path

from .views import CurrentProfileView, LoginView, LogoutView, RegisterView

urlpatterns = [
	path("register/", RegisterView.as_view(), name="account-register"),
	path("login/", LoginView.as_view(), name="account-login"),
	path("logout/", LogoutView.as_view(), name="account-logout"),
	path("me/", CurrentProfileView.as_view(), name="account-me"),
]