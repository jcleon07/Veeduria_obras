from django.contrib.auth import get_user_model, password_validation
from django.db import transaction
from django.utils import timezone

from .models import AccountProfile


User = get_user_model()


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
	user.save()
	profile = AccountProfile.objects.create(
		user=user,
		role=AccountProfile.Role.CITIZEN,
		personal_data_policy_accepted_at=timezone.now(),
	)
	return profile


@transaction.atomic
def update_account_profile(profile, *, user_fields=None, profile_fields=None):
	user_fields = user_fields or {}
	profile_fields = profile_fields or {}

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
