from decimal import Decimal

from django.test import TestCase

from apps.documents.selectors import get_site_sheet_data
from apps.participation.services import add_rating
from apps.participation.tests.factories import make_citizen
from apps.sites.models import ConstructionSite
from apps.sites.tests.factories import make_closure, make_milestone, make_site


class SiteSheetDataTests(TestCase):
    """Data of the site data sheet (BR-05)."""

    def test_collects_the_data_of_the_site(self):
        """Milestones by date, only active closures, rating and progress."""
        site = make_site(physical_progress="40")
        second, first = make_milestone(site, planned=20), make_milestone(site, planned=5)
        active = make_closure(site)
        make_closure(site, start=-10, end=-2)
        add_rating(citizen=make_citizen(), site=site, score=4)
        data = get_site_sheet_data(site.pk)
        self.assertEqual(data["site"], site)
        self.assertEqual(data["milestones"], [first, second])
        self.assertEqual(data["road_closures"], [active])
        self.assertEqual(data["rating"], {"average": 4, "count": 1})
        self.assertEqual(data["planned_progress"], Decimal("50"))
        self.assertEqual(data["performance_index"], Decimal("0.80"))

    def test_site_without_start_date_or_ratings(self):
        """The values that cannot be calculated are None."""
        data = get_site_sheet_data(make_site(start_date=None).pk)
        self.assertIsNone(data["planned_progress"])
        self.assertIsNone(data["performance_index"])
        self.assertIsNone(data["rating"]["average"])

    def test_missing_site(self):
        """The view turns this error into a 404."""
        with self.assertRaises(ConstructionSite.DoesNotExist):
            get_site_sheet_data(999)