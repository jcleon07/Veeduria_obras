import shutil
import tempfile
from unittest import mock
from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, override_settings

from apps.sites import events, services
from apps.sites.models import ConstructionSite, Milestone, ProgressRecord, RoadClosure, SiteImage

from .factories import (
    days,
    make_closure,
    make_contractor,
    make_entity,
    make_locality,
    make_milestone,
    make_progress,
    make_site,
    point,
    today,
)

# Smallest valid GIF (1x1 pixel).
TINY_GIF = (
    b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00"
    b"\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
)


def make_admin():
    return get_user_model().objects.create_user(username="admin_services", password="x")


def site_payload(**overrides):
    data = {
        "name": "New site",
        "description": "Description",
        "type": "BUILDING",
        "status": "PLANNED",
        "geometry_kind": "POINT",
        "geometry": point(),
        "budget": Decimal("1000.00"),
        "start_date": None,
        "contractual_end_date": days(200),
        "estimated_end_date": days(200),
        "locality": make_locality(),
        "contractor": make_contractor(),
        "responsible_entity": make_entity(),
    }
    data.update(overrides)
    return data


# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------

class CreateSiteTests(TestCase):
    def test_creates_site_with_zero_progress_and_traceability(self):
        site = services.create_site(data_source="Open data portal", **site_payload())
        self.assertEqual(site.physical_progress, Decimal("0"))
        self.assertEqual(site.data_source, "Open data portal")   # BR-21
        self.assertEqual(site.last_data_update, today())

    def test_progress_cannot_be_set_on_creation(self):
        with self.assertRaises(ValidationError):
            services.create_site(data_source="x", physical_progress=50, **site_payload())

    def test_in_progress_site_needs_start_date(self):  # BR-15
        with self.assertRaises(ValidationError) as ctx:
            services.create_site(data_source="x", **site_payload(status="IN_PROGRESS"))
        self.assertIn("start_date", ctx.exception.message_dict)

    def test_geometry_must_match_kind(self):
        with self.assertRaises(ValidationError) as ctx:
            services.create_site(data_source="x", **site_payload(geometry_kind="LINE"))
        self.assertIn("geometry", ctx.exception.message_dict)

    def test_line_needs_two_points(self):
        line = {"type": "LineString", "coordinates": [[-74.1, 4.6]]}
        with self.assertRaises(ValidationError):
            services.create_site(data_source="x", **site_payload(geometry_kind="LINE", geometry=line))

    def test_check_constraints_are_validated(self):
        with self.assertRaises(ValidationError):
            services.create_site(data_source="x", **site_payload(budget=Decimal("-1")))
        with self.assertRaises(ValidationError):
            services.create_site(
                data_source="x",
                **site_payload(start_date=days(10), contractual_end_date=days(5)),
            )
        self.assertFalse(ConstructionSite.objects.exists())


class UpdateSiteTests(TestCase):
    def setUp(self):
        self.site = make_site(last_data_update=days(-30), data_source="Old source")

    def test_updates_fields_and_traceability(self):
        services.update_site(site=self.site, data_source="New source", name="Renamed")
        self.site.refresh_from_db()
        self.assertEqual(self.site.name, "Renamed")
        self.assertEqual(self.site.data_source, "New source")
        self.assertEqual(self.site.last_data_update, today())

    def test_progress_fields_cannot_be_edited_directly(self):  # BR-22
        for field, value in [("physical_progress", 90), ("estimated_end_date", days(10))]:
            with self.assertRaises(ValidationError):
                services.update_site(site=self.site, data_source="x", **{field: value})

    def test_invalid_update_is_not_saved(self):
        with self.assertRaises(ValidationError):
            services.update_site(site=self.site, data_source="x", budget=Decimal("-5"))
        self.site.refresh_from_db()
        self.assertGreaterEqual(self.site.budget, 0)


class DeleteSiteTests(TestCase):
    def test_cascades_to_related_rows(self):  # BR-25
        site = make_site()
        make_progress(site, 10)
        make_milestone(site)
        make_closure(site)
        services.delete_site(site=site)
        self.assertFalse(ConstructionSite.objects.exists())
        self.assertFalse(ProgressRecord.objects.exists())
        self.assertFalse(Milestone.objects.exists())
        self.assertFalse(RoadClosure.objects.exists())


# ---------------------------------------------------------------------------
# Progress
# ---------------------------------------------------------------------------

class RegisterProgressTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.site = make_site(status="IN_PROGRESS", physical_progress=Decimal("30"))

    def register(self, progress, site=None, estimated_end_date=None):
        return services.register_progress(
            site=site or self.site,
            progress=progress,
            estimated_end_date=estimated_end_date or days(150),
            admin=self.admin,
        )

    def test_first_progress_on_a_site_with_unknown_progress(self):
        site = make_site(status="IN_PROGRESS", physical_progress=None, estimated_end_date=None)
        self.register(10, site=site)
        site.refresh_from_db()
        self.assertEqual(site.physical_progress, Decimal("10"))
        self.assertEqual(site.estimated_end_date, days(150))

    def test_creates_record_and_updates_site(self):  # BR-22
        record = self.register(45)
        self.site.refresh_from_db()
        self.assertEqual(record.physical_progress, Decimal("45"))
        self.assertEqual(record.registered_by, self.admin)
        self.assertEqual(self.site.physical_progress, Decimal("45"))
        self.assertEqual(self.site.estimated_end_date, days(150))
        self.assertEqual(self.site.last_data_update, today())

    def test_previous_records_are_kept(self):  # BR-22
        self.register(40)
        self.register(55)
        values = list(
            ProgressRecord.objects.filter(construction_site=self.site)
            .order_by("recorded_at").values_list("physical_progress", flat=True)
        )
        self.assertEqual(values, [Decimal("40"), Decimal("55")])

    def test_same_progress_as_current_is_allowed(self):
        self.register(30)
        self.site.refresh_from_db()
        self.assertEqual(self.site.physical_progress, Decimal("30"))

    def test_progress_cannot_decrease(self):
        with self.assertRaises(ValidationError) as ctx:
            self.register(29.99)
        self.assertIn("physical_progress", ctx.exception.message_dict)
        self.assertFalse(ProgressRecord.objects.exists())

    def test_progress_must_be_between_0_and_100(self):
        for value in (-1, 100.01):
            with self.assertRaises(ValidationError):
                self.register(value)

    def test_finished_or_suspended_sites_reject_progress(self):
        for status in ("FINISHED", "SUSPENDED"):
            site = make_site(status=status)
            with self.assertRaises(ValidationError):
                self.register(50, site=site)
        self.assertFalse(ProgressRecord.objects.exists())

    def test_planned_site_becomes_active(self):
        planned = make_site(status="PLANNED", start_date=None)
        self.register(5, site=planned)
        planned.refresh_from_db()
        self.assertEqual(planned.status, "IN_PROGRESS")
        self.assertEqual(planned.start_date, today())   # BR-15: active sites have a start date

    def test_planned_site_keeps_its_start_date(self):
        planned = make_site(status="PLANNED", start_date=days(-3))
        self.register(5, site=planned)
        planned.refresh_from_db()
        self.assertEqual(planned.status, "IN_PROGRESS")
        self.assertEqual(planned.start_date, days(-3))

    def test_estimated_end_date_cannot_be_before_start(self):
        with self.assertRaises(ValidationError) as ctx:
            self.register(40, estimated_end_date=self.site.start_date - timedelta(days=1))
        self.assertIn("estimated_end_date", ctx.exception.message_dict)

    def test_validate_new_progress_does_not_write(self):
        services.validate_new_progress(site=self.site, progress=60, estimated_end_date=days(100))
        self.assertFalse(ProgressRecord.objects.exists())

    def test_reaching_100_finishes_the_site(self):
        self.register(100)
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, "FINISHED")
        self.assertEqual(self.site.physical_progress, Decimal("100"))

    def test_planned_site_reaching_100_is_finished_with_a_start_date(self):
        planned = make_site(status="PLANNED", start_date=None)
        self.register(100, site=planned)
        planned.refresh_from_db()
        self.assertEqual(planned.status, "FINISHED")
        self.assertEqual(planned.start_date, today())

    def test_progress_below_100_keeps_the_site_in_progress(self):
        self.register(99.99)
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, "IN_PROGRESS")

    def test_finished_site_rejects_more_progress(self):
        self.register(100)
        self.site.refresh_from_db()
        with self.assertRaises(ValidationError):
            self.register(100)

    def test_progress_event_is_published_after_commit(self):  # Observer
        received = []
        with mock.patch.object(events, "_progress_listeners", [received.append]):
            with self.captureOnCommitCallbacks(execute=True):
                record = self.register(50)
        self.assertEqual(received, [record])

    def test_no_event_when_progress_is_rejected(self):
        received = []
        with mock.patch.object(events, "_progress_listeners", [received.append]):
            with self.captureOnCommitCallbacks(execute=True):
                with self.assertRaises(ValidationError):
                    self.register(10)  # lower than the current 30%
        self.assertEqual(received, [])

    def test_a_failing_listener_does_not_stop_the_others(self):
        received = []

        def broken(record):
            raise RuntimeError("listener failure")

        with mock.patch.object(events, "_progress_listeners", [broken, received.append]):
            with self.assertLogs("apps.sites.events", level="ERROR"):
                with self.captureOnCommitCallbacks(execute=True):
                    record = self.register(60)
        self.assertEqual(received, [record])


# ---------------------------------------------------------------------------
# Milestones
# ---------------------------------------------------------------------------

