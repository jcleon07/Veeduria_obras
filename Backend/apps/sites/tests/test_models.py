"""BR-20: planned progress (linear between start and contractual end) and performance index."""
from datetime import date
from decimal import Decimal

from django.test import TestCase

from apps.sites.models import Contractor

from .factories import make_site


class ContractorTests(TestCase):
    def test_tax_id_is_optional_and_not_unique_when_missing(self):
        Contractor.objects.create(name="Consorcio A")
        Contractor.objects.create(name="Consorcio B")
        self.assertEqual(Contractor.objects.filter(tax_id__isnull=True).count(), 2)
        self.assertEqual(str(Contractor.objects.get(name="Consorcio A")), "Consorcio A")


class PlannedProgressTests(TestCase):
    def setUp(self):
        # 100-day schedule: 2026-01-01 -> 2026-04-11
        self.site = make_site(
            start_date=date(2026, 1, 1),
            contractual_end_date=date(2026, 4, 11),
            estimated_end_date=date(2026, 4, 11),
        )

    def test_none_without_start_date(self):
        site = make_site(status="PLANNED", start_date=None)
        self.assertIsNone(site.planned_progress())
        self.assertIsNone(site.performance_index())

    def test_zero_on_or_before_the_start_date(self):
        self.assertEqual(self.site.planned_progress(on=date(2025, 12, 20)), Decimal("0"))
        self.assertEqual(self.site.planned_progress(on=date(2026, 1, 1)), Decimal("0"))

    def test_linear_between_start_and_contractual_end(self):
        self.assertEqual(self.site.planned_progress(on=date(2026, 2, 20)), Decimal("50.00"))  # day 50 of 100
        self.assertEqual(self.site.planned_progress(on=date(2026, 1, 26)), Decimal("25.00"))  # day 25 of 100

    def test_100_on_or_after_the_contractual_end(self):
        self.assertEqual(self.site.planned_progress(on=date(2026, 4, 11)), Decimal("100"))
        self.assertEqual(self.site.planned_progress(on=date(2026, 6, 1)), Decimal("100"))


class PerformanceIndexTests(TestCase):
    def make(self, progress):
        return make_site(
            start_date=date(2026, 1, 1),
            contractual_end_date=date(2026, 4, 11),
            estimated_end_date=date(2026, 4, 11),
            physical_progress=Decimal(progress),
        )

    def test_behind_schedule_is_below_1(self):
        self.assertEqual(self.make("25").performance_index(on=date(2026, 2, 20)), Decimal("0.50"))

    def test_on_schedule_is_1(self):
        self.assertEqual(self.make("50").performance_index(on=date(2026, 2, 20)), Decimal("1.00"))

    def test_ahead_of_schedule_is_above_1(self):
        self.assertEqual(self.make("75").performance_index(on=date(2026, 2, 20)), Decimal("1.50"))

    def test_none_without_contractual_end_date(self):
        site = make_site(start_date=date(2026, 1, 1), contractual_end_date=None, estimated_end_date=None)
        self.assertIsNone(site.planned_progress(on=date(2026, 2, 20)))
        self.assertIsNone(site.performance_index(on=date(2026, 2, 20)))

    def test_none_with_unknown_progress(self):
        site = self.make("0")
        site.physical_progress = None
        self.assertIsNone(site.performance_index(on=date(2026, 2, 20)))

    def test_none_while_nothing_is_planned_yet(self):
        self.assertIsNone(self.make("0").performance_index(on=date(2026, 1, 1)))
