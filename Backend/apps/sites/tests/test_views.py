from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from .factories import (
    make_closure,
    make_locality,
    make_milestone,
    make_progress,
    make_site,
)


class SiteListViewTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kennedy = make_locality(name="Kennedy")
        cls.road = make_site(name="B road", type="ROAD", status="IN_PROGRESS", locality=cls.kennedy)
        cls.school = make_site(name="A school", type="BUILDING", status="PLANNED",
                               description="Public library")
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
        self.assertEqual(
            set(item),
            {"id", "name", "type", "status", "locality", "physical_progress",
             "start_date", "estimated_end_date"},
        )
        self.assertEqual(set(item["locality"]), {"id", "name", "code"})

    def test_filter_by_status_type_and_locality(self):
        self.assertEqual(self.client.get(self.url, {"status": "PLANNED"}).data["count"], 1)
        self.assertEqual(self.client.get(self.url, {"type": "ROAD"}).data["count"], 1)
        response = self.client.get(self.url, {"locality": self.kennedy.id})
        self.assertEqual([s["id"] for s in response.data["results"]], [self.road.id])

    def test_search_in_name_and_description(self):
        self.assertEqual(self.client.get(self.url, {"search": "road"}).data["count"], 1)
        self.assertEqual(self.client.get(self.url, {"search": "library"}).data["count"], 1)

    def test_ordering(self):
        response = self.client.get(self.url, {"ordering": "-name"})
        self.assertEqual(response.data["results"][0]["name"], "B road")

    def test_invalid_filter_value_returns_400(self):
        response = self.client.get(self.url, {"status": "NOT_A_STATUS"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class SiteMapViewTests(APITestCase):
    def test_returns_all_sites_without_pagination(self):
        for _ in range(25):  # more than one page of the list endpoint
            make_site()
        response = self.client.get(reverse("sites:site-map"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)
        self.assertEqual(len(response.data), 25)
        self.assertEqual(
            set(response.data[0]),
            {"id", "name", "type", "status", "geometry_kind", "geometry", "physical_progress"},
        )

    def test_applies_filters(self):
        make_site(status="PLANNED")
        finished = make_site(status="FINISHED")
        response = self.client.get(reverse("sites:site-map"), {"status": "FINISHED"})
        self.assertEqual([s["id"] for s in response.data], [finished.id])


class SiteDetailViewTests(APITestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()
        make_milestone(cls.site, planned=-10, actual=-9)
        make_milestone(cls.site, planned=20)
        cls.active = make_closure(cls.site, start=-3, end=None)
        make_closure(cls.site, start=-40, end=-5)  # finished: must not appear

    def test_returns_full_site(self):
        response = self.client.get(reverse("sites:site-detail", args=[self.site.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        data = response.data
        self.assertEqual(data["id"], self.site.id)
        self.assertEqual(len(data["milestones"]), 2)
        self.assertEqual([c["id"] for c in data["active_road_closures"]], [self.active.id])
        self.assertIn("petition_email", data["responsible_entity"])
        # Decimals are rendered as JSON numbers, not strings.
        self.assertIsInstance(response.json()["physical_progress"], (int, float))

    def test_missing_site_returns_404(self):
        response = self.client.get(reverse("sites:site-detail", args=[999999]))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


class SiteProgressViewTests(APITestCase):
    def test_history_oldest_first(self):
        site = make_site()
        make_progress(site, 20, days_ago=30)
        make_progress(site, 40, days_ago=1)
        response = self.client.get(reverse("sites:site-progress", args=[site.id]))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual([r["physical_progress"] for r in response.data], [20, 40])
        self.assertNotIn("registered_by", response.data[0])

    def test_missing_site_returns_404(self):
        response = self.client.get(reverse("sites:site-progress", args=[999999]))
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)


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


class CatalogViewTests(APITestCase):
    def test_localities_include_site_count(self):
        locality = make_locality(name="Suba")
        make_site(locality=locality)
        response = self.client.get(reverse("sites:locality-list"))
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        suba = next(l for l in response.data if l["name"] == "Suba")
        self.assertEqual(suba["site_count"], 1)

    def test_contractors_and_entities(self):
        make_site()
        self.assertEqual(len(self.client.get(reverse("sites:contractor-list")).data), 1)
        self.assertEqual(len(self.client.get(reverse("sites:entity-list")).data), 1)
