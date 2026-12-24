from datetime import date
from decimal import Decimal
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.datasync import services
from apps.datasync.models import SourceLink, SourceTier, SyncRun, UpdateProposal
from apps.datasync.sources import http, secop
from apps.sites.models import ConstructionSite, ProgressRecord
from apps.sites.tests.factories import make_contractor, make_entity, make_locality, make_site

from .test_sources import SECOP_ROW

Proposal = UpdateProposal


def contract(**overrides):
    row = {**SECOP_ROW}
    row.update(overrides)
    return secop.parse_contract(row)


def page(text, published="2026-11-30"):
    return f'<html><meta property="article:published_time" content="{published}T08:00:00"><p>{text}</p></html>'


def make_admin():
    return get_user_model().objects.create_user(username="admin_sync", password="x")


class MergeDataSourceTests(TestCase):
    def test_adds_and_replaces_the_same_source(self):
        text = services.merge_data_source("IDU; SECOP II contrato X (2026-01-01)", "SECOP II contrato X (2026-12-01)")
        self.assertEqual(text, "IDU; SECOP II contrato X (2026-12-01)")

    def test_never_longer_than_200(self):
        text = services.merge_data_source("; ".join(f"fuente {i}" for i in range(40)), "nueva (2026-12-01)")
        self.assertLessEqual(len(text), 200)
        self.assertTrue(text.endswith("nueva (2026-12-01)"))


