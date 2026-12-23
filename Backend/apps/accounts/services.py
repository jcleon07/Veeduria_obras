import logging
import secrets
from datetime import timedelta

from django.contrib.auth import get_user_model, password_validation
from django.contrib.auth.hashers import check_password, make_password
from django.core.exceptions import ValidationError
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import F
from django.utils import timezone

from apps.core.validators import validate_image

from .models import AccountProfile, PasswordResetCode


User = get_user_model()
logger = logging.getLogger(__name__)

# Password recovery (BR-13)
RESET_CODE_TTL = timedelta(minutes=15)
RESET_CODE_MAX_ATTEMPTS = 5
RESET_CODE_RESEND_INTERVAL = timedelta(seconds=60)
INVALID_CODE_MESSAGE = "El código no es válido o ha vencido."


# ---------------------------------------------------------------------------
# Accounts and profiles
# ---------------------------------------------------------------------------

def ensure_account_profile(user):
	"""Return the user's profile, creating it if missing (administrator role for superusers).

	createsuperuser only asks for a username, so a new superuser without first and last name
	gets the username as first name: the frontend, comments and moderation show it instead of a blank.
	"""
	role = AccountProfile.Role.ADMINISTRATOR if user.is_superuser else AccountProfile.Role.CITIZEN
	profile, created = AccountProfile.objects.get_or_create(user=user, defaults={"role": role})
	if created and user.is_superuser and not user.first_name and not user.last_name:
		user.first_name = user.get_username()[:150]
		user.save(update_fields=["first_name"])
	return profile


@transaction.atomic
def register_account(*, email, password, first_name="", last_name=""):
	email = email.strip().lower()
	user = User(
		username=email,
		email=email,
		first_name=first_name.strip(),
		last_name=last_name.strip(),
	)
	password_validation.validate_password(password, user=user)
	user.set_password(password)
	user.save()  # the post_save signal creates the citizen profile
	profile = ensure_account_profile(user)
	profile.personal_data_policy_accepted_at = timezone.now()  # BR-09
	profile.save(update_fields=["personal_data_policy_accepted_at", "updated_at"])
	return profile


@transaction.atomic
def update_account_profile(profile, *, user_fields=None, profile_fields=None):
	user_fields = user_fields or {}
	profile_fields = profile_fields or {}

	# Same checks as the construction site images: up to 5 MB and a real image
	validate_image(profile_fields.get("profile_photo"), field="profile_photo")

	if user_fields:
		user = profile.user
		for field, value in user_fields.items():
			setattr(user, field, value)
		user.save(update_fields=list(user_fields))

	if profile_fields:
		for field, value in profile_fields.items():
			setattr(profile, field, value)
		profile.save(update_fields=[*profile_fields, "updated_at"])

	return profile


# ---------------------------------------------------------------------------
# Password recovery with a 6-digit code (BR-13)
# ---------------------------------------------------------------------------

def _find_active_user(email):
	return User.objects.filter(email__iexact=email.strip().lower(), is_active=True).first()


def _send_reset_code_email(user, code):
	minutes = int(RESET_CODE_TTL.total_seconds() // 60)
	try:
		send_mail(
			subject="Código para recuperar tu contraseña de DistriMaps",
			message=(
				f"Tu código de verificación es {code}.\n\n"
				f"Vence en {minutes} minutos. Si no pediste recuperar tu contraseña, ignora este correo."
			),
			from_email=None,  # DEFAULT_FROM_EMAIL
			recipient_list=[user.email],
		)
	except Exception:  # an SMTP failure must not break the request; the user can ask again
		logger.exception("Could not send the password reset code to user %s", user.pk)


def request_password_reset(*, email):
	"""Send a new code if the email belongs to an active account.

	It never reveals whether the account exists: the caller always answers the same.
	A new code replaces the previous ones, and a code is not resent within 60 seconds.
	"""
	user = _find_active_user(email)
	if user is None:
		return

	now = timezone.now()
	last = PasswordResetCode.objects.filter(user=user).order_by("-created_at").first()
	if last is not None and now - last.created_at < RESET_CODE_RESEND_INTERVAL:
		return

	code = f"{secrets.randbelow(10**6):06d}"
	with transaction.atomic():
		PasswordResetCode.objects.filter(user=user, used_at__isnull=True).update(used_at=now)
		PasswordResetCode.objects.create(
			user=user,
			code_hash=make_password(code),
			expires_at=now + RESET_CODE_TTL,
		)
		transaction.on_commit(lambda: _send_reset_code_email(user, code))


def verify_password_reset_code(*, email, code):
	"""Return the valid code record or raise ValidationError.

	A wrong code counts as a failed attempt; after RESET_CODE_MAX_ATTEMPTS the code is blocked.
	"""
	user = _find_active_user(email)
	if user is None:
		raise ValidationError({"code": INVALID_CODE_MESSAGE})

	reset = (
		PasswordResetCode.objects.filter(user=user, used_at__isnull=True)
		.order_by("-created_at")
		.first()
	)
	if (
		reset is None
		or reset.expires_at <= timezone.now()
		or reset.attempts >= RESET_CODE_MAX_ATTEMPTS
	):
		raise ValidationError({"code": INVALID_CODE_MESSAGE})

	if not check_password(code, reset.code_hash):
		PasswordResetCode.objects.filter(pk=reset.pk).update(attempts=F("attempts") + 1)
		raise ValidationError({"code": INVALID_CODE_MESSAGE})

	return reset


def confirm_password_reset(*, email, code, new_password):
	"""Set the new password with a valid code. The code can be used only once."""
	reset = verify_password_reset_code(email=email, code=code)
	user = reset.user
	try:
		password_validation.validate_password(new_password, user=user)
	except ValidationError as error:
		raise ValidationError({"new_password": error.messages}) from error

	with transaction.atomic():
		consumed = PasswordResetCode.objects.filter(pk=reset.pk, used_at__isnull=True).update(
			used_at=timezone.now()
		)
		if not consumed:
			raise ValidationError({"code": INVALID_CODE_MESSAGE})
		user.set_password(new_password)  # also closes the user's other sessions
		user.save(update_fields=["password"])
