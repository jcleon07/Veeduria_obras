import json
import tempfile
from datetime import date, timedelta
from decimal import Decimal
from io import StringIO
from pathlib import Path
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from apps.datasync.management.commands.seed_source_links import contract_references
from apps.datasync.management.commands.sync_scheduler import run_is_due
from apps.datasync.models import SourceLink, SourceTier, SyncRun, UpdateProposal
from apps.sites.tests.factories import make_entity, make_locality, make_site


class SeedSourceLinksTests(TestCase):
    def test_contract_references(self):
        refs = contract_references(
            "calidad.idu.gov.co; SECOP II contrato IDU-1771-2023 (2026-12-13)",
            "Obra de valorización. Contrato IDU-1450-2023.",
            "Contrato 9409-2022 de la SDIS en SECOP II",
        )
        self.assertEqual(refs, {"IDU-1771-2023", "IDU-1450-2023", "9409-2022"})

    def test_creates_links_once(self):
        site = make_site(name="Calle 45", data_source="SECOP II contrato IDU-1771-2023 (2026-12-13)")
        geojson = {"type": "FeatureCollection", "features": [{"type": "Feature", "properties": {
            "name": "Calle 45",
            "sources": [
                "https://bogota.gov.co/mi-ciudad/movilidad/calle-45",
                "https://www.datos.gov.co/resource/jbjy-vk9h.json",
                "https://blog-cualquiera.com/calle-45",
            ],
        }}]}
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "sites.geojson"
            path.write_text(json.dumps(geojson), encoding="utf-8")
            call_command("seed_source_links", str(path), stdout=StringIO())
            call_command("seed_source_links", str(path), stdout=StringIO())
        links = SourceLink.objects.filter(construction_site=site)
        self.assertEqual(
            sorted(links.values_list("kind", "value")),
            [("PAGE", "https://bogota.gov.co/mi-ciudad/movilidad/calle-45"), ("SECOP_CONTRACT", "IDU-1771-2023")],
        )


class SchedulerTests(TestCase):
    def test_run_is_due_after_the_interval(self):
        self.assertTrue(run_is_due(timedelta(days=7)))
        run = SyncRun.objects.create(status=SyncRun.Status.SUCCESS)
        self.assertFalse(run_is_due(timedelta(days=7)))
        SyncRun.objects.filter(pk=run.pk).update(started_at=timezone.now() - timedelta(days=8))
        self.assertTrue(run_is_due(timedelta(days=7)))

    def test_failed_runs_do_not_count(self):
        SyncRun.objects.create(status=SyncRun.Status.FAILED)
        self.assertTrue(run_is_due(timedelta(days=7)))


class SyncSitesCommandTests(TestCase):
    @mock.patch("apps.datasync.services.secop.search_new_works", return_value=[])
    def test_prints_the_summary(self, search):
        out = StringIO()
        call_command("sync_sites", stdout=out)
        self.assertIn("Obras revisadas: 0", out.getvalue())


class ProposalAdminTests(TestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_superuser("admin@example.com", "admin@example.com", "x")
        self.client.force_login(self.admin)
        self.site = make_site(physical_progress=Decimal("40"), estimated_end_date=date(2026, 12, 31))

    def make_proposal(self, **overrides):
        data = {
            "construction_site": self.site, "kind": UpdateProposal.Kind.PROGRESS,
            "payload": {"physical_progress": "70", "estimated_end_date": "2027-03-01"},
            "previous": {"physical_progress": "40.00"}, "source_name": "IDU",
            "source_url": "https://www.idu.gov.co/x", "source_tier": SourceTier.OFFICIAL,
        }
        data.update(overrides)
        return UpdateProposal.objects.create(**data)

    def test_list_and_change_pages_open(self):
        proposal = self.make_proposal()
        self.assertEqual(self.client.get(reverse("admin:datasync_updateproposal_changelist")).status_code, 200)
        self.assertEqual(self.client.get(reverse("admin:datasync_updateproposal_change", args=[proposal.pk])).status_code, 200)
        self.assertEqual(self.client.get(reverse("admin:datasync_sourcelink_changelist")).status_code, 200)
        self.assertEqual(self.client.get(reverse("admin:datasync_syncrun_changelist")).status_code, 200)

    def test_approve_action(self):
        proposal = self.make_proposal()
        self.client.post(reverse("admin:datasync_updateproposal_changelist"), {
            "action": "approve_selected", "_selected_action": [proposal.pk],
        })
        proposal.refresh_from_db()
        self.site.refresh_from_db()
        self.assertEqual(proposal.status, UpdateProposal.Status.APPLIED)
        self.assertEqual(self.site.physical_progress, Decimal("70"))

    def test_new_site_from_the_change_form(self):
        proposal = self.make_proposal(
            construction_site=None, kind=UpdateProposal.Kind.NEW_SITE, external_id="734-2026",
            payload={"reference": "734-2026", "object": "Reforzamiento de la sede", "value": "1000000000",
                     "start_date": None, "end_date": None, "contractor_name": "", "contractor_tax_id": "",
                     "entity_name": "ALCALDIA LOCAL DE TEUSAQUILLO"},
        )
        locality, entity = make_locality(), make_entity()
        url = reverse("admin:datasync_updateproposal_change", args=[proposal.pk])
        response = self.client.post(url, {
            "decision": "approve", "review_note": "", "estimated_end_date": "",
            "name": "Reforzamiento de la sede", "type": "BUILDING", "locality": locality.pk,
            "responsible_entity": entity.pk, "latitude": "4.63", "longitude": "-74.07",
        })
        self.assertEqual(response.status_code, 302)
        proposal.refresh_from_db()
        self.assertEqual(proposal.status, UpdateProposal.Status.APPLIED)
        self.assertEqual(proposal.construction_site.status, "PLANNED")

    def test_new_site_without_location_is_a_form_error(self):
        proposal = self.make_proposal(construction_site=None, kind=UpdateProposal.Kind.NEW_SITE, payload={"reference": "1-2026"})
        url = reverse("admin:datasync_updateproposal_change", args=[proposal.pk])
        response = self.client.post(url, {"decision": "approve", "review_note": ""})
        self.assertEqual(response.status_code, 200)        # the form is shown again with errors
        proposal.refresh_from_db()
        self.assertEqual(proposal.status, UpdateProposal.Status.PENDING)
