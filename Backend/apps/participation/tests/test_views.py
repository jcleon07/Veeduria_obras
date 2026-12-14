from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.participation.models import Comment, CommentReport, Rating
from apps.sites.tests.factories import make_site

from .factories import make_admin, make_citizen, make_comment, make_report


def url(name, *args):
    """Address of an endpoint of this module."""
    return reverse(f"participation:{name}", args=args)


class ParticipationTestCase(APITestCase):
    """Shared data: Ana, Pedro, an administrator and a site."""

    @classmethod
    def setUpTestData(cls):
        """Created once for all the tests of each class."""
        cls.ana, cls.pedro = make_citizen(), make_citizen(first_name="Pedro")
        cls.admin = make_admin()
        cls.site = make_site()

    def get(self, address, user=None, expected=200):
        """Send a GET as a user (None is a visitor) and check the status code."""
        self.client.force_authenticate(user)
        response = self.client.get(address)
        self.assertEqual(response.status_code, expected, response.data)
        return response.data

    def post(self, address, user=None, data=None, expected=201):
        """Send a POST as a user and check the status code."""
        self.client.force_authenticate(user)
        response = self.client.post(address, data or {}, format="json")
        self.assertEqual(response.status_code, expected, response.data)
        return response.data

    def delete(self, address, user=None, expected=204):
        """Send a DELETE as a user and check the status code."""
        self.client.force_authenticate(user)
        response = self.client.delete(address)
        self.assertEqual(response.status_code, expected, response.data)


class RatingViewTests(ParticipationTestCase):
    """GET rating/, and GET and POST ratings/."""

    def test_citizen_rates_and_anyone_sees_the_average(self):
        """Two ratings of the same citizen count (BR-26)."""
        self.post(url("site-ratings", self.site.pk), self.ana, {"score": 5})
        self.post(url("site-ratings", self.site.pk), self.ana, {"score": 2})
        self.assertEqual(self.get(url("site-rating", self.site.pk)), {"average": 3.5, "count": 2})

    def test_only_citizens_rate(self):
        """Visitors and administrators get 403 (BR-01)."""
        for user in (None, self.admin):
            self.post(url("site-ratings", self.site.pk), user, {"score": 5}, expected=403)
        self.assertFalse(Rating.objects.exists())

    def test_invalid_data(self):
        """Missing, not a number or out of range."""
        for data in ({}, {"score": "good"}, {"score": 6}):
            with self.subTest(data=data):
                errors = self.post(url("site-ratings", self.site.pk), self.ana, data, expected=400)
                self.assertIn("score", errors)

    def test_anyone_lists_the_ratings_newest_first(self):
        """Public list without pagination; it never says who rated."""
        self.post(url("site-ratings", self.site.pk), self.ana, {"score": 5})
        self.post(url("site-ratings", self.site.pk), self.pedro, {"score": 1})
        other_site = make_site()
        self.post(url("site-ratings", other_site.pk), self.ana, {"score": 3})

        ratings = self.get(url("site-ratings", self.site.pk))
        self.assertEqual([r["score"] for r in ratings], [1, 5])
        self.assertEqual(set(ratings[0]), {"id", "score", "created_at"})
        self.assertEqual(self.get(url("site-ratings", make_site().pk)), [])

    def test_missing_site(self):
        """The site must exist."""
        self.get(url("site-rating", 999999), expected=404)
        self.get(url("site-ratings", 999999), expected=404)
        self.post(url("site-ratings", 999999), self.ana, {"score": 5}, expected=404)


class CommentViewTests(ParticipationTestCase):
    """List, publish, delete and history of comments."""

    def test_citizen_publishes_and_anyone_reads(self):
        """The list is public and never shows the email of the author."""
        created = self.post(url("site-comments", self.site.pk), self.ana, {"text": "Va lenta"})
        self.assertTrue(created["is_mine"])

        page = self.get(url("site-comments", self.site.pk))
        self.assertEqual(page["count"], 1)
        comment = page["results"][0]
        self.assertEqual(set(comment), {"id", "author_name", "text", "published_at", "is_mine"})
        self.assertEqual(comment["author_name"], "Ana Pérez")
        self.assertFalse(comment["is_mine"])
        self.assertNotIn(self.ana.email, str(page))

    def test_author_without_a_name(self):
        """It shows "Usuario" instead of the email."""
        make_comment(self.site, make_citizen(first_name="", last_name=""))
        page = self.get(url("site-comments", self.site.pk))
        self.assertEqual(page["results"][0]["author_name"], "Usuario")

    def test_only_citizens_publish(self):
        """Visitors and administrators get 403 (BR-02)."""
        for user in (None, self.admin):
            self.post(url("site-comments", self.site.pk), user, {"text": "Hola"}, expected=403)

    def test_second_comment_within_a_minute(self):
        """The rule of the service arrives as a 400 (BR-27)."""
        self.post(url("site-comments", self.site.pk), self.ana, {"text": "Uno"})
        self.post(url("site-comments", self.site.pk), self.ana, {"text": "Dos"}, expected=400)

    def test_list_is_paginated(self):
        """20 comments per page."""
        for _ in range(21):
            make_comment(self.site, self.ana)
        page = self.get(url("site-comments", self.site.pk))
        self.assertEqual(page["count"], 21)
        self.assertEqual(len(page["results"]), 20)

    def test_author_and_administrator_delete(self):
        """Both can delete the comment (BR-28)."""
        for user in (self.ana, self.admin):
            comment = make_comment(self.site, self.ana)
            self.delete(url("comment-detail", comment.pk), user)
            self.assertFalse(Comment.objects.filter(pk=comment.pk).exists())

    def test_others_cannot_delete(self):
        """Another citizen and a visitor get 403 (BR-28)."""
        comment = make_comment(self.site, self.ana)
        for user in (self.pedro, None):
            self.delete(url("comment-detail", comment.pk), user, expected=403)
        self.assertTrue(Comment.objects.filter(pk=comment.pk).exists())

    def test_my_comments(self):
        """Only the ones of the logged-in citizen, newest first (BR-31)."""
        old = make_comment(self.site, self.ana, age=timedelta(days=1))
        new = make_comment(self.site, self.ana)
        make_comment(self.site, self.pedro)
        page = self.get(url("my-comments"), self.ana)
        self.assertEqual([comment["id"] for comment in page["results"]], [new.pk, old.pk])
        self.assertEqual(page["results"][0]["construction_site"]["name"], self.site.name)

    def test_my_comments_needs_a_session(self):
        """A visitor gets 403."""
        self.get(url("my-comments"), expected=403)


