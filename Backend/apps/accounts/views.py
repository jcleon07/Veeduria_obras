from django.contrib.auth import login, logout
from django.core.exceptions import ValidationError as DjangoValidationError
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import selectors, services
from .permissions import IsAccountOwner
from .serializers import (
	AccountProfileSerializer,
	LoginSerializer,
	PasswordResetConfirmSerializer,
	PasswordResetRequestSerializer,
	PasswordResetVerifySerializer,
	RegistrationSerializer,
)


def _as_api_error(error):
	"""Turn a service's Django ValidationError into a DRF 400 response."""
	if hasattr(error, "message_dict"):
		return ValidationError(error.message_dict)
	return ValidationError(error.messages)


@method_decorator(ensure_csrf_cookie, name="get")
class CsrfTokenView(APIView):
	"""GET /api/v1/accounts/csrf/ — sets the csrftoken cookie.

	The React build is served as static files by Nginx, so Django never sends the
	CSRF cookie on its own. The frontend calls this once when it loads and then sends
	the cookie's value in the X-CSRFToken header on every POST, PUT, PATCH and DELETE.
	"""

	permission_classes = [AllowAny]

	def get(self, request):
		return Response({"csrfToken": get_token(request)})


class RegisterView(APIView):
	permission_classes = [AllowAny]

	def post(self, request):
		serializer = RegistrationSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		profile = serializer.save()
		return Response(AccountProfileSerializer(profile).data, status=status.HTTP_201_CREATED)


class LoginView(APIView):
	permission_classes = [AllowAny]

	def post(self, request):
		serializer = LoginSerializer(data=request.data, context={"request": request})
		serializer.is_valid(raise_exception=True)
		user = serializer.validated_data["user"]
		profile = services.ensure_account_profile(user)
		login(request, user)
		return Response(AccountProfileSerializer(profile).data)


class LogoutView(APIView):
	permission_classes = [IsAuthenticated]

	def post(self, request):
		logout(request)
		return Response(status=status.HTTP_204_NO_CONTENT)


class CurrentProfileView(APIView):
	permission_classes = [IsAuthenticated]

	def get_profile(self, request):
		try:
			profile = selectors.get_account_profile(request.user)
		except selectors.AccountProfile.DoesNotExist as error:
			raise NotFound("No existe un perfil para esta cuenta.") from error
		self.check_object_permissions(request, profile)
		return profile

	def get(self, request):
		return Response(AccountProfileSerializer(self.get_profile(request)).data)

	def patch(self, request):
		profile = self.get_profile(request)
		serializer = AccountProfileSerializer(profile, data=request.data, partial=True)
		serializer.is_valid(raise_exception=True)
		try:
			serializer.save()
		except DjangoValidationError as error:  # e.g. a profile photo over 5 MB or not an image
			raise _as_api_error(error) from error
		return Response(serializer.data)

	def get_permissions(self):
		permissions = super().get_permissions()
		return permissions + [IsAccountOwner()]


# ---------------------------------------------------------------------------
# Password recovery (BR-13)
# ---------------------------------------------------------------------------

class PasswordResetRequestView(APIView):
	"""POST {email} — always answers the same, so nobody can find out which emails are registered."""

	permission_classes = [AllowAny]

	def post(self, request):
		serializer = PasswordResetRequestSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		services.request_password_reset(email=serializer.validated_data["email"])
		return Response({"detail": "Si el correo está registrado, te enviamos un código de verificación."})


class PasswordResetVerifyView(APIView):
	"""POST {email, code} — checks the code before showing the new-password screen."""

	permission_classes = [AllowAny]

	def post(self, request):
		serializer = PasswordResetVerifySerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		try:
			services.verify_password_reset_code(**serializer.validated_data)
		except DjangoValidationError as error:
			raise _as_api_error(error) from error
		return Response({"detail": "Código válido."})


class PasswordResetConfirmView(APIView):
	"""POST {email, code, new_password} — sets the new password and spends the code."""

	permission_classes = [AllowAny]

	def post(self, request):
		serializer = PasswordResetConfirmSerializer(data=request.data)
		serializer.is_valid(raise_exception=True)
		try:
			services.confirm_password_reset(**serializer.validated_data)
		except DjangoValidationError as error:
			raise _as_api_error(error) from error
		return Response(status=status.HTTP_204_NO_CONTENT)
