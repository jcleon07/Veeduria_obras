from datetime import timedelta

from django.core import mail
from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.participation import services
from apps.participation.models import Comment, CommentReport, Rating, Subscription
from apps.sites.services import register_progress
from apps.sites.tests.factories import days, make_progress, make_site

from .factories import make_admin, make_citizen, make_comment, make_report


class AddRatingTests(TestCase):
    """Rate a site (BR-26)."""

    def setUp(self):
        """A citizen and a site."""
        self.ana, self.site = make_citizen(), make_site()

    def test_scores_from_0_to_5_are_valid(self):
        """Both limits are accepted and every rating is kept."""
        for score in range(6):
            services.add_rating(citizen=self.ana, site=self.site, score=score)
        self.assertEqual(Rating.objects.filter(citizen=self.ana).count(), 6)

    def test_invalid_scores_are_rejected(self):
        """Nothing is saved when the score is not valid."""
        for score in (-1, 6, 2.5, None):
            with self.subTest(score=score), self.assertRaises(ValidationError):
                services.add_rating(citizen=self.ana, site=self.site, score=score)
        self.assertFalse(Rating.objects.exists())


class PublishCommentTests(TestCase):
    """Publish a comment, at most one per minute (BR-27)."""

    def setUp(self):
        """A citizen and a site."""
        self.ana, self.site = make_citizen(), make_site()

    def publish(self, author=None, text="Va muy lenta"):
        """Shortcut to publish on the site."""
        return services.publish_comment(author=author or self.ana, site=self.site, text=text)

    def test_spaces_around_the_text_are_removed(self):
        """The text is saved clean."""
        self.assertEqual(self.publish(text="  Va muy lenta  ").text, "Va muy lenta")

    def test_empty_text_is_rejected(self):
        """Only spaces also counts as empty."""
        for text in ("", "   ", None):
            with self.subTest(text=text), self.assertRaises(ValidationError):
                self.publish(text=text)

    def test_length_limit(self):
        """The limit is accepted; one more character is not."""
        with self.assertRaises(ValidationError):
            self.publish(text="x" * (services.MAX_TEXT_LENGTH + 1))
        self.publish(text="x" * services.MAX_TEXT_LENGTH)
        self.assertEqual(Comment.objects.count(), 1)

    def test_second_comment_within_a_minute_is_rejected(self):
        """The limit is per user, so commenting on another site does not help."""
        make_comment(make_site(), self.ana, age=timedelta(seconds=50))
        with self.assertRaises(ValidationError):
            self.publish()

    def test_can_comment_again_after_a_minute(self):
        """61 seconds later it is allowed."""
        make_comment(self.site, self.ana, age=timedelta(seconds=61))
        self.publish()
        self.assertEqual(Comment.objects.filter(author=self.ana).count(), 2)

    def test_the_limit_of_one_user_does_not_affect_another(self):
        """Someone else can comment right after Ana."""
        self.publish()
        self.publish(author=make_citizen())
        self.assertEqual(Comment.objects.count(), 2)


class DeleteCommentTests(TestCase):
    """Delete a comment."""

    def test_reports_are_deleted_with_the_comment(self):
        """Cascade delete (BR-30)."""
        comment = make_comment(make_site())
        make_report(comment)
        services.delete_comment(comment=comment)
        self.assertFalse(Comment.objects.exists())
        self.assertFalse(CommentReport.objects.exists())


class ReportCommentTests(TestCase):
    """Report a comment (BR-29)."""

    def setUp(self):
        """Ana wrote a comment and Pedro reads it."""
        self.ana, self.pedro = make_citizen(), make_citizen()
        self.comment = make_comment(make_site(), self.ana)

    def report(self, reporter=None, reason="SPAM", details=""):
        """Shortcut to report the comment, as Pedro by default."""
        return services.report_comment(
            reporter=reporter or self.pedro, comment=self.comment, reason=reason, details=details
        )

    def test_report_starts_pending(self):
        """It waits for an administrator and the comment is kept."""
        self.assertEqual(self.report().status, CommentReport.Status.PENDING)
        self.assertTrue(Comment.objects.filter(pk=self.comment.pk).exists())

    def test_own_comment_cannot_be_reported(self):
        """Ana cannot report her own comment."""
        with self.assertRaises(ValidationError):
            self.report(reporter=self.ana)

    def test_same_comment_cannot_be_reported_twice(self):
        """Changing the reason does not help."""
        self.report()
        with self.assertRaises(ValidationError):
            self.report(reason="OFFENSIVE")
        self.assertEqual(CommentReport.objects.count(), 1)

    def test_invalid_reason_is_rejected(self):
        """The reason must be one of the four options."""
        with self.assertRaises(ValidationError):
            self.report(reason="BORING")

    def test_long_details_are_rejected(self):
        """The details have the same limit as a comment."""
        with self.assertRaises(ValidationError):
            self.report(details="x" * (services.MAX_TEXT_LENGTH + 1))


