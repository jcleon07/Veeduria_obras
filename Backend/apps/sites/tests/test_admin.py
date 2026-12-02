"""Business-rule validation of the admin forms (errors must appear in the form, not as a 500)."""
from decimal import Decimal

from django.test import TestCase

from apps.sites.admin import (
    ConstructionSiteForm,
    MilestoneForm,
    ProgressRecordForm,
    RoadClosureForm,
)

from .factories import days, make_site


def site_form_data(site, **overrides):
    data = {
        "name": site.name,
        "description": site.description,
        "type": site.type,
        "status": site.status,
        "geometry_kind": site.geometry_kind,
        "geometry": '{"type": "Point", "coordinates": [-74.08, 4.65]}',
        "budget": "1000.00",
        "start_date": site.start_date,
        "contractual_end_date": site.contractual_end_date,
        "estimated_end_date": site.estimated_end_date,
        "physical_progress": "0",
        "data_source": "Tests",
        "last_data_update": site.last_data_update,
        "locality": site.locality_id,
        "contractor": site.contractor_id,
        "responsible_entity": site.responsible_entity_id,
    }
    data.update(overrides)
    return data


class ProgressRecordFormTests(TestCase):
    def setUp(self):
        self.site = make_site(status="IN_PROGRESS", physical_progress=Decimal("40"))

    def form(self, site=None, progress="50", end=None):
        return ProgressRecordForm(data={
            "construction_site": (site or self.site).pk,
            "physical_progress": progress,
            "estimated_end_date": end or days(100),
        })

    def test_valid_progress(self):
        self.assertTrue(self.form().is_valid())

    def test_lower_progress_is_a_form_error(self):
        form = self.form(progress="39")
        self.assertFalse(form.is_valid())
        self.assertIn("physical_progress", form.errors)

    def test_finished_or_suspended_site_is_a_form_error(self):
        for status in ("FINISHED", "SUSPENDED"):
            form = self.form(site=make_site(status=status))
            self.assertFalse(form.is_valid())
            self.assertIn("construction_site", form.errors)


class ConstructionSiteFormTests(TestCase):
    def setUp(self):
        self.site = make_site()

    def test_valid_site(self):
        form = ConstructionSiteForm(data=site_form_data(self.site), instance=self.site)
        self.assertTrue(form.is_valid(), form.errors)

    def test_geometry_must_match_kind(self):
        form = ConstructionSiteForm(data=site_form_data(self.site, geometry_kind="LINE"), instance=self.site)
        self.assertFalse(form.is_valid())
        self.assertIn("geometry", form.errors)

    def test_in_progress_site_needs_start_date(self):  # BR-15
        data = site_form_data(self.site, status="IN_PROGRESS", start_date="")
        form = ConstructionSiteForm(data=data, instance=self.site)
        self.assertFalse(form.is_valid())
        self.assertIn("start_date", form.errors)


class InlineFormTests(TestCase):
    def test_milestone_completion_cannot_be_in_the_future(self):  # BR-23
        form = MilestoneForm(data={"name": "M", "planned_date": days(1), "actual_date": days(2)})
        self.assertFalse(form.is_valid())
        self.assertIn("actual_date", form.errors)

    def test_road_section_must_match_kind(self):
        form = RoadClosureForm(data={
            "road_section_kind": "LINE",
            "road_section": '{"type": "Point", "coordinates": [-74.08, 4.65]}',
            "description": "Closed",
            "start_date": days(-1),
        })
        self.assertFalse(form.is_valid())
        self.assertIn("road_section", form.errors)
