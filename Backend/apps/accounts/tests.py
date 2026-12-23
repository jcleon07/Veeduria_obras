import io
import re
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core import mail
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError, transaction
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient, APITestCase

from PIL import Image

from apps.core.validators import MAX_IMAGE_SIZE

from . import serializers, services
from .models import AccountProfile, PasswordResetCode
from .permissions import IsAdministrator


User = get_user_model()


def make_user(email="citizen@example.com", password="SecurePassword!9", **extra):
	return User.objects.create_user(username=email, email=email, password=password, **extra)


class AccountApiTests(APITestCase):
	def test_registration_requires_policy_acceptance_and_creates_citizen(self):
		response = self.client.post(
			reverse("account-register"),
			{
				"email": "Citizen@Example.com",
				"password": "SecurePassword!9",
				"first_name": "Ana",
				"last_name": "Pérez",
				"terms_accepted": False,
			},
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertFalse(User.objects.filter(email__iexact="citizen@example.com").exists())

		response = self.client.post(
			reverse("account-register"),
			{
				"email": "Citizen@Example.com",
				"password": "SecurePassword!9",
				"first_name": "Ana",
				"last_name": "Pérez",
				"terms_accepted": True,
			},
		)
		self.assertEqual(response.status_code, status.HTTP_201_CREATED)
		profile = AccountProfile.objects.get(user__email="citizen@example.com")
		self.assertEqual(profile.role, AccountProfile.Role.CITIZEN)
		self.assertIsNotNone(profile.personal_data_policy_accepted_at)
		self.assertTrue(profile.user.check_password("SecurePassword!9"))
		self.assertNotIn("password", response.data)
		self.assertEqual(AccountProfile.objects.filter(user=profile.user).count(), 1)

	def test_login_profile_update_and_logout(self):
		user = make_user()
		profile = user.account_profile  # created automatically

		response = self.client.post(
			reverse("account-login"),
			{"email": "CITIZEN@example.com", "password": "SecurePassword!9"},
		)
		self.assertEqual(response.status_code, status.HTTP_200_OK)

		response = self.client.patch(
			reverse("account-me"),
			{
				"first_name": "Ana",
				"description": "Ciudadana veedora",
				"role": AccountProfile.Role.ADMINISTRATOR,
			},
			format="multipart",
		)
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		profile.refresh_from_db()
		user.refresh_from_db()
		self.assertEqual(user.first_name, "Ana")
		self.assertEqual(profile.description, "Ciudadana veedora")
		self.assertEqual(profile.role, AccountProfile.Role.CITIZEN)

		response = self.client.post(reverse("account-logout"))
		self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
		self.assertEqual(self.client.get(reverse("account-me")).status_code, status.HTTP_403_FORBIDDEN)

	def test_profile_requires_authentication(self):
		response = self.client.get(reverse("account-me"))
		self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

	def test_registering_a_taken_email_gives_a_generic_message(self):  # NFR_06
		make_user("taken@example.com")
		response = self.client.post(
			reverse("account-register"),
			{"email": "TAKEN@example.com", "password": "SecurePassword!9", "terms_accepted": True},
		)
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(response.data["email"], [serializers.REGISTRATION_EMAIL_ERROR])


def png_upload(name="photo.png"):
	buffer = io.BytesIO()
	Image.new("RGB", (2, 2), "red").save(buffer, format="PNG")
	return SimpleUploadedFile(name, buffer.getvalue(), content_type="image/png")


class ProfilePhotoTests(APITestCase):
	"""The profile photo has the same checks as the construction site images."""

	def setUp(self):
		self.user = make_user()
		self.client.force_authenticate(self.user)

	def upload(self, photo):
		return self.client.patch(reverse("account-me"), {"profile_photo": photo}, format="multipart")

	def test_valid_image_is_saved(self):
		response = self.upload(png_upload())
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.user.account_profile.refresh_from_db()
		self.assertTrue(self.user.account_profile.profile_photo.name.endswith(".png"))
		self.user.account_profile.profile_photo.delete(save=False)

	def test_files_over_5_mb_are_rejected(self):
		response = self.upload(SimpleUploadedFile("big.png", b"0" * (MAX_IMAGE_SIZE + 1), content_type="image/png"))
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn("profile_photo", response.data)

	def test_fake_image_is_rejected(self):
		response = self.upload(SimpleUploadedFile("fake.png", b"not an image", content_type="image/png"))
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn("profile_photo", response.data)
		self.user.account_profile.refresh_from_db()
		self.assertFalse(self.user.account_profile.profile_photo)


# ---------------------------------------------------------------------------
# Automatic profiles
# ---------------------------------------------------------------------------

class ProfileCreationTests(APITestCase):
	def test_new_user_gets_a_citizen_profile(self):
		user = make_user()
		self.assertEqual(user.account_profile.role, AccountProfile.Role.CITIZEN)

	def test_superuser_gets_an_administrator_profile(self):
		admin = User.objects.create_superuser("admin", "admin@example.com", "SecurePassword!9")
		self.assertEqual(admin.account_profile.role, AccountProfile.Role.ADMINISTRATOR)

	def test_superuser_without_name_gets_the_username_as_first_name(self):
		admin = User.objects.create_superuser("Juan Admin", "admin@example.com", "SecurePassword!9")
		admin.refresh_from_db()
		self.assertEqual(admin.first_name, "Juan Admin")
		self.assertEqual(admin.get_full_name(), "Juan Admin")

	def test_superuser_with_a_name_keeps_it(self):
		admin = User.objects.create_superuser(
			"admin", "admin@example.com", "SecurePassword!9", first_name="Ana", last_name="Pérez"
		)
		admin.refresh_from_db()
		self.assertEqual(admin.get_full_name(), "Ana Pérez")

	def test_citizens_keep_an_empty_name(self):
		user = make_user()
		user.refresh_from_db()
		self.assertEqual(user.first_name, "")

	def test_superuser_can_log_in_through_the_api(self):
		User.objects.create_superuser("admin@example.com", "admin@example.com", "SecurePassword!9")
		response = self.client.post(
			reverse("account-login"),
			{"email": "admin@example.com", "password": "SecurePassword!9"},
		)
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data["role"], AccountProfile.Role.ADMINISTRATOR)

	def test_saving_an_existing_user_does_not_duplicate_the_profile(self):
		user = make_user()
		user.first_name = "Ana"
		user.save()
		self.assertEqual(AccountProfile.objects.filter(user=user).count(), 1)

	def test_role_outside_the_allowed_values_is_rejected_by_the_database(self):
		profile = make_user().account_profile
		profile.role = "superhero"
		with self.assertRaises(IntegrityError), transaction.atomic():
			profile.save()


