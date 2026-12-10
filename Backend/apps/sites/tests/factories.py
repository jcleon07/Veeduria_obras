"""Test data factories for the sites module (Factory pattern).

Each function creates a valid object with sensible defaults; pass keyword
arguments to override only what a test cares about.
"""
from datetime import timedelta
from decimal import Decimal
from itertools import count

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

_seq = count(1)


def today():
    return timezone.localdate()


def days(offset):
    """Date relative to today (negative = past)."""
    return today() + timedelta(days=offset)


def point(lng=-74.08, lat=4.65):
    return {"type": "Point", "coordinates": [lng, lat]}


def make_locality(**overrides):
    n = next(_seq)
    data = {"name": f"Locality {n}", "code": f"T{n:03d}"}
    data.update(overrides)
    return Locality.objects.create(**data)


def make_contractor(**overrides):
    n = next(_seq)
    data = {"name": f"Contractor {n}", "tax_id": f"800{n:06d}-1"}
    data.update(overrides)
    return Contractor.objects.create(**data)


def make_entity(**overrides):
    n = next(_seq)
    data = {
        "name": f"Public entity {n}",
        "acronym": f"PE{n}",
        "address": "Test address",
        "petition_email": f"entity{n}@example.org",
    }
    data.update(overrides)
    return PublicEntity.objects.create(**data)


def make_site(**overrides):
    n = next(_seq)
    data = {
        "name": f"Site {n:03d}",
        "description": "Test construction site",
        "type": ConstructionSite.Type.BUILDING,
        "status": ConstructionSite.Status.IN_PROGRESS,
        "geometry_kind": "POINT",
        "geometry": point(),
        "budget": Decimal("1000000.00"),
        "start_date": days(-100),
        "contractual_end_date": days(100),
        "estimated_end_date": days(120),
        "physical_progress": Decimal("0"),
        "data_source": "Tests",
        "last_data_update": today(),
    }
    data.update(overrides)
    # Create the catalog rows only when the test did not pass its own.
    if "locality" not in data:
        data["locality"] = make_locality()
    if "contractor" not in data:
        data["contractor"] = make_contractor()
    if "responsible_entity" not in data:
        data["responsible_entity"] = make_entity()
    return ConstructionSite.objects.create(**data)


def make_progress(site, progress, *, days_ago=0, **overrides):
    data = {
        "construction_site": site,
        "physical_progress": Decimal(progress),
        "estimated_end_date": site.estimated_end_date,
    }
    data.update(overrides)
    record = ProgressRecord.objects.create(**data)
    # recorded_at uses auto_now_add, so a past date is set afterwards.
    ProgressRecord.objects.filter(pk=record.pk).update(
        recorded_at=timezone.now() - timedelta(days=days_ago)
    )
    record.refresh_from_db()
    return record


def make_milestone(site, *, planned=10, actual=None, **overrides):
    n = next(_seq)
    data = {
        "construction_site": site,
        "name": f"Milestone {n}",
        "planned_date": days(planned),
        "actual_date": None if actual is None else days(actual),
    }
    data.update(overrides)
    return Milestone.objects.create(**data)


def make_closure(site, *, start=-5, end=None, **overrides):
    data = {
        "construction_site": site,
        "road_section_kind": "POINT",
        "road_section": point(),
        "description": "Test closure",
        "start_date": days(start),
        "end_date": None if end is None else days(end),
    }
    data.update(overrides)
    return RoadClosure.objects.create(**data)
