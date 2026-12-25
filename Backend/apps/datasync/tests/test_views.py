from datetime import date
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.datasync.models import SourceTier, SyncRun, UpdateProposal
from apps.sites.models import ConstructionSite
from apps.sites.tests.factories import make_entity, make_locality, make_site

Proposal = UpdateProposal


class DatasyncApiTests(APITestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_superuser("admin@example.com", "admin@example.com", "x")
        self.client.force_authenticate(self.admin)
        self.site = make_site(physical_progress=Decimal("40"), estimated_end_date=date(2026, 12, 31))

    def make_proposal(self, **overrides):
        data = {
            "construction_site": self.site, "kind": Proposal.Kind.PROGRESS,
            "payload": {"physical_progress": "70", "estimated_end_date": "2027-03-01"},
            "previous": {"physical_progress": "40.00"}, "source_name": "IDU",
            "source_url": "https://www.idu.gov.co/x", "source_tier": SourceTier.OFFICIAL,
            "evidence": "Avance del 70 %",
        }
        data.update(overrides)
        return Proposal.objects.create(**data)

    def test_only_administrators(self):
        citizen = get_user_model().objects.create_user(username="c@example.com", email="c@example.com", password="x")
        self.client.force_authenticate(citizen)
        self.assertEqual(self.client.get(reverse("datasync:proposal-list")).status_code, status.HTTP_403_FORBIDDEN)
        self.client.force_authenticate(None)
        self.assertEqual(self.client.get(reverse("datasync:summary")).status_code, status.HTTP_403_FORBIDDEN)

    def test_list_with_filters(self):
        self.make_proposal()
        self.make_proposal(kind=Proposal.Kind.NEW_SITE, construction_site=None, payload={"reference": "1-2026"})
        self.make_proposal(status=Proposal.Status.REJECTED)
        response = self.client.get(reverse("datasync:proposal-list"), {"status": "PENDING", "kind": "PROGRESS"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 1)
        item = response.data["results"][0]
        self.assertEqual(item["construction_site"]["id"], self.site.pk)
        self.assertEqual(item["payload"]["physical_progress"], "70")
        self.assertEqual(self.client.get(reverse("datasync:proposal-list"), {"kind": "NOPE"}).status_code, 400)

    def test_approve_progress(self):
        proposal = self.make_proposal(payload={"physical_progress": "70", "estimated_end_date": None})
        url = reverse("datasync:proposal-approve", args=[proposal.pk])
        response = self.client.post(url, {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)       # no estimated end date
        self.assertIn("estimated_end_date", response.data)
        response = self.client.post(url, {"estimated_end_date": "2027-02-01", "note": "ok"}, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "APPLIED")
        self.assertEqual(response.data["reviewed_by_name"], "admin@example.com")
        self.site.refresh_from_db()
        self.assertEqual(self.site.physical_progress, Decimal("70"))

    def test_business_rule_errors_are_400(self):
        ConstructionSite.objects.filter(pk=self.site.pk).update(physical_progress=Decimal("90"))
        proposal = self.make_proposal()
        response = self.client.post(reverse("datasync:proposal-approve", args=[proposal.pk]), {}, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("physical_progress", response.data)

    def test_approve_new_site(self):
        proposal = self.make_proposal(
            kind=Proposal.Kind.NEW_SITE, construction_site=None, external_id="734-2026",
            payload={"reference": "734-2026", "object": "Reforzamiento", "value": "1000000000", "start_date": "2026-11-01",
                     "end_date": "2027-11-01", "contractor_name": "OBRAS SAS", "contractor_tax_id": "900123456"},
        )
        url = reverse("datasync:proposal-approve", args=[proposal.pk])
        locality, entity = make_locality(), make_entity()
        bad = self.client.post(url, {"latitude": "10.0"}, format="json")
        self.assertEqual(bad.status_code, status.HTTP_400_BAD_REQUEST)              # outside Bogotá
        response = self.client.post(url, {
            "name": "Reforzamiento de la sede", "type": "BUILDING", "locality": locality.pk,
            "responsible_entity": entity.pk, "latitude": "4.63", "longitude": "-74.07",
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        site = ConstructionSite.objects.get(pk=response.data["construction_site"]["id"])
        self.assertEqual(site.name, "Reforzamiento de la sede")
        self.assertEqual(site.status, ConstructionSite.Status.IN_PROGRESS)

    def test_reject_and_reviewed_changes_cannot_be_reviewed_again(self):
        proposal = self.make_proposal()
        response = self.client.post(reverse("datasync:proposal-reject", args=[proposal.pk]), {"note": "vieja"}, format="json")
        self.assertEqual(response.data["status"], "REJECTED")
        self.assertEqual(response.data["review_note"], "vieja")
        again = self.client.post(reverse("datasync:proposal-approve", args=[proposal.pk]), {}, format="json")
        self.assertEqual(again.status_code, status.HTTP_400_BAD_REQUEST)
        missing = self.client.post(reverse("datasync:proposal-reject", args=[999999]), {}, format="json")
        self.assertEqual(missing.status_code, status.HTTP_404_NOT_FOUND)

    def test_summary_and_runs(self):
        self.make_proposal()
        self.make_proposal(kind=Proposal.Kind.CONTRACT, payload={"budget": "1.00"})
        SyncRun.objects.create(status=SyncRun.Status.SUCCESS, summary={"proposals": 2})
        summary = self.client.get(reverse("datasync:summary")).data
        self.assertEqual(summary["pending"], {"CONTRACT": 1, "PROGRESS": 1, "NEW_SITE": 0})
        self.assertEqual(summary["pending_total"], 2)
        self.assertEqual(summary["last_run"]["summary"], {"proposals": 2})
        runs = self.client.get(reverse("datasync:run-list")).data
        self.assertEqual(runs["count"], 1)
