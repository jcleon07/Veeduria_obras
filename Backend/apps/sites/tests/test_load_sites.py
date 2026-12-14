"""The load_sites command and its GeoJSON adapter."""
import json
import tempfile
from datetime import date
from decimal import Decimal
from io import StringIO
from pathlib import Path

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase

from apps.sites.models import ConstructionSite, Contractor, ProgressRecord, PublicEntity

from .factories import make_entity, make_locality, today


def feature(geometry=None, **overrides):
    properties = {
        "name": "Avenida de prueba",
        "description": "Ampliación de la calzada",
        "type": "ROAD",
        "status": "IN_PROGRESS",
        "budget": 2500000000,
        "start_date": "2026-01-15",
        "contractual_end_date": "2027-06-30",
        "estimated_end_date": "2027-09-30",
        "physical_progress": 40,
        "locality": "Kennedy",
        "contractor_name": "Consorcio Prueba",
        "contractor_tax_id": "900123456-1",
        "entity_acronym": "EJ",
        "entity_name": "Entidad de prueba",
        "entity_address": "Calle 1 # 2-3",
        "entity_petition_email": "peticiones@example.org",
        "data_source": "Visor de proyectos IDU, consultado el 2026-12-01",
    }
    properties.update(overrides)
    return {
        "type": "Feature",
        "geometry": geometry or {"type": "LineString", "coordinates": [[-74.15, 4.62], [-74.14, 4.63]]},
        "properties": properties,
    }


