from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .models import AccountProfile


User = get_user_model()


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

	def test_login_profile_update_and_logout(self):
		user = User.objects.create_user(
			username="citizen@example.com",
			email="citizen@example.com",
			password="SecurePassword!9",
		)
		profile = AccountProfile.objects.create(user=user)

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
