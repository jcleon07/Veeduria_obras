"""Loads sample construction sites for local development and testing.

- Safe to run multiple times: existing sample sites are not duplicated.
- Every sample site is marked with SAMPLE_SOURCE in data_source, so --reset
  only deletes sample data, never real data.
- Dates are relative to today, so active road closures stay active.
"""
from datetime import timedelta
from decimal import Decimal

from django.core.management import call_command
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.sites.models import (
    ConstructionSite,
    Contractor,
    Locality,
    Milestone,
    ProgressRecord,
    PublicEntity,
    RoadClosure,
)

SAMPLE_SOURCE = "Sample data (load_sample_sites)"


def point(lng, lat):
    return {"type": "Point", "coordinates": [lng, lat]}


def line(*coords):
    return {"type": "LineString", "coordinates": [list(c) for c in coords]}


class Command(BaseCommand):
    help = "Loads sample contractors, entities and construction sites (development only)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--reset",
            action="store_true",
            help="Delete existing sample sites before loading them again.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        if not Locality.objects.exists():
            call_command("load_localities")

        if options["reset"]:
            deleted, _ = ConstructionSite.objects.filter(data_source=SAMPLE_SOURCE).delete()
            self.stdout.write(f"Deleted {deleted} sample rows.")

        today = timezone.localdate()
        loc = {l.name: l for l in Locality.objects.all()}

        # --- Catalogs (fictional) -------------------------------------------
        contractor_a, _ = Contractor.objects.get_or_create(
            tax_id="900000001-1", defaults={"name": "Constructora Ejemplo Andes S.A.S."}
        )
        contractor_b, _ = Contractor.objects.get_or_create(
            tax_id="900000002-2", defaults={"name": "Consorcio Vial Ejemplo"}
        )
        entity_roads, _ = PublicEntity.objects.get_or_create(
            acronym="EJ-DU",
            defaults={
                "name": "Entidad de Ejemplo de Desarrollo Urbano",
                "address": "Dirección de ejemplo, Bogotá",
                "petition_email": "peticiones-du@example.org",
                "petition_url": "https://example.org/peticiones",
            },
        )
        entity_buildings, _ = PublicEntity.objects.get_or_create(
            acronym="EJ-EQ",
            defaults={
                "name": "Entidad de Ejemplo de Equipamientos",
                "address": "Dirección de ejemplo, Bogotá",
                "petition_email": "peticiones-eq@example.org",
            },
        )

        # --- Sites ----------------------------------------------------------
        # progress: list of (days_ago, percentage); the last one is the current value.
        samples = [
            {
                "name": "Rehabilitación malla vial – Sector Kennedy (ejemplo)",
                "description": "Rehabilitación de calzada y andenes en un corredor del sector.",
                "type": "ROAD", "status": "IN_PROGRESS",
                "geometry_kind": "LINE",
                "geometry": line((-74.1560, 4.6290), (-74.1480, 4.6320), (-74.1400, 4.6350)),
                "budget": Decimal("12500000000.00"),
                "start": -200, "contract_end": 160, "estimated_end": 220,
                "locality": "Kennedy", "contractor": contractor_b, "entity": entity_roads,
                "progress": [(150, 15), (90, 30), (20, 45)],
                "milestones": [("Demolición de carpeta asfáltica", -150, -145),
                               ("Redes de acueducto", -60, -50),
                               ("Pavimentación", 90, None)],
                "closures": [("LINE", line((-74.1530, 4.6300), (-74.1480, 4.6320)),
                              "Cierre total de un carril en sentido oriente-occidente.", -30, 60),
                             ("POINT", point(-74.1450, 4.6335),
                              "Desvío peatonal por obras en andén.", -10, None)],
            },
            {
                "name": "Colegio distrital – Sector Suba (ejemplo)",
                "description": "Construcción de una nueva sede educativa.",
                "type": "BUILDING", "status": "PLANNED",
                "geometry_kind": "POINT", "geometry": point(-74.0830, 4.7420),
                "budget": Decimal("38000000000.00"),
                "start": None, "contract_end": 540, "estimated_end": 540,
                "locality": "Suba", "contractor": contractor_a, "entity": entity_buildings,
                "progress": [],
                "milestones": [("Inicio de obra", 60, None)],
                "closures": [],
            },
            {
                "name": "Ampliación avenida – Sector Bosa (ejemplo)",
                "description": "Ampliación de calzada a doble carril por sentido.",
                "type": "ROAD", "status": "SUSPENDED",
                "geometry_kind": "LINE",
                "geometry": line((-74.1950, 4.6080), (-74.1880, 4.6120)),
                "budget": Decimal("21000000000.00"),
                "start": -400, "contract_end": -30, "estimated_end": 300,
                "locality": "Bosa", "contractor": contractor_b, "entity": entity_roads,
                "progress": [(300, 10), (180, 20)],
                "milestones": [("Estudios y diseños", -380, -370),
                               ("Adquisición predial", -200, None)],
                "closures": [("LINE", line((-74.1950, 4.6080), (-74.1910, 4.6100)),
                              "Cierre parcial durante la suspensión.", -180, None)],
            },
            {
                "name": "Centro de salud – Sector Usaquén (ejemplo)",
                "description": "Construcción de un centro de atención primaria.",
                "type": "BUILDING", "status": "FINISHED",
                "geometry_kind": "POINT", "geometry": point(-74.0310, 4.6950),
                "budget": Decimal("15800000000.00"),
                "start": -720, "contract_end": -60, "estimated_end": -45,
                "locality": "Usaquén", "contractor": contractor_a, "entity": entity_buildings,
                "progress": [(600, 25), (400, 60), (200, 90), (45, 100)],
                "milestones": [("Cimentación", -650, -640),
                               ("Estructura", -400, -410),
                               ("Entrega", -60, -45)],
                "closures": [("POINT", point(-74.0312, 4.6952),
                              "Cierre de bahía de acceso (finalizado).", -700, -300)],
            },
            {
                "name": "Biblioteca pública – Sector Chapinero (ejemplo)",
                "description": "Adecuación y ampliación de una biblioteca existente.",
                "type": "BUILDING", "status": "IN_PROGRESS",
                "geometry_kind": "POINT", "geometry": point(-74.0630, 4.6480),
                "budget": Decimal("6400000000.00"),
                "start": -300, "contract_end": 30, "estimated_end": 75,
                "locality": "Chapinero", "contractor": contractor_a, "entity": entity_buildings,
                "progress": [(250, 20), (120, 50), (15, 70)],
                "milestones": [("Reforzamiento estructural", -200, -190),
                               ("Acabados", 20, None)],
                "closures": [],
            },
        ]

        created_count = 0
        for s in samples:
            def day(offset):
                return None if offset is None else today + timedelta(days=offset)

            site, created = ConstructionSite.objects.get_or_create(
                name=s["name"],
                defaults={
                    "description": s["description"],
                    "type": s["type"],
                    "status": s["status"],
                    "geometry_kind": s["geometry_kind"],
                    "geometry": s["geometry"],
                    "budget": s["budget"],
                    "start_date": day(s["start"]),
                    "contractual_end_date": day(s["contract_end"]),
                    "estimated_end_date": day(s["estimated_end"]),
                    "physical_progress": Decimal(s["progress"][-1][1]) if s["progress"] else Decimal("0"),
                    "data_source": SAMPLE_SOURCE,
                    "last_data_update": today,
                    "locality": loc[s["locality"]],
                    "contractor": s["contractor"],
                    "responsible_entity": s["entity"],
                },
            )
            if not created:
                continue
            created_count += 1

            for days_ago, pct in s["progress"]:
                record = ProgressRecord.objects.create(
                    construction_site=site,
                    physical_progress=Decimal(pct),
                    estimated_end_date=site.estimated_end_date,
                )
                # recorded_at uses auto_now_add, so the past date is set afterwards.
                ProgressRecord.objects.filter(pk=record.pk).update(
                    recorded_at=timezone.now() - timedelta(days=days_ago)
                )

            for name, planned, actual in s["milestones"]:
                Milestone.objects.create(
                    construction_site=site, name=name,
                    planned_date=day(planned), actual_date=day(actual),
                )

            for kind, section, description, start, end in s["closures"]:
                RoadClosure.objects.create(
                    construction_site=site, road_section_kind=kind, road_section=section,
                    description=description, start_date=day(start), end_date=day(end),
                )

        self.stdout.write(self.style.SUCCESS(
            f"Sample data ready: {created_count} sites created, "
            f"{len(samples) - created_count} already existed."
        ))