class ResolveReportTests(TestCase):
    """Dismiss a report (BR-30)."""

    def setUp(self):
        """A pending report and an administrator."""
        self.admin = make_admin()
        self.report = make_report(make_comment(make_site()))

    def test_records_who_and_when_and_keeps_the_comment(self):
        """The report is resolved and the comment stays."""
        report = services.resolve_report(report=self.report, admin=self.admin)
        self.assertEqual(report.status, CommentReport.Status.RESOLVED)
        self.assertEqual(report.resolved_by, self.admin)
        self.assertIsNotNone(report.resolved_at)
        self.assertEqual(Comment.objects.count(), 1)

    def test_cannot_be_resolved_twice(self):
        """The second attempt is an error."""
        services.resolve_report(report=self.report, admin=self.admin)
        with self.assertRaises(ValidationError):
            services.resolve_report(report=self.report, admin=self.admin)


class SubscriptionServiceTests(TestCase):
    """Subscribe and cancel (BR-32)."""

    def setUp(self):
        """A citizen and a site."""
        self.ana, self.site = make_citizen(), make_site()

    def test_subscribing_twice_keeps_one_subscription(self):
        """The second time returns the same one."""
        first = services.subscribe(citizen=self.ana, site=self.site)
        second = services.subscribe(citizen=self.ana, site=self.site)
        self.assertEqual(first, second)
        self.assertEqual(Subscription.objects.count(), 1)

    def test_cancel_and_subscribe_again(self):
        """Cancelling keeps the row and subscribing again reactivates it."""
        subscription = services.subscribe(citizen=self.ana, site=self.site)
        services.unsubscribe(citizen=self.ana, site=self.site)
        subscription.refresh_from_db()
        self.assertFalse(subscription.is_active)

        again = services.subscribe(citizen=self.ana, site=self.site)
        self.assertEqual(again.pk, subscription.pk)
        self.assertTrue(again.is_active)

    def test_cancelling_without_a_subscription_does_nothing(self):
        """It is not an error."""
        services.unsubscribe(citizen=self.ana, site=self.site)
        self.assertFalse(Subscription.objects.exists())


class NotifySubscribersTests(TestCase):
    """Emails when the progress or the estimated end date changes (BR-33)."""

    def setUp(self):
        """Ana is subscribed to a site that is at 10%."""
        self.ana = make_citizen()
        self.site = make_site(estimated_end_date=days(120))
        make_progress(self.site, "10")
        services.subscribe(citizen=self.ana, site=self.site)

    def test_progress_change(self):
        """The email shows the new and the previous progress, not the date."""
        self.assertEqual(services.notify_subscribers(make_progress(self.site, "20")), 1)
        self.assertEqual(mail.outbox[0].to, [self.ana.email])
        self.assertIn("20% (antes: 10%)", mail.outbox[0].body)
        self.assertNotIn("Fecha estimada", mail.outbox[0].body)

    def test_end_date_change(self):
        """A new date is also notified, even with the same progress."""
        services.notify_subscribers(make_progress(self.site, "10", estimated_end_date=days(200)))
        self.assertIn(f"{days(200):%d/%m/%Y}", mail.outbox[0].body)
        self.assertNotIn("Avance", mail.outbox[0].body)

    def test_no_email_when_nothing_changed(self):
        """Same progress and same date."""
        self.assertEqual(services.notify_subscribers(make_progress(self.site, "10")), 0)
        self.assertEqual(mail.outbox, [])

    def test_no_email_after_cancelling(self):
        """Ana cancelled, so nothing is sent."""
        services.unsubscribe(citizen=self.ana, site=self.site)
        services.notify_subscribers(make_progress(self.site, "20"))
        self.assertEqual(mail.outbox, [])

    def test_registering_progress_in_sites_sends_the_email(self):
        """apps.py connected notify_subscribers to the event of sites."""
        with self.captureOnCommitCallbacks(execute=True):
            register_progress(
                site=self.site, progress=30, estimated_end_date=days(120), admin=make_admin()
            )
        self.assertEqual(len(mail.outbox), 1)