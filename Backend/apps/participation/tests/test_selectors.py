from datetime import timedelta

from django.test import TestCase
from django.utils import timezone

from apps.participation import selectors
from apps.participation.models import Comment, CommentReport, Rating, Subscription
from apps.sites.tests.factories import make_site

from .factories import make_citizen, make_comment, make_report


class RatingSummaryTests(TestCase):
    """Average and number of ratings of a site (BR-26)."""

    def test_site_without_ratings(self):
        """The average is None, not 0, because 0 is a valid score."""
        self.assertEqual(selectors.get_rating_summary(make_site()), {"average": None, "count": 0})

    def test_average_only_uses_the_ratings_of_the_site(self):
        """5, 4 and 4 give 4.33; the other site does not count."""
        site, citizen = make_site(), make_citizen()
        for score in (5, 4, 4):
            Rating.objects.create(citizen=citizen, construction_site=site, score=score)
        Rating.objects.create(citizen=citizen, construction_site=make_site(), score=0)
        self.assertEqual(selectors.get_rating_summary(site), {"average": 4.33, "count": 3})


class CommentSelectorTests(TestCase):
    """Comments of a site and history of a user."""

    def setUp(self):
        """Ana has an old and a new comment on the site; someone else wrote on another site."""
        self.ana = make_citizen()
        self.site = make_site()
        self.old = make_comment(self.site, self.ana, age=timedelta(days=2))
        self.new = make_comment(self.site, self.ana)
        make_comment(make_site(), age=timedelta(days=1))

    def test_site_comments_newest_first(self):
        """Only the comments of that site."""
        self.assertEqual(list(selectors.list_site_comments(self.site)), [self.new, self.old])

    def test_reported_comment_stays_visible(self):
        """A pending report does not hide the comment (BR-30)."""
        make_report(self.new)
        self.assertIn(self.new, selectors.list_site_comments(self.site))

    def test_user_history_has_only_their_comments(self):
        """Only the comments of Ana, newest first (BR-31)."""
        self.assertEqual(list(selectors.list_user_comments(self.ana)), [self.new, self.old])

    def test_authors_are_loaded_in_a_single_query(self):
        """select_related avoids one extra query per comment."""
        with self.assertNumQueries(1):
            [comment.author.first_name for comment in selectors.list_site_comments(self.site)]

    def test_missing_comment(self):
        """The view turns this error into a 404."""
        with self.assertRaises(Comment.DoesNotExist):
            selectors.get_comment(999999)


class ReportSelectorTests(TestCase):
    """Reports for the administrator (BR-30)."""

    def setUp(self):
        """One pending report and one resolved report."""
        comment = make_comment(make_site())
        self.pending = make_report(comment)
        self.resolved = make_report(
            comment, status=CommentReport.Status.RESOLVED, resolved_at=timezone.now()
        )

    def test_all_reports_oldest_first(self):
        """Without a status every report is listed."""
        self.assertEqual(list(selectors.list_reports()), [self.pending, self.resolved])

    def test_pending_reports(self):
        """Only the ones waiting for review."""
        self.assertEqual(list(selectors.list_pending_reports()), [self.pending])


class SubscriptionSelectorTests(TestCase):
    """Subscriptions of a user and subscribers of a site."""

    def setUp(self):
        """Ana is subscribed to the site; Pedro cancelled."""
        self.ana, self.pedro = make_citizen(), make_citizen()
        self.site = make_site()
        self.active = Subscription.objects.create(citizen=self.ana, construction_site=self.site)
        Subscription.objects.create(citizen=self.pedro, construction_site=self.site, is_active=False)

    def test_cancelled_subscriptions_are_not_listed(self):
        """Only the active ones appear."""
        self.assertEqual(list(selectors.list_user_subscriptions(self.ana)), [self.active])
        self.assertEqual(list(selectors.list_user_subscriptions(self.pedro)), [])

    def test_active_subscribers(self):
        """Pedro cancelled, so only Ana is notified (BR-33)."""
        self.assertEqual(list(selectors.list_active_subscribers(self.site)), [self.ana])

    def test_subscription_to_another_site_does_not_count(self):
        """Being active on another site does not bring Pedro back."""
        Subscription.objects.create(citizen=self.pedro, construction_site=make_site())
        self.assertEqual(list(selectors.list_active_subscribers(self.site)), [self.ana])

    def test_disabled_account_is_not_notified(self):
        """A disabled account gets no emails."""
        self.ana.is_active = False
        self.ana.save()
        self.assertEqual(list(selectors.list_active_subscribers(self.site)), [])