# ---------------------------------------------------------------------------
# IsAdministrator
# ---------------------------------------------------------------------------

class FakeRequest:
	def __init__(self, user):
		self.user = user


class IsAdministratorTests(TestCase):
	def check(self, user):
		return IsAdministrator().has_permission(FakeRequest(user), view=None)

	def test_anonymous_user_is_rejected(self):
		from django.contrib.auth.models import AnonymousUser

		self.assertFalse(self.check(AnonymousUser()))

	def test_citizen_is_rejected(self):
		self.assertFalse(self.check(make_user()))

	def test_profile_with_administrator_role_is_accepted(self):
		user = make_user("staff@example.com")
		user.account_profile.role = AccountProfile.Role.ADMINISTRATOR
		user.account_profile.save()
		self.assertTrue(self.check(user))

	def test_superuser_is_accepted(self):
		self.assertTrue(self.check(User.objects.create_superuser("root", "root@example.com", "SecurePassword!9")))


# ---------------------------------------------------------------------------
# CSRF cookie for the React frontend
# ---------------------------------------------------------------------------

class CsrfTests(APITestCase):
	def test_csrf_endpoint_sets_the_cookie(self):
		response = self.client.get(reverse("account-csrf"))
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertIn("csrftoken", response.cookies)
		self.assertTrue(response.data["csrfToken"])

	def test_logged_in_writes_need_the_csrf_header(self):
		client = APIClient(enforce_csrf_checks=True)  # behaves like a real browser
		client.force_login(make_user())

		response = client.patch(reverse("account-me"), {"description": "x"}, format="json")
		self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

		token = client.get(reverse("account-csrf")).data["csrfToken"]
		response = client.patch(
			reverse("account-me"), {"description": "x"}, format="json", HTTP_X_CSRFTOKEN=token
		)
		self.assertEqual(response.status_code, status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Password recovery (BR-13)
# ---------------------------------------------------------------------------

class PasswordResetTests(APITestCase):
	def setUp(self):
		self.user = make_user(password="OldPassword!9")

	def request_code(self, email="citizen@example.com"):
		with self.captureOnCommitCallbacks(execute=True):
			response = self.client.post(reverse("account-password-reset-request"), {"email": email})
		self.assertEqual(response.status_code, status.HTTP_200_OK)
		return response

	def last_code(self):
		return re.search(r"\b(\d{6})\b", mail.outbox[-1].body).group(1)

	def verify(self, code):
		return self.client.post(
			reverse("account-password-reset-verify"), {"email": "citizen@example.com", "code": code}
		)

	def confirm(self, code, new_password="NewPassword!9"):
		return self.client.post(
			reverse("account-password-reset-confirm"),
			{"email": "citizen@example.com", "code": code, "new_password": new_password},
		)

	def test_request_sends_a_code_by_email(self):
		self.request_code()
		self.assertEqual(len(mail.outbox), 1)
		self.assertEqual(mail.outbox[0].to, ["citizen@example.com"])
		self.assertRegex(mail.outbox[0].body, r"\b\d{6}\b")

	def test_unknown_email_gets_the_same_answer_and_no_email(self):
		known = self.request_code().data
		mail.outbox.clear()
		unknown = self.request_code("nobody@example.com").data
		self.assertEqual(known, unknown)
		self.assertEqual(len(mail.outbox), 0)

	def test_code_is_not_resent_within_a_minute(self):
		self.request_code()
		self.request_code()
		self.assertEqual(len(mail.outbox), 1)

	def test_code_is_stored_hashed(self):
		self.request_code()
		reset = PasswordResetCode.objects.get(user=self.user)
		self.assertNotEqual(reset.code_hash, self.last_code())

	def test_verify_accepts_the_right_code(self):
		self.request_code()
		self.assertEqual(self.verify(self.last_code()).status_code, status.HTTP_200_OK)

	def test_wrong_codes_count_as_attempts_and_block_the_code(self):
		self.request_code()
		code = self.last_code()
		wrong = "000000" if code != "000000" else "111111"
		for _ in range(services.RESET_CODE_MAX_ATTEMPTS):
			self.assertEqual(self.verify(wrong).status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(self.verify(code).status_code, status.HTTP_400_BAD_REQUEST)

	def test_expired_code_is_rejected(self):
		self.request_code()
		PasswordResetCode.objects.filter(user=self.user).update(
			expires_at=timezone.now() - timedelta(seconds=1)
		)
		self.assertEqual(self.verify(self.last_code()).status_code, status.HTTP_400_BAD_REQUEST)

	def test_a_new_code_replaces_the_previous_one(self):
		self.request_code()
		old_code = self.last_code()
		PasswordResetCode.objects.filter(user=self.user).update(
			created_at=timezone.now() - services.RESET_CODE_RESEND_INTERVAL - timedelta(seconds=1)
		)
		self.request_code()
		new_code = self.last_code()
		if old_code != new_code:
			self.assertEqual(self.verify(old_code).status_code, status.HTTP_400_BAD_REQUEST)
		self.assertEqual(self.verify(new_code).status_code, status.HTTP_200_OK)

	def test_confirm_changes_the_password_and_the_code_works_once(self):
		self.request_code()
		code = self.last_code()
		self.assertEqual(self.confirm(code).status_code, status.HTTP_204_NO_CONTENT)
		self.user.refresh_from_db()
		self.assertTrue(self.user.check_password("NewPassword!9"))
		self.assertEqual(self.confirm(code, "OtherPassword!9").status_code, status.HTTP_400_BAD_REQUEST)

	def test_weak_new_password_is_rejected_and_the_code_stays_valid(self):
		self.request_code()
		code = self.last_code()
		response = self.confirm(code, "123")
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn("new_password", response.data)
		self.user.refresh_from_db()
		self.assertTrue(self.user.check_password("OldPassword!9"))
		self.assertEqual(self.verify(code).status_code, status.HTTP_200_OK)

	def test_code_must_have_six_digits(self):
		response = self.verify("12ab")
		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn("code", response.data)