class ReportViewTests(ParticipationTestCase):
    """Report a comment and review the reports."""

    def setUp(self):
        """Ana wrote a comment."""
        self.comment = make_comment(self.site, self.ana)

    def test_report_a_comment_once(self):
        """The second time, or reporting your own, is a 400 (BR-29)."""
        address = url("comment-report-create", self.comment.pk)
        self.assertEqual(self.post(address, self.pedro, {"reason": "SPAM"})["status"], "PENDING")
        self.post(address, self.pedro, {"reason": "SPAM"}, expected=400)
        self.post(address, self.ana, {"reason": "SPAM"}, expected=400)

    def test_visitor_cannot_report(self):
        """It needs a session (BR-03)."""
        self.post(url("comment-report-create", self.comment.pk), None, {"reason": "SPAM"}, expected=403)

    def test_missing_comment(self):
        """The comment must exist."""
        self.post(url("comment-report-create", 999999), self.pedro, {"reason": "SPAM"}, expected=404)

    def test_administrator_resolves_a_report(self):
        """It leaves the pending list and the comment stays (BR-30)."""
        report = make_report(self.comment, self.pedro)
        pending = url("report-list") + "?status=PENDING"
        self.assertEqual(self.get(pending, self.admin)["results"][0]["comment"]["text"], self.comment.text)

        resolved = self.post(url("report-resolve", report.pk), self.admin, expected=200)
        self.assertEqual(resolved["status"], "RESOLVED")
        self.assertEqual(resolved["resolved_by_name"], "Luis Gómez")
        self.assertEqual(self.get(pending, self.admin)["count"], 0)
        self.assertTrue(Comment.objects.filter(pk=self.comment.pk).exists())

    def test_citizens_do_not_moderate(self):
        """Only administrators see and resolve reports."""
        report = make_report(self.comment, self.pedro)
        self.get(url("report-list"), self.pedro, expected=403)
        self.post(url("report-resolve", report.pk), self.pedro, expected=403)
        report.refresh_from_db()
        self.assertEqual(report.status, CommentReport.Status.PENDING)

    def test_reports_by_month(self):
        """Administrators get the last months with zeros; ?months= changes how many."""
        make_report(self.comment, self.pedro)
        address = url("report-stats-by-month")
        rows = self.get(address, self.admin)
        self.assertEqual(len(rows), 6)
        self.assertEqual(rows[-1]["month"], timezone.localdate().strftime("%Y-%m"))
        self.assertEqual((rows[-1]["total"], rows[-1]["pending"], rows[-1]["resolved"]), (1, 1, 0))
        self.assertEqual(len(self.get(address + "?months=12", self.admin)), 12)
        for wrong in ("0", "25", "abc"):
            self.get(address + f"?months={wrong}", self.admin, expected=400)

    def test_reports_by_month_is_for_administrators(self):
        """Citizens and visitors cannot see it."""
        self.get(url("report-stats-by-month"), self.pedro, expected=403)
        self.get(url("report-stats-by-month"), None, expected=403)


class SubscriptionViewTests(ParticipationTestCase):
    """Subscribe, cancel and list."""

    def test_subscribe_list_and_cancel(self):
        """The whole cycle of a subscription (BR-32)."""
        address = url("site-subscription", self.site.pk)
        self.assertTrue(self.post(address, self.ana, expected=200)["is_active"])
        self.assertEqual(self.get(url("my-subscriptions"), self.ana)["count"], 1)
        self.assertEqual(self.get(url("my-subscriptions"), self.pedro)["count"], 0)

        self.delete(address, self.ana)
        self.assertEqual(self.get(url("my-subscriptions"), self.ana)["count"], 0)

    def test_check_subscription(self):
        """GET says whether the citizen follows the site; cancelled ones count as not subscribed."""
        address = url("site-subscription", self.site.pk)
        self.assertEqual(self.get(address, self.ana), {"is_subscribed": False})
        self.post(address, self.ana, expected=200)
        self.assertEqual(self.get(address, self.ana), {"is_subscribed": True})
        self.assertEqual(self.get(address, self.pedro), {"is_subscribed": False})
        self.delete(address, self.ana)
        self.assertEqual(self.get(address, self.ana), {"is_subscribed": False})
        self.get(url("site-subscription", 999999), self.ana, expected=404)
        for user in (None, self.admin):
            self.get(address, user, expected=403)

    def test_only_citizens_subscribe(self):
        """Visitors and administrators get 403 (BR-04)."""
        for user in (None, self.admin):
            self.post(url("site-subscription", self.site.pk), user, expected=403)