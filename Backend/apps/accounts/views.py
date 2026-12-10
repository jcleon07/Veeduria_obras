from django.contrib.auth import login, logout
from rest_framework import status
from rest_framework.exceptions import NotFound
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from . import selectors
from .permissions import IsAccountOwner
from .serializers import AccountProfileSerializer, LoginSerializer, RegistrationSerializer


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
		try:
			profile = selectors.get_account_profile(user)
		except selectors.AccountProfile.DoesNotExist as error:
			raise NotFound("No existe un perfil para esta cuenta.") from error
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
		serializer.save()
		return Response(serializer.data)

	def get_permissions(self):
		permissions = super().get_permissions()
		return permissions + [IsAccountOwner()]
