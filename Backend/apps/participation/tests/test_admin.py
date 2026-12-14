from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from apps.participation.models import Comment, CommentReport
from apps.sites.tests.factories import make_site

from .factories import make_comment, make_report


class ParticipationAdminTests(TestCase):
    """Screens of the module in /admin."""

    def setUp(self):
        """A superuser is logged in and a comment has two reports."""
        self.admin = get_user_model().objects.create_superuser("root@example.com", "root@example.com", "x")
        self.client.force_login(self.admin)
        self.comment = make_comment(make_site())
        self.reports = [make_report(self.comment), make_report(self.comment)]

    def test_screens_open_and_nothing_can_be_added(self):
        """Every list and its search work, and adding is forbidden."""
        for model in ("rating", "comment", "commentreport", "subscription"):
            with self.subTest(model=model):
                changelist = reverse(f"admin:participation_{model}_changelist")
                self.assertEqual(self.client.get(changelist, {"q": "lenta"}).status_code, 200)
                add = reverse(f"admin:participation_{model}_add")
                self.assertEqual(self.client.get(add).status_code, 403)

    def test_a_comment_cannot_be_edited(self):
        """The administrator does not change the words of a citizen."""
        address = reverse("admin:participation_comment_change", args=[self.comment.pk])
        self.assertEqual(self.client.post(address, {"text": "Cambiado"}).status_code, 403)
        self.comment.refresh_from_db()
        self.assertEqual(self.comment.text, "Va muy lenta")

    def test_resolve_action(self):
        """Both reports are resolved and the comment stays (BR-30)."""
        response = self.client.post(
            reverse("admin:participation_commentreport_changelist"),
            {"action": "resolve_reports", "_selected_action": [report.pk for report in self.reports]},
            follow=True,
        )
        self.assertContains(response, "Reportes descartados: 2.")
        resolved = CommentReport.objects.filter(status="RESOLVED", resolved_by=self.admin)
        self.assertEqual(resolved.count(), 2)
        self.assertTrue(Comment.objects.filter(pk=self.comment.pk).exists())

    def test_deleting_a_comment_deletes_its_reports(self):
        """Cascade delete from the admin (BR-28, BR-30)."""
        address = reverse("admin:participation_comment_delete", args=[self.comment.pk])
        self.client.post(address, {"post": "yes"})
        self.assertFalse(Comment.objects.exists())
        self.assertFalse(CommentReport.objects.exists())