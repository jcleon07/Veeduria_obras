from django.urls import path

from .views import (
	CsrfTokenView,
	CurrentProfileView,
	LoginView,
	LogoutView,
	PasswordResetConfirmView,
	PasswordResetRequestView,
	PasswordResetVerifyView,
	RegisterView,
)

urlpatterns = [
	path("csrf/", CsrfTokenView.as_view(), name="account-csrf"),
	path("register/", RegisterView.as_view(), name="account-register"),
	path("login/", LoginView.as_view(), name="account-login"),
	path("logout/", LogoutView.as_view(), name="account-logout"),
	path("me/", CurrentProfileView.as_view(), name="account-me"),
	path("password-reset/request/", PasswordResetRequestView.as_view(), name="account-password-reset-request"),
	path("password-reset/verify/", PasswordResetVerifyView.as_view(), name="account-password-reset-verify"),
	path("password-reset/confirm/", PasswordResetConfirmView.as_view(), name="account-password-reset-confirm"),
]
