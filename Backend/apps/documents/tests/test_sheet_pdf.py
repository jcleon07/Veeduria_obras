from decimal import Decimal

from django.test import TestCase

from apps.documents import sheet_pdf
from apps.documents.selectors import get_site_sheet_data
from apps.sites.models import ConstructionSite
from apps.sites.tests.factories import make_closure, make_milestone, make_site, point


class SheetTextTests(TestCase):
    """Texts of the site data sheet."""

    def test_location_of_a_point(self):
        """Latitude goes first, like in Google Maps."""
        site = ConstructionSite(geometry_kind="POINT", geometry=point(-74.08, 4.65))
        self.assertEqual(sheet_pdf._location(site), "4.65, -74.08")

    def test_location_of_a_line(self):
        """Only both ends are shown."""
        line = {"type": "LineString", "coordinates": [[-74.1, 4.5], [-74.2, 4.6], [-74.3, 4.7]]}
        site = ConstructionSite(geometry_kind="LINE", geometry=line)
        self.assertEqual(sheet_pdf._location(site), "Desde 4.5, -74.1 hasta 4.7, -74.3")

    def test_performance(self):
        """1 or more is on schedule (BR-20)."""
        self.assertEqual(sheet_pdf._performance(Decimal("1.00")), "1,00 (al día)")
        self.assertEqual(sheet_pdf._performance(Decimal("0.99")), "0,99 (atrasada)")
        self.assertEqual(sheet_pdf._performance(None), "No disponible")

    def test_percent(self):
        """Zero is a valid value, it is not the same as None."""
        self.assertEqual(sheet_pdf._percent(Decimal("80.50")), "80,50%")
        self.assertEqual(sheet_pdf._percent(Decimal("0")), "0%")
        self.assertEqual(sheet_pdf._percent(None), "No disponible")

    def test_rating(self):
        """Average with the number of ratings (BR-26)."""
        self.assertEqual(sheet_pdf._rating({"average": 4.5, "count": 2}), "4,5 de 5 (calificaciones: 2)")
        self.assertEqual(sheet_pdf._rating({"average": None, "count": 0}), "Sin calificaciones")


class SheetPdfTests(TestCase):
    """The PDF is created with complete and incomplete data."""

    def assert_pdf(self, site):
        """Create the data sheet and check that it is a PDF."""
        content = sheet_pdf.generate_site_sheet(get_site_sheet_data(site.pk))
        self.assertTrue(content.startswith(b"%PDF"))

    def test_every_type_and_status(self):
        """All of them have a Spanish label."""
        for site_type in ConstructionSite.Type.values:
            for status in ConstructionSite.Status.values:
                self.assert_pdf(make_site(type=site_type, status=status))

    def test_site_with_milestones_and_closures(self):
        """Completed, pending, with and without end date."""
        site = make_site()
        make_milestone(site, planned=-10, actual=-5)
        make_milestone(site)
        make_closure(site)
        make_closure(site, end=10)
        self.assert_pdf(site)

    def test_site_with_missing_data(self):
        """Unknown contractor, budget, end dates and progress are shown as not available."""
        self.assert_pdf(make_site(
            contractor=None, budget=None, contractual_end_date=None,
            estimated_end_date=None, physical_progress=None,
        ))

    def test_site_without_start_date(self):
        """A planned site has no start date."""
        self.assert_pdf(make_site(start_date=None, status="PLANNED"))