@mock.patch("apps.datasync.services.secop.search_new_works", return_value=[])
@mock.patch("apps.datasync.services.http.fetch_text")
@mock.patch("apps.datasync.services.secop.get_contract")
class SyncTests(TestCase):
    def setUp(self):
        self.site = make_site(
            budget=None, contractor=None, start_date=date(2024, 2, 6), contractual_end_date=date(2025, 6, 1),
            estimated_end_date=date(2026, 12, 31), physical_progress=Decimal("40"),
        )
        self.secop_link = SourceLink.objects.create(
            construction_site=self.site, kind=SourceLink.Kind.SECOP_CONTRACT, value="IDU-1771-2023",
        )

    def add_page(self, url, match_text=""):
        return SourceLink.objects.create(construction_site=self.site, kind=SourceLink.Kind.PAGE, value=url, match_text=match_text)

    def test_secop_fills_missing_values_and_extends_the_end_date(self, get_contract, fetch_text, search):
        get_contract.return_value = contract()
        result = services.run_sync()
        self.site.refresh_from_db()
        self.assertEqual(self.site.budget, Decimal("15720241187"))
        self.assertEqual(self.site.contractual_end_date, date(2025, 12, 25))
        self.assertEqual(self.site.contractor.name, "BELZCON SAS")
        self.assertIn("SECOP II contrato IDU-1771-2023", self.site.data_source)
        self.assertEqual(result["auto_applied"], 1)
        record = Proposal.objects.get(kind=Proposal.Kind.CONTRACT)
        self.assertEqual(record.status, Proposal.Status.AUTO_APPLIED)
        self.assertIsNone(record.previous["budget"])

    def test_secop_values_that_go_back_wait_for_review(self, get_contract, fetch_text, search):
        ConstructionSite.objects.filter(pk=self.site.pk).update(
            budget=Decimal("20000000000"), contractual_end_date=date(2026, 6, 1), contractor=make_contractor(name="OTRO SAS"),
        )
        get_contract.return_value = contract()
        services.run_sync()
        self.site.refresh_from_db()
        self.assertEqual(self.site.budget, Decimal("20000000000"))        # not lowered
        pending = Proposal.objects.get(kind=Proposal.Kind.CONTRACT, status=Proposal.Status.PENDING)
        self.assertEqual(set(pending.payload), {"budget", "contractual_end_date", "contractor"})

    def test_the_same_pending_difference_is_not_repeated(self, get_contract, fetch_text, search):
        ConstructionSite.objects.filter(pk=self.site.pk).update(budget=Decimal("20000000000"))
        get_contract.return_value = contract(fecha_de_inicio_del_contrato=None)
        services.run_sync()
        services.run_sync()
        self.assertEqual(Proposal.objects.filter(kind=Proposal.Kind.CONTRACT, status=Proposal.Status.PENDING).count(), 1)

    def test_progress_from_a_page_waits_for_review(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        self.add_page("https://www.idu.gov.co/page/obra")
        fetch_text.return_value = page("La obra registra un avance del 71,69 %.")
        services.run_sync()
        proposal = Proposal.objects.get(kind=Proposal.Kind.PROGRESS)
        self.assertEqual(proposal.status, Proposal.Status.PENDING)
        self.assertEqual(proposal.payload, {"physical_progress": "71.69", "estimated_end_date": "2026-12-31"})
        self.assertEqual(proposal.source_tier, SourceTier.OFFICIAL)
        self.assertEqual(proposal.source_date, date(2026, 11, 30))
        self.site.refresh_from_db()
        self.assertEqual(self.site.physical_progress, Decimal("40"))      # nothing applied yet

    def test_official_source_wins_over_the_press(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        self.add_page("https://www.eltiempo.com/bogota/obra")
        self.add_page("https://bogota.gov.co/mi-ciudad/obra")
        fetch_text.side_effect = lambda url: (
            page("La obra va en 80 % de avance.", "2026-12-10") if "eltiempo" in url else page("Avance del 75 %.", "2026-11-01")
        )
        services.run_sync()
        proposal = Proposal.objects.get(kind=Proposal.Kind.PROGRESS)
        self.assertEqual(proposal.payload["physical_progress"], "75")
        self.assertEqual(proposal.source_name, "Alcaldía de Bogotá")

    def test_lower_progress_and_unaccepted_sites_are_ignored(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        self.add_page("https://www.idu.gov.co/page/obra")
        self.add_page("https://blog-cualquiera.com/obra")
        fetch_text.return_value = page("Avance del 35 %.")
        services.run_sync()
        self.assertFalse(Proposal.objects.filter(kind=Proposal.Kind.PROGRESS).exists())
        fetch_text.assert_called_once()          # the unaccepted site is not even read

    def test_a_new_figure_replaces_the_pending_one(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        self.add_page("https://www.idu.gov.co/page/obra")
        fetch_text.return_value = page("Avance del 50 %.")
        services.run_sync()
        fetch_text.return_value = page("Avance del 60 %.")
        services.run_sync()
        statuses = {p.payload["physical_progress"]: p.status for p in Proposal.objects.filter(kind=Proposal.Kind.PROGRESS)}
        self.assertEqual(statuses, {"50": Proposal.Status.SUPERSEDED, "60": Proposal.Status.PENDING})

    def test_finished_sites_get_no_progress_proposals(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        ConstructionSite.objects.filter(pk=self.site.pk).update(status=ConstructionSite.Status.FINISHED, physical_progress=Decimal("100"))
        self.add_page("https://www.idu.gov.co/page/obra")
        fetch_text.return_value = page("Avance del 100 %.")
        services.run_sync()
        self.assertFalse(Proposal.objects.filter(kind=Proposal.Kind.PROGRESS).exists())

    def test_a_failing_source_is_logged_and_the_run_goes_on(self, get_contract, fetch_text, search):
        get_contract.side_effect = http.FetchError("HTTP 503 en datos.gov.co")
        link = self.add_page("https://www.idu.gov.co/page/obra")
        fetch_text.return_value = page("Avance del 55 %.")
        result = services.run_sync()
        self.assertEqual(result["errors"], 1)
        self.assertTrue(Proposal.objects.filter(kind=Proposal.Kind.PROGRESS).exists())
        self.secop_link.refresh_from_db()
        link.refresh_from_db()
        self.assertIn("503", self.secop_link.last_error)
        self.assertEqual(link.last_error, "")
        self.assertEqual(SyncRun.objects.get().status, SyncRun.Status.SUCCESS)

    def test_dry_run_saves_nothing(self, get_contract, fetch_text, search):
        get_contract.return_value = contract()
        services.run_sync(dry_run=True)
        self.site.refresh_from_db()
        self.assertIsNone(self.site.budget)
        self.assertFalse(Proposal.objects.exists())
        self.assertFalse(SyncRun.objects.exists())

    def test_discovery_proposes_unknown_contracts_once(self, get_contract, fetch_text, search):
        get_contract.return_value = None
        search.return_value = [contract(referencia_del_contrato="734-2026"), contract(referencia_del_contrato="IDU-1771-2023")]
        services.run_sync()
        services.run_sync()
        new = Proposal.objects.filter(kind=Proposal.Kind.NEW_SITE)
        self.assertEqual(list(new.values_list("external_id", flat=True)), ["734-2026"])   # the known contract is skipped


class ReviewTests(TestCase):
    def setUp(self):
        self.admin = make_admin()
        self.site = make_site(physical_progress=Decimal("40"), estimated_end_date=date(2026, 12, 31))

    def progress_proposal(self, value="70", estimated="2027-03-01"):
        return Proposal.objects.create(
            construction_site=self.site, kind=Proposal.Kind.PROGRESS,
            payload={"physical_progress": value, "estimated_end_date": estimated},
            previous={"physical_progress": "40.00"}, source_name="IDU", source_url="https://www.idu.gov.co/x",
            source_tier=SourceTier.OFFICIAL, source_date=date(2026, 11, 30),
        )

    def test_approving_progress_registers_it(self):
        proposal = services.apply_proposal(self.progress_proposal(), admin=self.admin)
        self.site.refresh_from_db()
        self.assertEqual(self.site.physical_progress, Decimal("70"))
        self.assertEqual(self.site.estimated_end_date, date(2027, 3, 1))
        self.assertIn("IDU (2026-11-30)", self.site.data_source)
        self.assertEqual(ProgressRecord.objects.get().registered_by, self.admin)
        self.assertEqual(proposal.status, Proposal.Status.APPLIED)
        self.assertEqual(proposal.reviewed_by, self.admin)

    def test_progress_needs_an_estimated_end_date(self):
        proposal = self.progress_proposal(estimated=None)
        with self.assertRaises(ValidationError):
            services.apply_proposal(proposal, admin=self.admin)
        services.apply_proposal(proposal, admin=self.admin, overrides={"estimated_end_date": date(2027, 1, 15)})
        self.site.refresh_from_db()
        self.assertEqual(self.site.estimated_end_date, date(2027, 1, 15))

    def test_business_rules_still_apply(self):
        ConstructionSite.objects.filter(pk=self.site.pk).update(physical_progress=Decimal("80"))
        proposal = self.progress_proposal(value="70")
        with self.assertRaises(ValidationError):            # progress cannot go down (BR-22)
            services.apply_proposal(proposal, admin=self.admin)
        proposal.refresh_from_db()
        self.assertEqual(proposal.status, Proposal.Status.PENDING)

    def test_reaching_100_finishes_the_site(self):
        services.apply_proposal(self.progress_proposal(value="100"), admin=self.admin)
        self.site.refresh_from_db()
        self.assertEqual(self.site.status, ConstructionSite.Status.FINISHED)

    def test_reject(self):
        proposal = services.reject_proposal(self.progress_proposal(), admin=self.admin, note="Cifra vieja")
        self.assertEqual(proposal.status, Proposal.Status.REJECTED)
        self.assertEqual(proposal.review_note, "Cifra vieja")
        with self.assertRaises(ValidationError):            # already reviewed
            services.apply_proposal(proposal, admin=self.admin)

    def test_approving_a_contract_difference(self):
        proposal = Proposal.objects.create(
            construction_site=self.site, kind=Proposal.Kind.CONTRACT, external_id="IDU-1-2026",
            payload={"budget": "5000.00", "contractor": {"name": "NUEVO SAS", "tax_id": "900111222"}},
            source_name=secop.SOURCE_NAME, source_url="https://www.datos.gov.co/x", source_tier=SourceTier.OFFICIAL,
        )
        services.apply_proposal(proposal, admin=self.admin)
        self.site.refresh_from_db()
        self.assertEqual(self.site.budget, Decimal("5000.00"))
        self.assertEqual(self.site.contractor.tax_id, "900111222")

    def test_new_site_needs_its_location(self):
        proposal = Proposal.objects.create(
            kind=Proposal.Kind.NEW_SITE, external_id="734-2026",
            payload=contract(referencia_del_contrato="734-2026").to_json(),
            source_name=secop.SOURCE_NAME, source_url="https://www.datos.gov.co/x", source_tier=SourceTier.OFFICIAL,
        )
        with self.assertRaises(ValidationError):
            services.apply_proposal(proposal, admin=self.admin)
        locality, entity = make_locality(), make_entity()
        services.apply_proposal(proposal, admin=self.admin, overrides={
            "name": "Avenida Francisco Miranda", "type": ConstructionSite.Type.ROAD, "locality": locality,
            "responsible_entity": entity, "latitude": Decimal("4.63"), "longitude": Decimal("-74.06"),
        })
        proposal.refresh_from_db()
        site = proposal.construction_site
        self.assertEqual(site.name, "Avenida Francisco Miranda")
        self.assertEqual(site.status, ConstructionSite.Status.IN_PROGRESS)     # SECOP has a start date
        self.assertEqual(site.geometry, {"type": "Point", "coordinates": [-74.06, 4.63]})
        self.assertEqual(site.budget, Decimal("15720241187"))
        self.assertTrue(SourceLink.objects.filter(construction_site=site, value="734-2026").exists())
