from decimal import Decimal

from django.test import TestCase

from apps.sites import selectors
from apps.sites.models import ConstructionSite

from .factories import (
    days,
    make_closure,
    make_contractor,
    make_entity,
    make_locality,
    make_milestone,
    make_progress,
    make_site,
)


class ListSitesTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.kennedy = make_locality(name="Kennedy", code="T08")
        cls.suba = make_locality(name="Suba", code="T11")
        cls.contractor = make_contractor()
        cls.entity = make_entity()

        cls.road = make_site(
            name="B road works", type="ROAD", status="IN_PROGRESS",
            geometry_kind="LINE", locality=cls.kennedy, contractor=cls.contractor,
        )
        cls.school = make_site(
            name="A school", type="BUILDING", status="PLANNED", start_date=None,
            locality=cls.suba, responsible_entity=cls.entity,
            description="New public library inside the school",
        )
        cls.hospital = make_site(
            name="C hospital", type="BUILDING", status="IN_PROGRESS", locality=cls.kennedy,
        )

    def test_without_filters_returns_all_sites_ordered_by_name(self):
        result = list(selectors.list_sites())
        self.assertEqual(result, [self.school, self.road, self.hospital])

    def test_filter_by_status(self):
        result = selectors.list_sites(status="IN_PROGRESS")
        self.assertCountEqual(result, [self.road, self.hospital])

    def test_filter_by_type(self):
        result = selectors.list_sites(site_type="ROAD")
        self.assertCountEqual(result, [self.road])

    def test_filter_by_locality(self):
        result = selectors.list_sites(locality_id=self.suba.id)
        self.assertCountEqual(result, [self.school])

    def test_filter_by_contractor_and_entity(self):
        self.assertCountEqual(selectors.list_sites(contractor_id=self.contractor.id), [self.road])
        self.assertCountEqual(
            selectors.list_sites(responsible_entity_id=self.entity.id), [self.school]
        )

    def test_search_matches_name_case_insensitive(self):
        result = selectors.list_sites(search="HOSPITAL")
        self.assertCountEqual(result, [self.hospital])

    def test_search_matches_description(self):
        result = selectors.list_sites(search="library")
        self.assertCountEqual(result, [self.school])

    def test_filters_are_combined(self):
        result = selectors.list_sites(status="IN_PROGRESS", site_type="BUILDING")
        self.assertCountEqual(result, [self.hospital])

    def test_no_match_returns_empty(self):
        self.assertFalse(selectors.list_sites(search="does-not-exist").exists())

    def test_related_catalogs_are_loaded_in_a_single_query(self):
        with self.assertNumQueries(1):
            for site in selectors.list_sites():
                site.locality.name
                site.contractor.name
                site.responsible_entity.acronym


class MapSelectorTests(TestCase):
    def test_returns_only_light_fields(self):
        site = make_site(type="ROAD", status="PLANNED", geometry_kind="LINE")
        rows = list(selectors.list_sites_for_map())
        self.assertEqual(len(rows), 1)
        self.assertEqual(
            set(rows[0]),
            {"id", "name", "type", "status", "geometry_kind", "geometry", "physical_progress"},
        )
        self.assertEqual(rows[0]["id"], site.id)

    def test_applies_filters(self):
        make_site(status="PLANNED")
        finished = make_site(status="FINISHED")
        rows = list(selectors.list_sites_for_map(status="FINISHED"))
        self.assertEqual([r["id"] for r in rows], [finished.id])