class MilestoneServiceTests(TestCase):
    def setUp(self):
        self.site = make_site(last_data_update=days(-30))

    def test_add_milestone_touches_site(self):
        milestone = services.add_milestone(site=self.site, name="Foundations", planned_date=days(20))
        self.assertFalse(milestone.is_completed)
        self.site.refresh_from_db()
        self.assertEqual(self.site.last_data_update, today())

    def test_complete_milestone_defaults_to_today(self):  # BR-23
        milestone = make_milestone(self.site, planned=-5)
        services.complete_milestone(milestone=milestone)
        milestone.refresh_from_db()
        self.assertEqual(milestone.actual_date, today())
        self.assertTrue(milestone.is_completed)

    def test_cannot_complete_twice(self):
        milestone = make_milestone(self.site, planned=-5, actual=-4)
        with self.assertRaises(ValidationError):
            services.complete_milestone(milestone=milestone)

    def test_completion_date_cannot_be_in_the_future(self):
        milestone = make_milestone(self.site, planned=5)
        with self.assertRaises(ValidationError):
            services.complete_milestone(milestone=milestone, actual_date=days(1))

    def test_delete_milestone(self):
        milestone = make_milestone(self.site)
        services.delete_milestone(milestone=milestone)
        self.assertFalse(Milestone.objects.exists())


# ---------------------------------------------------------------------------
# Road closures
# ---------------------------------------------------------------------------

class RoadClosureServiceTests(TestCase):
    def setUp(self):
        self.site = make_site()

    def create(self, **overrides):
        data = {
            "site": self.site,
            "road_section_kind": "POINT",
            "road_section": point(),
            "description": "Lane closed",
            "start_date": days(-1),
        }
        data.update(overrides)
        return services.create_road_closure(**data)

    def test_create_indefinite_closure(self):  # BR-24
        closure = self.create()
        self.assertIsNone(closure.end_date)

    def test_end_before_start_is_rejected(self):
        with self.assertRaises(ValidationError):
            self.create(start_date=days(5), end_date=days(1))

    def test_section_must_match_kind(self):
        with self.assertRaises(ValidationError) as ctx:
            self.create(road_section_kind="LINE")
        self.assertIn("road_section", ctx.exception.message_dict)

    def test_end_closure_defaults_to_today(self):
        closure = self.create()
        services.end_road_closure(closure=closure)
        closure.refresh_from_db()
        self.assertEqual(closure.end_date, today())

    def test_cannot_end_before_start(self):
        closure = self.create(start_date=days(-1))
        with self.assertRaises(ValidationError):
            services.end_road_closure(closure=closure, end_date=days(-2))

    def test_cannot_end_an_already_finished_closure(self):
        closure = make_closure(self.site, start=-20, end=-5)
        with self.assertRaises(ValidationError):
            services.end_road_closure(closure=closure)


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------

class SiteImageServiceTests(TestCase):
    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls.media_root = tempfile.mkdtemp()
        cls._override = override_settings(MEDIA_ROOT=cls.media_root)
        cls._override.enable()

    @classmethod
    def tearDownClass(cls):
        cls._override.disable()
        shutil.rmtree(cls.media_root, ignore_errors=True)
        super().tearDownClass()

    def setUp(self):
        self.site = make_site()

    def test_add_image(self):
        upload = SimpleUploadedFile("photo.gif", TINY_GIF, content_type="image/gif")
        image = services.add_site_image(site=self.site, image=upload, caption="Front")
        self.assertTrue(image.image.name.startswith("sites/"))
        self.assertEqual(SiteImage.objects.count(), 1)

    def test_rejects_non_image_extension(self):
        upload = SimpleUploadedFile("notes.txt", b"hello", content_type="text/plain")
        with self.assertRaises(ValidationError):
            services.add_site_image(site=self.site, image=upload)

    def test_rejects_fake_image_with_image_extension(self):
        upload = SimpleUploadedFile("photo.gif", b"this is not an image", content_type="image/gif")
        with self.assertRaises(ValidationError) as ctx:
            services.add_site_image(site=self.site, image=upload)
        self.assertIn("image", ctx.exception.message_dict)

    def test_rejects_files_over_5_mb(self):
        upload = SimpleUploadedFile("big.gif", b"0" * (services.MAX_IMAGE_SIZE + 1))
        with self.assertRaises(ValidationError):
            services.add_site_image(site=self.site, image=upload)

    def test_delete_image_removes_file_after_commit(self):
        upload = SimpleUploadedFile("photo.gif", TINY_GIF, content_type="image/gif")
        image = services.add_site_image(site=self.site, image=upload)
        storage, name = image.image.storage, image.image.name
        self.assertTrue(storage.exists(name))

        with self.captureOnCommitCallbacks(execute=True):
            services.delete_site_image(site_image=image)

        self.assertFalse(SiteImage.objects.exists())
        self.assertFalse(storage.exists(name))
