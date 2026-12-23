from django.contrib.auth import authenticate, get_user_model, password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from . import services
from .models import AccountProfile


User = get_user_model()


# NFR_06: the same message whether the email is taken or not, so the registration form
# cannot be used to find out which emails have an account
REGISTRATION_EMAIL_ERROR = (
	"No fue posible crear la cuenta con este correo. "
	"Si ya tienes una cuenta, inicia sesión o recupera tu contraseña."
)


class RegistrationSerializer(serializers.Serializer):
	email = serializers.EmailField()
	password = serializers.CharField(write_only=True, trim_whitespace=False)
	first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
	last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
	terms_accepted = serializers.BooleanField(write_only=True)

	def validate_email(self, value):
		normalized_email = value.strip().lower()
		if (
			User.objects.filter(email__iexact=normalized_email).exists()
			or User.objects.filter(username__iexact=normalized_email).exists()
		):
			raise serializers.ValidationError(REGISTRATION_EMAIL_ERROR)
		return normalized_email

	def validate(self, attrs):
		if not attrs.get("terms_accepted"):
			raise serializers.ValidationError({"terms_accepted": "Debes aceptar la política de tratamiento de datos."})

		candidate_user = User(
			username=attrs["email"],
			email=attrs["email"],
			first_name=attrs.get("first_name", ""),
			last_name=attrs.get("last_name", ""),
		)
		try:
			password_validation.validate_password(attrs["password"], user=candidate_user)
		except DjangoValidationError as error:
			raise serializers.ValidationError({"password": list(error.messages)}) from error
		return attrs

	def create(self, validated_data):
		validated_data.pop("terms_accepted")
		try:
			return services.register_account(**validated_data)
		except DjangoValidationError as error:
			raise serializers.ValidationError({"password": list(error.messages)}) from error


class LoginSerializer(serializers.Serializer):
	email = serializers.EmailField()
	password = serializers.CharField(write_only=True, trim_whitespace=False)

	def validate(self, attrs):
		request = self.context.get("request")
		user = authenticate(
			request=request,
			username=attrs["email"].strip().lower(),
			password=attrs["password"],
		)
		if user is None:
			raise serializers.ValidationError("Correo o contraseña incorrectos.")
		attrs["user"] = user
		return attrs


class AccountProfileSerializer(serializers.ModelSerializer):
	first_name = serializers.CharField(source="user.first_name", required=False, allow_blank=True, max_length=150)
	last_name = serializers.CharField(source="user.last_name", required=False, allow_blank=True, max_length=150)
	email = serializers.EmailField(source="user.email", read_only=True)
	role = serializers.ChoiceField(choices=AccountProfile.Role.choices, read_only=True)

	class Meta:
		model = AccountProfile
		fields = (
			"id",
			"first_name",
			"last_name",
			"email",
			"role",
			"profile_photo",
			"description",
			"personal_data_policy_accepted_at",
			"created_at",
		)
		read_only_fields = ("id", "personal_data_policy_accepted_at", "created_at")

	def update(self, instance, validated_data):
		user_fields = validated_data.pop("user", {})
		return services.update_account_profile(
			instance,
			user_fields=user_fields,
			profile_fields=validated_data,
		)


# ---------------------------------------------------------------------------
# Password recovery (BR-13): identify -> verify code -> new password
# ---------------------------------------------------------------------------

class PasswordResetRequestSerializer(serializers.Serializer):
	email = serializers.EmailField()


class PasswordResetVerifySerializer(serializers.Serializer):
	email = serializers.EmailField()
	code = serializers.RegexField(
		r"^\d{6}$",
		error_messages={"invalid": "El código debe tener 6 dígitos."},
	)


class PasswordResetConfirmSerializer(PasswordResetVerifySerializer):
	new_password = serializers.CharField(write_only=True, trim_whitespace=False)
