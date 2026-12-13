from types import SimpleNamespace

from django.contrib.auth.models import AnonymousUser
from django.test import TestCase

from apps.participation.permissions import IsCitizen, IsCommentAuthorOrAdministrator

from .factories import make_admin, make_citizen


def request_from(user):
    """Minimal request: the permissions only look at request.user."""
    return SimpleNamespace(user=user)


class IsCitizenTests(TestCase):
    """Only logged-in citizens pass (BR-01 to BR-06)."""

    def allowed(self, user):
        """Answer of the permission for this user."""
        return IsCitizen().has_permission(request_from(user), None)

    def test_citizen_passes(self):
        """A logged-in citizen is allowed."""
        self.assertTrue(self.allowed(make_citizen()))

    def test_visitor_is_rejected(self):
        """Someone who did not log in is rejected."""
        self.assertFalse(self.allowed(AnonymousUser()))

    def test_administrator_is_rejected(self):
        """An administrator does not take part as a citizen."""
        self.assertFalse(self.allowed(make_admin()))


class IsCommentAuthorOrAdministratorTests(TestCase):
    """The author deletes their own comment; an administrator deletes any (BR-28)."""

    def setUp(self):
        """Ana is the author of a comment."""
        self.ana = make_citizen()
        self.comment = SimpleNamespace(author_id=self.ana.pk)

    def allowed(self, user):
        """Answer of the permission for this user on the comment."""
        permission = IsCommentAuthorOrAdministrator()
        return permission.has_object_permission(request_from(user), None, self.comment)

    def test_author_passes(self):
        """Ana can delete her comment."""
        self.assertTrue(self.allowed(self.ana))

    def test_administrator_passes(self):
        """An administrator can delete it without being the author."""
        self.assertTrue(self.allowed(make_admin()))

    def test_another_citizen_is_rejected(self):
        """Nobody deletes the comment of someone else."""
        self.assertFalse(self.allowed(make_citizen()))

    def test_visitor_is_rejected(self):
        """Without a session the request stops at the first check."""
        permission = IsCommentAuthorOrAdministrator()
        self.assertFalse(permission.has_permission(request_from(AnonymousUser()), None))