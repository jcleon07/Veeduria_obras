from django.urls import reverse
from rest_framework.test import APITestCase

from apps.participation.tests.factories import make_admin, make_citizen
from apps.sites.tests.factories import make_site


def url(name, *args):
    """Address of an endpoint of this module."""
    return reverse(f"documents:{name}", args=args)


class PetitionGuideViewTests(APITestCase):
    """GET petition-guide/."""

    def test_anyone_can_read_the_guide(self):
        """Visitors too; it says that DistriMaps does not file petitions (BR-06, BR-34)."""
        response = self.client.get(url("petition-guide"))
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["steps"])
        self.assertIn("no radica", response.data["disclaimer"])


class DownloadViewTests(APITestCase):
    """GET sites/<id>/petition/ and sites/<id>/sheet/."""

    names = ("site-petition", "site-sheet")

    @classmethod
    def setUpTestData(cls):
        """Ana, an administrator and a site."""
        cls.ana, cls.admin = make_citizen(), make_admin()
        cls.site = make_site(name="Puente Calle 153")

    def test_only_citizens_download(self):
        """Visitors and administrators get 403 (BR-05, BR-06)."""
        for name in self.names:
            for user in (None, self.admin):
                self.client.force_authenticate(user)
                response = self.client.get(url(name, self.site.pk))
                self.assertEqual(response.status_code, 403)

    def test_missing_site(self):
        """Both answer 404."""
        self.client.force_authenticate(self.ana)
        for name in self.names:
            self.assertEqual(self.client.get(url(name, 999)).status_code, 404)

    def test_citizen_downloads_both_pdf(self):
        """The browser receives a PDF with its file name."""
        self.client.force_authenticate(self.ana)
        files = ("ana_perez_puente_calle_153.pdf", "ficha_puente_calle_153.pdf")
        for name, filename in zip(self.names, files):
            response = self.client.get(url(name, self.site.pk))
            self.assertEqual(response.status_code, 200)
            self.assertEqual(response["Content-Type"], "application/pdf")
            self.assertEqual(response["Content-Disposition"], f'attachment; filename="{filename}"')
            self.assertTrue(response.content.startswith(b"%PDF"))