class LoadSitesTests(TestCase):
    def setUp(self):
        make_locality(name="Kennedy", code="08")
        make_locality(name="Usaquén", code="01")
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def write(self, *features, raw=None):
        path = Path(self.tmp.name) / "sites.geojson"
        content = raw if raw is not None else {"type": "FeatureCollection", "features": list(features)}
        path.write_text(json.dumps(content), encoding="utf-8")
        return str(path)

    def run_command(self, path, *args):
        out, err = StringIO(), StringIO()
        call_command("load_sites", path, *args, stdout=out, stderr=err)
        return out.getvalue(), err.getvalue()

    # --- creation ---------------------------------------------------------

    def test_creates_site_with_catalogs_and_progress_history(self):
        out, _ = self.run_command(self.write(feature()))
        self.assertIn("1 created", out)
        site = ConstructionSite.objects.get(name="Avenida de prueba")
        self.assertEqual(site.geometry_kind, "LINE")
        self.assertEqual(site.locality.name, "Kennedy")
        self.assertEqual(site.contractor.tax_id, "900123456-1")
        self.assertEqual(site.responsible_entity.acronym, "EJ")
        self.assertEqual(site.data_source, "Visor de proyectos IDU, consultado el 2026-12-01")
        self.assertEqual(site.physical_progress, Decimal("40"))
        self.assertEqual(ProgressRecord.objects.filter(construction_site=site).count(), 1)  # BR-22

    def test_locality_matches_code_or_name_without_accents(self):
        self.run_command(self.write(
            feature(name="Obra 1", locality="08"),
            feature(name="Obra 2", locality="usaquen"),
        ))
        self.assertEqual(ConstructionSite.objects.get(name="Obra 1").locality.name, "Kennedy")
        self.assertEqual(ConstructionSite.objects.get(name="Obra 2").locality.name, "Usaquén")

    def test_planned_site_without_progress_has_no_history(self):
        self.run_command(self.write(feature(
            geometry={"type": "Point", "coordinates": [-74.06, 4.65]},
            type="BUILDING", status="PLANNED", start_date="", physical_progress=0,
        )))
        site = ConstructionSite.objects.get()
        self.assertEqual(site.geometry_kind, "POINT")
        self.assertFalse(site.progress_records.exists())

    def test_last_data_update_comes_from_the_file_or_defaults_to_today(self):
        self.run_command(self.write(
            feature(name="Con fecha", last_data_update="2026-11-30"),
            feature(name="Sin fecha"),
        ))
        self.assertEqual(ConstructionSite.objects.get(name="Con fecha").last_data_update, date(2026, 11, 30))
        self.assertEqual(ConstructionSite.objects.get(name="Sin fecha").last_data_update, today())

    def test_existing_entity_needs_only_its_acronym(self):
        make_entity(acronym="IDU")
        self.run_command(self.write(feature(
            entity_acronym="IDU", entity_name="", entity_address="", entity_petition_email="",
        )))
        self.assertEqual(ConstructionSite.objects.get().responsible_entity.acronym, "IDU")
        self.assertEqual(PublicEntity.objects.filter(acronym="IDU").count(), 1)

    def test_site_with_only_the_required_data(self):
        self.run_command(self.write(feature(
            budget="", start_date="2026-01-15", contractual_end_date="NO ENCONTRADO",
            estimated_end_date="", physical_progress="NO ENCONTRADO",
            contractor_name="", contractor_tax_id="",
        )))
        site = ConstructionSite.objects.get()
        self.assertIsNone(site.budget)
        self.assertIsNone(site.contractual_end_date)
        self.assertIsNone(site.estimated_end_date)
        self.assertIsNone(site.physical_progress)
        self.assertIsNone(site.contractor)
        self.assertFalse(site.progress_records.exists())
        self.assertIsNone(site.planned_progress())
        self.assertIsNone(site.performance_index())

    def test_progress_without_estimated_end_date_has_no_history(self):
        self.run_command(self.write(feature(estimated_end_date="", physical_progress=40)))
        site = ConstructionSite.objects.get()
        self.assertEqual(site.physical_progress, Decimal("40"))
        self.assertFalse(site.progress_records.exists())

    def test_update_fills_an_unknown_progress(self):
        self.run_command(self.write(feature(physical_progress="NO ENCONTRADO")))
        self.run_command(self.write(feature(physical_progress=55)), "--update")
        site = ConstructionSite.objects.get()
        self.assertEqual(site.physical_progress, Decimal("55"))
        self.assertEqual(site.progress_records.count(), 1)

    def test_update_with_unknown_progress_keeps_the_current_one(self):
        self.run_command(self.write(feature()))
        self.run_command(self.write(feature(physical_progress="")), "--update")
        self.assertEqual(ConstructionSite.objects.get().physical_progress, Decimal("40"))

    def test_new_entity_needs_only_its_name(self):
        self.run_command(self.write(feature(
            entity_acronym="SED", entity_name="Secretaría de Educación",
            entity_address="", entity_petition_email="NO ENCONTRADO",
        )))
        entity = PublicEntity.objects.get(acronym="SED")
        self.assertEqual(entity.address, "")
        self.assertEqual(entity.petition_email, "")

    def test_contractor_tax_id_is_optional(self):
        self.run_command(self.write(feature(contractor_tax_id="")))
        contractor = ConstructionSite.objects.get().contractor
        self.assertEqual(contractor.name, "Consorcio Prueba")
        self.assertIsNone(contractor.tax_id)

    def test_contractor_without_tax_id_is_reused_by_name(self):
        self.run_command(self.write(
            feature(name="Obra 1", contractor_tax_id=""),
            feature(name="Obra 2", contractor_name="CONSORCIO PRUEBA", contractor_tax_id=""),
        ))
        self.assertEqual(Contractor.objects.count(), 1)

    # --- reloading --------------------------------------------------------

    def test_running_twice_does_not_duplicate(self):
        path = self.write(feature())
        self.run_command(path)
        out, _ = self.run_command(path)
        self.assertIn("1 skipped", out)
        self.assertEqual(ConstructionSite.objects.count(), 1)
        self.assertEqual(Contractor.objects.count(), 1)

    def test_update_refreshes_data_and_adds_progress(self):
        self.run_command(self.write(feature()))
        out, _ = self.run_command(self.write(feature(budget=3000000000, physical_progress=55)), "--update")
        self.assertIn("1 updated", out)
        site = ConstructionSite.objects.get()
        self.assertEqual(site.budget, Decimal("3000000000"))
        self.assertEqual(site.physical_progress, Decimal("55"))
        self.assertEqual(site.progress_records.count(), 2)

    def test_update_completes_a_missing_tax_id(self):
        self.run_command(self.write(feature(contractor_tax_id="")))
        self.run_command(self.write(feature()), "--update")
        self.assertEqual(Contractor.objects.get().tax_id, "900123456-1")

    def test_update_cannot_lower_the_progress(self):
        self.run_command(self.write(feature()))
        with self.assertRaises(CommandError):
            self.run_command(self.write(feature(physical_progress=10)), "--update")
        self.assertEqual(ConstructionSite.objects.get().physical_progress, Decimal("40"))

    def test_dry_run_saves_nothing(self):
        out, _ = self.run_command(self.write(feature()), "--dry-run")
        self.assertIn("[dry run]", out)
        self.assertIn("1 created", out)
        self.assertFalse(ConstructionSite.objects.exists())
        self.assertFalse(Contractor.objects.exists())

    # --- validation -------------------------------------------------------

    def test_invalid_features_are_reported_and_the_rest_loaded(self):
        path = self.write(feature(name="Buena"), feature(name="Mala", locality="Atlantis"))
        out, err = StringIO(), StringIO()
        with self.assertRaises(CommandError):
            call_command("load_sites", path, stdout=out, stderr=err)
        self.assertTrue(ConstructionSite.objects.filter(name="Buena").exists())
        self.assertFalse(ConstructionSite.objects.filter(name="Mala").exists())
        self.assertIn("Mala", err.getvalue())
        self.assertIn("locality", err.getvalue())

    def assert_feature_fails(self, bad_feature, field):
        err = StringIO()
        with self.assertRaises(CommandError):
            call_command("load_sites", self.write(bad_feature), stdout=StringIO(), stderr=err)
        self.assertIn(field, err.getvalue())
        self.assertFalse(ConstructionSite.objects.exists())

    def test_missing_required_property(self):
        self.assert_feature_fails(feature(data_source=""), "data_source")

    def test_unsupported_geometry(self):
        polygon = {"type": "Polygon", "coordinates": [[[-74.1, 4.6], [-74.0, 4.6], [-74.0, 4.7], [-74.1, 4.6]]]}
        self.assert_feature_fails(feature(geometry=polygon), "geometry")

    def test_100_percent_requires_finished(self):
        self.assert_feature_fails(feature(physical_progress=100), "status")

    def test_business_rules_of_the_services_apply(self):  # BR-15: in progress needs a start date
        self.assert_feature_fails(feature(start_date=""), "start_date")

    def test_new_entity_needs_its_details(self):
        self.assert_feature_fails(feature(entity_acronym="NUEVA", entity_name=""), "entity_name")

    def test_bad_date_format(self):
        self.assert_feature_fails(feature(contractual_end_date="30/06/2027"), "contractual_end_date")

    def test_file_must_exist_and_be_a_feature_collection(self):
        with self.assertRaises(CommandError):
            self.run_command(str(Path(self.tmp.name) / "missing.geojson"))
        with self.assertRaises(CommandError):
            self.run_command(self.write(raw={"type": "Feature"}))