class ActiveSitesTests(TestCase):
    """BR-15: active = has a start date, is not finished and its progress is below 100%."""

    @classmethod
    def setUpTestData(cls):
        cls.in_progress = make_site(name="A in progress", status="IN_PROGRESS")
        cls.planned_with_start = make_site(name="B planned", status="PLANNED", start_date=days(10))
        cls.suspended = make_site(name="C suspended", status="SUSPENDED")
        cls.not_started = make_site(name="D no start", status="PLANNED", start_date=None)
        cls.finished = make_site(name="E finished", status="FINISHED")
        cls.at_100 = make_site(name="F at 100", status="IN_PROGRESS", physical_progress=Decimal("100"))
        cls.active = [cls.in_progress, cls.planned_with_start, cls.suspended]
        cls.inactive = [cls.not_started, cls.finished, cls.at_100]

    def test_list_active_sites(self):
        self.assertEqual(list(selectors.list_active_sites()), self.active)

    def test_list_active_sites_keeps_filters(self):
        result = selectors.list_active_sites(status="PLANNED")
        self.assertEqual(list(result), [self.planned_with_start])

    def test_list_active_sites_for_map(self):
        ids = [row["id"] for row in selectors.list_active_sites_for_map()]
        self.assertEqual(ids, [s.id for s in self.active])

    def test_is_site_active_matches_the_queryset(self):
        for site in self.active:
            self.assertTrue(selectors.is_site_active(site), site.name)
        for site in self.inactive:
            self.assertFalse(selectors.is_site_active(site), site.name)

    def test_unknown_progress_is_active(self):
        site = make_site(status="IN_PROGRESS", physical_progress=None)
        self.assertIn(site, selectors.list_active_sites())
        self.assertTrue(selectors.is_site_active(site))

    def test_progress_just_below_100_is_active(self):
        site = make_site(status="IN_PROGRESS", physical_progress=Decimal("99.99"))
        self.assertIn(site, selectors.list_active_sites())


class GetSiteTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()

    def test_get_site_returns_the_site(self):
        self.assertEqual(selectors.get_site(self.site.id), self.site)

    def test_get_site_raises_when_missing(self):
        with self.assertRaises(ConstructionSite.DoesNotExist):
            selectors.get_site(999999)

    def test_site_exists(self):
        self.assertTrue(selectors.site_exists(self.site.id))
        self.assertFalse(selectors.site_exists(999999))


class GetSiteDetailTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()
        cls.late_milestone = make_milestone(cls.site, planned=30)
        cls.early_milestone = make_milestone(cls.site, planned=-30, actual=-28)
        cls.active_closure = make_closure(cls.site, start=-5, end=None)
        cls.ended_closure = make_closure(cls.site, start=-60, end=-10)

    def test_includes_milestones_ordered_by_planned_date(self):
        detail = selectors.get_site_detail(self.site.id)
        self.assertEqual(list(detail.milestones.all()), [self.early_milestone, self.late_milestone])

    def test_includes_only_active_road_closures(self):
        detail = selectors.get_site_detail(self.site.id)
        self.assertEqual(list(detail.road_closures.all()), [self.active_closure])

    def test_loads_everything_in_four_queries(self):
        # 1 site + catalogs (JOIN), then one prefetch each for milestones, images, closures.
        with self.assertNumQueries(4):
            detail = selectors.get_site_detail(self.site.id)
            detail.locality.name
            list(detail.milestones.all())
            list(detail.images.all())
            list(detail.road_closures.all())

    def test_raises_when_missing(self):
        with self.assertRaises(ConstructionSite.DoesNotExist):
            selectors.get_site_detail(999999)


class ComparisonTests(TestCase):
    def test_returns_only_requested_sites_ordered_by_name(self):
        b = make_site(name="B site")
        a = make_site(name="A site")
        make_site(name="C site")
        result = list(selectors.get_sites_for_comparison([b.id, a.id]))
        self.assertEqual(result, [a, b])


class ProgressTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()
        cls.first = make_progress(cls.site, 10, days_ago=60)
        cls.second = make_progress(cls.site, 35, days_ago=30)
        cls.last = make_progress(cls.site, 50, days_ago=1)
        cls.other_site = make_site()
        make_progress(cls.other_site, 99, days_ago=0)

    def test_history_is_ordered_oldest_first_and_only_for_that_site(self):
        history = list(selectors.get_progress_history(self.site.id))
        self.assertEqual(history, [self.first, self.second, self.last])

    def test_latest_progress(self):
        latest = selectors.get_latest_progress(self.site.id)
        self.assertEqual(latest, self.last)
        self.assertEqual(latest.physical_progress, Decimal("50"))

    def test_latest_progress_is_none_without_records(self):
        self.assertIsNone(selectors.get_latest_progress(make_site().id))


class MilestoneTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.site = make_site()
        cls.done = make_milestone(cls.site, planned=-20, actual=-18)
        cls.pending = make_milestone(cls.site, planned=40)

    def test_all_milestones(self):
        self.assertEqual(list(selectors.list_milestones(self.site.id)), [self.done, self.pending])

    def test_only_completed(self):
        self.assertEqual(list(selectors.list_milestones(self.site.id, completed=True)), [self.done])

    def test_only_pending(self):
        self.assertEqual(
            list(selectors.list_milestones(self.site.id, completed=False)), [self.pending]
        )


class RoadClosureTests(TestCase):
    """BR-24: a closure is active if it already started and has no end date or ends today or later."""

    @classmethod
    def setUpTestData(cls):
        cls.locality_a = make_locality()
        cls.locality_b = make_locality()
        cls.site_a = make_site(locality=cls.locality_a)
        cls.site_b = make_site(locality=cls.locality_b)

        cls.indefinite = make_closure(cls.site_a, start=-10, end=None)
        cls.ends_today = make_closure(cls.site_a, start=-10, end=0)
        cls.starts_today = make_closure(cls.site_b, start=0, end=5)
        cls.ended = make_closure(cls.site_a, start=-30, end=-1)
        cls.future = make_closure(cls.site_b, start=1, end=10)

    def test_active_closures(self):
        result = selectors.list_active_road_closures()
        self.assertCountEqual(result, [self.indefinite, self.ends_today, self.starts_today])

    def test_active_closures_filtered_by_locality(self):
        result = selectors.list_active_road_closures(locality_id=self.locality_a.id)
        self.assertCountEqual(result, [self.indefinite, self.ends_today])

    def test_site_history_includes_active_and_finished(self):
        result = selectors.list_road_closures(self.site_a.id)
        self.assertCountEqual(result, [self.indefinite, self.ends_today, self.ended])


class CatalogTests(TestCase):
    def test_localities_with_site_count(self):
        with_sites = make_locality(name="B locality")
        empty = make_locality(name="A locality")
        make_site(locality=with_sites)
        make_site(locality=with_sites)

        result = {loc.name: loc.site_count for loc in selectors.list_localities(with_site_count=True)}
        self.assertEqual(result[with_sites.name], 2)
        self.assertEqual(result[empty.name], 0)

    def test_localities_are_ordered_by_name(self):
        make_locality(name="Zeta")
        make_locality(name="Alfa")
        names = list(selectors.list_localities().values_list("name", flat=True))
        self.assertEqual(names, sorted(names))

    def test_count_sites_by_status(self):
        make_site(status="PLANNED")
        make_site(status="IN_PROGRESS")
        make_site(status="IN_PROGRESS")
        self.assertEqual(
            selectors.count_sites_by_status(), {"PLANNED": 1, "IN_PROGRESS": 2}
        )

    def test_count_sites_by_locality_and_status(self):
        kennedy = make_locality(name="Kennedy")
        empty = make_locality(name="Empty")
        make_site(locality=kennedy, status="PLANNED", start_date=None)  # not active (BR-15) but counted
        make_site(locality=kennedy, status="IN_PROGRESS")
        make_site(locality=kennedy, status="IN_PROGRESS")
        make_site(locality=kennedy, status="FINISHED")
        result = {loc.name: loc for loc in selectors.count_sites_by_locality_and_status()}
        k = result["Kennedy"]
        self.assertEqual(
            (k.count_planned, k.count_in_progress, k.count_suspended, k.count_finished, k.total),
            (1, 2, 0, 1, 4),
        )
        self.assertEqual((result["Empty"].total, result["Empty"].count_planned), (0, 0))
