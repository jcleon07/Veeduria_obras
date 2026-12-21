"""NFR_03: at most 60 queries per minute to a site's detail, per user (per IP if anonymous)."""
from unittest import mock

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import SimpleTestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from .factories import make_site

User = get_user_model()
OK, LIMITED = status.HTTP_200_OK, status.HTTP_429_TOO_MANY_REQUESTS


class ThrottleSettingsTests(SimpleTestCase):
    def test_configured_rate_is_60_per_minute(self):
        self.assertEqual(settings.REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]["site_detail"], "60/min")


class SiteDetailThrottleTests(APITestCase):
    def setUp(self):
        cache.clear()  # the counters live in the cache
        self.addCleanup(cache.clear)
        # A low limit keeps the tests fast; the real one is checked in ThrottleSettingsTests.
        # patch.dict changes the settings dict itself, so that check cannot run in this class.
        patcher = mock.patch.dict(ScopedRateThrottle.THROTTLE_RATES, {"site_detail": "3/min"})
        patcher.start()
        self.addCleanup(patcher.stop)
        self.site = make_site()
        self.url = reverse("sites:site-detail", args=[self.site.id])

    def get_detail(self, times):
        return [self.client.get(self.url).status_code for _ in range(times)]

    def test_requests_over_the_limit_are_rejected(self):
        self.assertEqual(self.get_detail(4), [OK, OK, OK, LIMITED])

    def test_rejection_says_when_to_retry(self):
        self.get_detail(3)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, LIMITED)
        self.assertIn("Retry-After", response)

    def test_each_user_has_its_own_counter(self):
        self.get_detail(3)  # anonymous: counted by IP
        citizen = User.objects.create_user("citizen@example.com", "citizen@example.com", "SecurePassword!9")
        self.client.force_login(citizen)
        self.assertEqual(self.get_detail(3), [OK, OK, OK])

    def test_other_endpoints_are_not_limited(self):
        self.get_detail(4)
        self.assertEqual(self.client.get(reverse("sites:site-list")).status_code, OK)

    def test_administrator_writes_are_not_limited(self):
        admin = User.objects.create_superuser("admin@example.com", "admin@example.com", "SecurePassword!9")
        self.client.force_login(admin)
        self.get_detail(3)
        response = self.client.patch(self.url, {"name": "Renamed"}, format="json")
        self.assertEqual(response.status_code, OK)
