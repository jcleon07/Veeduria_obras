from decimal import Decimal

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .factories import (
    make_closure,
    make_contractor,
    make_entity,
    make_locality,
    make_milestone,
    make_progress,
    make_site,
)

# ---------------------------------------------------------------------------
# Expected response shapes (one definition per serializer)
# ---------------------------------------------------------------------------

SITE_LIST_FIELDS = {
    "id", "name", "type", "status", "locality",
    "physical_progress", "start_date", "estimated_end_date",
}
SITE_MAP_FIELDS = {
    "id", "name", "type", "status", "geometry_kind", "geometry", "physical_progress",
}
SITE_DETAIL_FIELDS = {
    "id", "name", "description", "type", "status",
    "geometry_kind", "geometry",
    "budget", "start_date", "contractual_end_date", "estimated_end_date",
    "physical_progress", "planned_progress", "performance_index",
    "data_source", "last_data_update",
    "locality", "contractor", "responsible_entity",
    "milestones", "images", "active_road_closures",
}
LOCALITY_FIELDS = {"id", "name", "code"}
CONTRACTOR_FIELDS = {"id", "name", "tax_id"}
ENTITY_FIELDS = {"id", "name", "acronym", "address", "petition_email", "petition_url"}
MILESTONE_FIELDS = {"id", "name", "planned_date", "actual_date", "is_completed"}
CLOSURE_FIELDS = {"id", "road_section_kind", "road_section", "description", "start_date", "end_date"}
PROGRESS_FIELDS = {"id", "recorded_at", "physical_progress", "estimated_end_date"}


def assert_number(test, value):
    """Decimals must be rendered as JSON numbers, not strings."""
    test.assertIsInstance(value, (int, float), f"expected a JSON number, got {value!r}")


# ---------------------------------------------------------------------------
# GET /api/v1/sites/
# ---------------------------------------------------------------------------

class SiteListViewTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kennedy = make_locality(name="Kennedy")
        cls.contractor = make_contractor()
        cls.entity = make_entity()
        cls.road = make_site(
            name="B road", type="ROAD", status="IN_PROGRESS", locality=cls.kennedy,
            contractor=cls.contractor, budget=Decimal("5000000.00"),
            physical_progress=Decimal("60"),
        )
        cls.school = make_site(
            name="A school", type="BUILDING", status="PLANNED", description="Public library",
            responsible_entity=cls.entity, budget=Decimal("9000000.00"),
            physical_progress=Decimal("10"),
        )
        # Inactive sites (BR-15): must never appear in the list.
        cls.finished = make_site(name="C finished", status="FINISHED", physical_progress=Decimal("100"))
        cls.not_started = make_site(name="D not started", status="PLANNED", start_date=None)
        cls.complete = make_site(name="E complete", status="IN_PROGRESS", physical_progress=Decimal("100"))
        cls.url = reverse("sites:site-list")

    def test_is_public_and_paginated(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)
        self.assertIn("results", response.data)

    def test_default_order_is_by_name(self):
        names = [s["name"] for s in self.client.get(self.url).data["results"]]
        self.assertEqual(names, ["A school", "B road"])

    def test_item_shape(self):
        item = self.client.get(self.url).data["results"][0]
        self.assertEqual(set(item), SITE_LIST_FIELDS)
        self.assertEqual(set(item["locality"]), LOCALITY_FIELDS)

    def test_decimals_are_json_numbers(self):
        item = self.client.get(self.url).json()["results"][0]
        assert_number(self, item["physical_progress"])

    def test_filter_by_status_type_and_locality(self):
        self.assertEqual(self.client.get(self.url, {"status": "PLANNED"}).data["count"], 1)
        self.assertEqual(self.client.get(self.url, {"type": "ROAD"}).data["count"], 1)
        response = self.client.get(self.url, {"locality": self.kennedy.id})
        self.assertEqual([s["id"] for s in response.data["results"]], [self.road.id])

    def test_filter_by_contractor_and_entity(self):
        r1 = self.client.get(self.url, {"contractor": self.contractor.id})
        r2 = self.client.get(self.url, {"responsible_entity": self.entity.id})
        self.assertEqual([s["id"] for s in r1.data["results"]], [self.road.id])
        self.assertEqual([s["id"] for s in r2.data["results"]], [self.school.id])

    def test_search_in_name_and_description(self):
        self.assertEqual(self.client.get(self.url, {"search": "road"}).data["count"], 1)
        self.assertEqual(self.client.get(self.url, {"search": "library"}).data["count"], 1)

    def test_ordering(self):
        response = self.client.get(self.url, {"ordering": "-name"})
        self.assertEqual(response.data["results"][0]["name"], "B road")

    def test_ordering_by_numeric_fields(self):
        by_budget = self.client.get(self.url, {"ordering": "-budget"}).data["results"]
        by_progress = self.client.get(self.url, {"ordering": "physical_progress"}).data["results"]
        self.assertEqual([s["id"] for s in by_budget], [self.school.id, self.road.id])
        self.assertEqual([s["id"] for s in by_progress], [self.school.id, self.road.id])

    def test_ordering_by_unknown_field_is_ignored(self):
        # OrderingFilter ignores fields not in ordering_fields and keeps the default order.
        response = self.client.get(self.url, {"ordering": "contractor__tax_id"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([s["name"] for s in response.data["results"]], ["A school", "B road"])

    def test_only_active_sites_are_listed(self):  # BR-15, BR-16
        ids = [s["id"] for s in self.client.get(self.url).data["results"]]
        self.assertCountEqual(ids, [self.road.id, self.school.id])

    def test_search_and_filters_never_return_inactive_sites(self):  # BR-16
        self.assertEqual(self.client.get(self.url, {"status": "FINISHED"}).data["count"], 0)
        self.assertEqual(self.client.get(self.url, {"search": "finished"}).data["count"], 0)

    def test_administrators_can_include_inactive_sites(self):
        admin = get_user_model().objects.create_superuser("admin_list", "admin_list@example.com", "x")
        self.client.force_authenticate(admin)
        response = self.client.get(self.url, {"include_inactive": "true", "status": "FINISHED"})
        self.assertEqual([s["name"] for s in response.data["results"]], ["C finished"])
        self.assertEqual(self.client.get(self.url, {"include_inactive": "true"}).data["count"], 5)

    def test_include_inactive_is_ignored_for_everyone_else(self):
        self.assertEqual(self.client.get(self.url, {"include_inactive": "true"}).data["count"], 2)

    def test_invalid_filter_value_returns_400(self):
        response = self.client.get(self.url, {"status": "NOT_A_STATUS"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_nonexistent_locality_returns_400(self):
        response = self.client.get(self.url, {"locality": 999999})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("locality", response.data)


# ---------------------------------------------------------------------------
# GET /api/v1/sites/map/
# ---------------------------------------------------------------------------

class SiteMapViewTests(APITestCase):
    def test_returns_all_sites_without_pagination(self):
        for _ in range(25):  # more than one page of the list endpoint
            make_site()
        response = self.client.get(reverse("sites:site-map"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)
        self.assertEqual(len(response.data), 25)
        self.assertEqual(set(response.data[0]), SITE_MAP_FIELDS)

    def test_applies_filters(self):
        make_site(status="PLANNED")
        suspended = make_site(status="SUSPENDED")
        response = self.client.get(reverse("sites:site-map"), {"status": "SUSPENDED"})
        self.assertEqual([s["id"] for s in response.data], [suspended.id])

    def test_only_active_sites_are_shown(self):  # BR-15
        active = make_site(status="IN_PROGRESS")
        make_site(status="FINISHED", physical_progress=Decimal("100"))
        make_site(status="PLANNED", start_date=None)
        make_site(status="IN_PROGRESS", physical_progress=Decimal("100"))
        response = self.client.get(reverse("sites:site-map"))
        self.assertEqual([s["id"] for s in response.data], [active.id])

    def test_search(self):
        target = make_site(name="Hospital norte")
        make_site(name="Colegio sur")
        response = self.client.get(reverse("sites:site-map"), {"search": "hospital"})
        self.assertEqual([s["id"] for s in response.data], [target.id])

    def test_decimals_are_json_numbers(self):
        make_site()
        body = self.client.get(reverse("sites:site-map")).json()
        assert_number(self, body[0]["physical_progress"])

    def test_invalid_filter_value_returns_400(self):
        response = self.client.get(reverse("sites:site-map"), {"type": "BRIDGE"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


# ---------------------------------------------------------------------------
# GET /api/v1/sites/<id>/
# ---------------------------------------------------------------------------

class SiteDetailViewTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()
        make_milestone(cls.site, planned=-10, actual=-9)
        make_milestone(cls.site, planned=20)
        cls.active = make_closure(cls.site, start=-3, end=None)
        cls.ends_today = make_closure(cls.site, start=-10, end=0)
        cls.starts_today = make_closure(cls.site, start=0, end=4)
        make_closure(cls.site, start=-40, end=-5)  # finished: must not appear
        make_closure(cls.site, start=5, end=10)    # future: must not appear

    def test_returns_full_site(self):
        response = self.client.get(reverse("sites:site-detail", args=[self.site.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data
        self.assertEqual(data["id"], self.site.id)
        self.assertEqual(len(data["milestones"]), 2)
        self.assertCountEqual(
            [c["id"] for c in data["active_road_closures"]],
            [self.active.id, self.ends_today.id, self.starts_today.id],
        )
        body = response.json()
        assert_number(self, body["physical_progress"])
        assert_number(self, body["budget"])

    def test_response_shape(self):
        data = self.client.get(reverse("sites:site-detail", args=[self.site.id])).data
        self.assertEqual(set(data), SITE_DETAIL_FIELDS)
        self.assertEqual(set(data["locality"]), LOCALITY_FIELDS)
        self.assertEqual(set(data["contractor"]), CONTRACTOR_FIELDS)
        self.assertEqual(set(data["responsible_entity"]), ENTITY_FIELDS)
        self.assertEqual(set(data["milestones"][0]), MILESTONE_FIELDS)
        self.assertEqual(set(data["active_road_closures"][0]), CLOSURE_FIELDS)

    def test_inactive_site_detail_is_still_available(self):
        # BR-15 limits the map and the search results, not direct access to a site.
        finished = make_site(status="FINISHED", physical_progress=Decimal("100"))
        response = self.client.get(reverse("sites:site-detail", args=[finished.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_missing_site_returns_404(self):
        response = self.client.get(reverse("sites:site-detail", args=[999999]))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# GET /api/v1/sites/<id>/progress/
# ---------------------------------------------------------------------------

class SiteProgressViewTests(APITestCase):
    def test_history_oldest_first(self):
        site = make_site()
        make_progress(site, 20, days_ago=30)
        make_progress(site, 40, days_ago=1)
        response = self.client.get(reverse("sites:site-progress", args=[site.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([r["physical_progress"] for r in response.json()], [20.0, 40.0])
        self.assertEqual(set(response.data[0]), PROGRESS_FIELDS)

    def test_registered_by_is_not_exposed_even_when_set(self):
        site = make_site()
        admin = get_user_model().objects.create_user(username="admin_test", password="x")
        make_progress(site, 30, registered_by=admin)

        body = self.client.get(reverse("sites:site-progress", args=[site.id])).json()
        self.assertNotIn("registered_by", body[0])
        self.assertNotIn("admin_test", str(body))  # nothing about the user leaks

    def test_missing_site_returns_404(self):
        response = self.client.get(reverse("sites:site-progress", args=[999999]))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# GET /api/v1/sites/road-closures/active/
# ---------------------------------------------------------------------------

class ActiveRoadClosureViewTests(APITestCase):
    def test_only_active_closures_with_site_info(self):
        locality = make_locality()
        site = make_site(locality=locality)
        active = make_closure(site, start=-1, end=None)
        make_closure(site, start=5, end=10)  # future
        make_closure(make_site(), start=-2, end=3)  # active, other locality

        url = reverse("sites:road-closure-active")
        self.assertEqual(len(self.client.get(url).data), 2)

        response = self.client.get(url, {"locality": locality.id})
        self.assertEqual([c["id"] for c in response.data], [active.id])
        self.assertEqual(response.data[0]["construction_site"], {"id": site.id, "name": site.name})
        self.assertEqual(set(response.data[0]), CLOSURE_FIELDS | {"construction_site"})

    def test_non_numeric_locality_returns_400(self):
        response = self.client.get(reverse("sites:road-closure-active"), {"locality": "abc"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_nonexistent_locality_returns_empty_list(self):
        # locality is a NumberFilter here: an unknown id filters to nothing instead of failing.
        make_closure(make_site(), start=-1)
        response = self.client.get(reverse("sites:road-closure-active"), {"locality": 999999})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])


# ---------------------------------------------------------------------------
# Catalogs
# ---------------------------------------------------------------------------

class CatalogViewTests(APITestCase):
    def test_localities_include_site_count(self):
        locality = make_locality(name="Suba")
        make_site(locality=locality)
        response = self.client.get(reverse("sites:locality-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        suba = next(l for l in response.data if l["name"] == "Suba")
        self.assertEqual(suba["site_count"], 1)
        self.assertEqual(set(suba), LOCALITY_FIELDS | {"site_count"})

    def test_contractors_and_entities(self):
        make_site()
        contractors = self.client.get(reverse("sites:contractor-list")).data
        entities = self.client.get(reverse("sites:entity-list")).data
        self.assertEqual(len(contractors), 1)
        self.assertEqual(len(entities), 1)
        self.assertEqual(set(contractors[0]), CONTRACTOR_FIELDS)
        self.assertEqual(set(entities[0]), ENTITY_FIELDS)
