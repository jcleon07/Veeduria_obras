"""Administrator write endpoints and the comparison endpoint."""
import shutil
import tempfile
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.sites.models import ConstructionSite, Milestone, ProgressRecord, RoadClosure, SiteImage

from .factories import (
    days,
    make_closure,
    make_contractor,
    make_entity,
    make_locality,
    make_milestone,
    make_site,
    point,
    today,
)

User = get_user_model()

TINY_GIF = (
    b"GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff!\xf9\x04\x01\x00"
    b"\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;"
)


class AdminApiTestCase(APITestCase):
    """Logs in as an administrator by default; as_citizen() / as_anonymous() switch users."""

    def setUp(self):
        self.admin = User.objects.create_superuser("admin@example.com", "admin@example.com", "SecurePassword!9")
        self.client.force_login(self.admin)

    def as_citizen(self):
        citizen = User.objects.create_user("citizen@example.com", "citizen@example.com", "SecurePassword!9")
        self.client.force_login(citizen)

    def as_anonymous(self):
        self.client.logout()


# ---------------------------------------------------------------------------
# Permissions
# ---------------------------------------------------------------------------

class WritePermissionTests(AdminApiTestCase):
    def test_anonymous_and_citizens_cannot_write(self):
        site = make_site()
        writes = [
            ("post", reverse("sites:site-list"), {}),
            ("patch", reverse("sites:site-detail", args=[site.id]), {"name": "x"}),
            ("delete", reverse("sites:site-detail", args=[site.id]), None),
            ("post", reverse("sites:site-progress", args=[site.id]), {}),
            ("post", reverse("sites:site-milestone-create", args=[site.id]), {}),
            ("post", reverse("sites:site-road-closure-create", args=[site.id]), {}),
            ("post", reverse("sites:site-image-create", args=[site.id]), {}),
        ]
        for login in (self.as_anonymous, self.as_citizen):
            login()
            for method, url, data in writes:
                response = getattr(self.client, method)(url, data, format="json")
                self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN, (method, url))
        self.assertTrue(ConstructionSite.objects.filter(pk=site.pk).exists())

    def test_reads_stay_public(self):
        site = make_site()
        self.as_anonymous()
        self.assertEqual(self.client.get(reverse("sites:site-list")).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(reverse("sites:site-detail", args=[site.id])).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(reverse("sites:site-progress", args=[site.id])).status_code, status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Sites
# ---------------------------------------------------------------------------

class SiteWriteTests(AdminApiTestCase):
    def payload(self, **overrides):
        data = {
            "name": "New school",
            "description": "Public school",
            "type": "BUILDING",
            "status": "PLANNED",
            "geometry_kind": "POINT",
            "geometry": point(),
            "budget": "1500000.00",
            "start_date": None,
            "contractual_end_date": str(days(300)),
            "estimated_end_date": str(days(300)),
            "locality": make_locality().id,
            "contractor": make_contractor().id,
            "responsible_entity": make_entity().id,
            "data_source": "Open data portal",
        }
        data.update(overrides)
        return data

    def test_create_site(self):
        response = self.client.post(reverse("sites:site-list"), self.payload(), format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        site = ConstructionSite.objects.get(pk=response.data["id"])
        self.assertEqual(site.physical_progress, Decimal("0"))
        self.assertEqual(site.data_source, "Open data portal")
        self.assertEqual(site.last_data_update, today())

    def test_business_rule_errors_are_400_by_field(self):
        response = self.client.post(
            reverse("sites:site-list"), self.payload(geometry_kind="LINE"), format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("geometry", response.data)

        response = self.client.post(
            reverse("sites:site-list"), self.payload(status="IN_PROGRESS"), format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("start_date", response.data)
        self.assertFalse(ConstructionSite.objects.exists())

    def test_format_errors_are_400(self):
        response = self.client.post(
            reverse("sites:site-list"), self.payload(budget="abc", locality=999999), format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("budget", response.data)
        self.assertIn("locality", response.data)

    def test_update_site(self):
        site = make_site(data_source="Old source")
        response = self.client.patch(
            reverse("sites:site-detail", args=[site.id]),
            {"name": "Renamed", "data_source": "New source"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        site.refresh_from_db()
        self.assertEqual(site.name, "Renamed")
        self.assertEqual(site.data_source, "New source")

    def test_update_keeps_the_data_source_when_not_sent(self):
        site = make_site(data_source="Old source")
        self.client.patch(reverse("sites:site-detail", args=[site.id]), {"name": "Renamed"}, format="json")
        site.refresh_from_db()
        self.assertEqual(site.data_source, "Old source")
        self.assertEqual(site.last_data_update, today())

    def test_progress_fields_are_not_editable_through_patch(self):  # BR-22
        site = make_site(physical_progress=Decimal("10"))
        self.client.patch(
            reverse("sites:site-detail", args=[site.id]), {"physical_progress": "90"}, format="json"
        )
        site.refresh_from_db()
        self.assertEqual(site.physical_progress, Decimal("10"))

    def test_delete_site(self):
        site = make_site()
        make_milestone(site)
        response = self.client.delete(reverse("sites:site-detail", args=[site.id]))
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(ConstructionSite.objects.exists())
        self.assertFalse(Milestone.objects.exists())

    def test_missing_site_is_404(self):
        self.assertEqual(
            self.client.patch(reverse("sites:site-detail", args=[999999]), {"name": "x"}, format="json").status_code,
            status.HTTP_404_NOT_FOUND,
        )
        self.assertEqual(
            self.client.delete(reverse("sites:site-detail", args=[999999])).status_code,
            status.HTTP_404_NOT_FOUND,
        )


# ---------------------------------------------------------------------------
# Progress
# ---------------------------------------------------------------------------

class ProgressWriteTests(AdminApiTestCase):
    def setUp(self):
        super().setUp()
        self.site = make_site(status="IN_PROGRESS", physical_progress=Decimal("30"))
        self.url = reverse("sites:site-progress", args=[self.site.id])

    def post(self, progress, end=None):
        return self.client.post(
            self.url,
            {"physical_progress": progress, "estimated_end_date": str(end or days(150))},
            format="json",
        )

    def test_register_progress(self):
        response = self.post("45")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(ProgressRecord.objects.get().registered_by, self.admin)
        self.site.refresh_from_db()
        self.assertEqual(self.site.physical_progress, Decimal("45"))

    def test_lower_progress_is_400(self):
        response = self.post("20")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("physical_progress", response.data)

    def test_reaching_100_finishes_the_site_and_blocks_more_progress(self):
        self.assertEqual(self.post("100").status_code, status.HTTP_201_CREATED)
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, "FINISHED")
        response = self.post("100")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("construction_site", response.data)


# ---------------------------------------------------------------------------
# Milestones and road closures
# ---------------------------------------------------------------------------

class MilestoneWriteTests(AdminApiTestCase):
    def test_add_complete_and_delete(self):
        site = make_site()
        response = self.client.post(
            reverse("sites:site-milestone-create", args=[site.id]),
            {"name": "Foundations", "planned_date": str(days(-5))},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        milestone_id = response.data["id"]

        response = self.client.post(reverse("sites:milestone-complete", args=[milestone_id]), {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["is_completed"])

        response = self.client.post(reverse("sites:milestone-complete", args=[milestone_id]), {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)  # already completed

        response = self.client.delete(reverse("sites:milestone-detail", args=[milestone_id]))
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Milestone.objects.exists())

    def test_future_completion_date_is_400(self):
        milestone = make_milestone(make_site(), planned=5)
        response = self.client.post(
            reverse("sites:milestone-complete", args=[milestone.id]),
            {"actual_date": str(days(1))},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("actual_date", response.data)


class RoadClosureWriteTests(AdminApiTestCase):
    def test_create_and_end_closure(self):
        site = make_site()
        response = self.client.post(
            reverse("sites:site-road-closure-create", args=[site.id]),
            {
                "road_section_kind": "POINT",
                "road_section": point(),
                "description": "Lane closed",
                "start_date": str(days(-2)),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data["end_date"])  # indefinite (BR-24)

        response = self.client.post(reverse("sites:road-closure-end", args=[response.data["id"]]), {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["end_date"], str(today()))

    def test_end_before_start_is_400(self):
        closure = make_closure(make_site(), start=-1)
        response = self.client.post(
            reverse("sites:road-closure-end", args=[closure.id]), {"end_date": str(days(-3))}, format="json"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("end_date", response.data)
        self.assertTrue(RoadClosure.objects.filter(pk=closure.pk, end_date__isnull=True).exists())


# ---------------------------------------------------------------------------
# Images
# ---------------------------------------------------------------------------

class ImageWriteTests(AdminApiTestCase):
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

    def test_upload_and_delete_image(self):
        site = make_site()
        upload = SimpleUploadedFile("photo.gif", TINY_GIF, content_type="image/gif")
        response = self.client.post(
            reverse("sites:site-image-create", args=[site.id]),
            {"image": upload, "caption": "Front"},
            format="multipart",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("/media/sites/", response.data["image"])

        response = self.client.delete(reverse("sites:site-image-detail", args=[response.data["id"]]))
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(SiteImage.objects.exists())

    def test_non_image_is_400(self):
        site = make_site()
        upload = SimpleUploadedFile("notes.txt", b"hello", content_type="text/plain")
        response = self.client.post(
            reverse("sites:site-image-create", args=[site.id]), {"image": upload}, format="multipart"
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("image", response.data)


# ---------------------------------------------------------------------------
# Comparison (registered users)
# ---------------------------------------------------------------------------

class ComparisonViewTests(AdminApiTestCase):
    def setUp(self):
        super().setUp()
        self.a = make_site(name="A site")
        self.b = make_site(name="B site")
        self.url = reverse("sites:site-compare")

    def test_requires_login(self):
        self.as_anonymous()
        response = self.client.get(self.url, {"ids": f"{self.a.id},{self.b.id}"})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_citizen_can_compare(self):
        self.as_citizen()
        response = self.client.get(self.url, {"ids": f"{self.b.id},{self.a.id}"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([s["id"] for s in response.data], [self.a.id, self.b.id])
        self.assertIn("planned_progress", response.data[0])
        self.assertIn("performance_index", response.data[0])

    def test_needs_between_2_and_4_different_sites(self):
        extra = [make_site().id for _ in range(3)]
        for ids in (f"{self.a.id}", f"{self.a.id},{self.a.id}", ",".join(map(str, [self.a.id, self.b.id, *extra]))):
            response = self.client.get(self.url, {"ids": ids})
            self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST, ids)

    def test_invalid_or_missing_ids_are_400(self):
        self.assertEqual(self.client.get(self.url, {"ids": "a,b"}).status_code, status.HTTP_400_BAD_REQUEST)
        response = self.client.get(self.url, {"ids": f"{self.a.id},999999"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("999999", str(response.data["ids"]))


# ---------------------------------------------------------------------------
# GET /api/v1/sites/stats/by-locality/
# ---------------------------------------------------------------------------

class SiteStatsByLocalityViewTests(AdminApiTestCase):
    url = reverse("sites:site-stats-by-locality")

    def test_counts_per_status_for_every_locality(self):
        bosa = make_locality(name="Bosa")
        make_locality(name="Usme")  # no sites: still listed, with zeros
        make_site(locality=bosa, status="PLANNED", start_date=None)
        make_site(locality=bosa, status="SUSPENDED")
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        by_name = {row["name"]: row for row in response.data}
        self.assertEqual(set(by_name["Bosa"]), {"id", "name", "code", "counts", "total"})
        self.assertEqual(
            by_name["Bosa"]["counts"],
            {"PLANNED": 1, "IN_PROGRESS": 0, "SUSPENDED": 1, "FINISHED": 0},
        )
        self.assertEqual(by_name["Bosa"]["total"], 2)
        self.assertEqual(by_name["Usme"]["total"], 0)

    def test_citizen_and_anonymous_are_rejected(self):
        self.as_citizen()
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)
        self.as_anonymous()
        self.assertEqual(self.client.get(self.url).status_code, status.HTTP_403_FORBIDDEN)
