from itertools import count

from django.contrib.auth import get_user_model
from django.utils import timezone

from apps.accounts.models import AccountProfile
from apps.participation.models import Comment, CommentReport

_seq = count(1)


def make_citizen(**overrides):
    """Create a registered citizen."""
    email = f"citizen{next(_seq)}@example.com"
    data = {"username": email, "email": email, "first_name": "Ana", "last_name": "Pérez"}
    data.update(overrides)
    return get_user_model().objects.create_user(**data)


def make_admin():
    """Create a user with the administrator role."""
    user = make_citizen(first_name="Luis", last_name="Gómez")
    AccountProfile.objects.filter(user=user).update(role=AccountProfile.Role.ADMINISTRATOR)
    return get_user_model().objects.get(pk=user.pk)


def make_comment(site, author=None, *, age=None, text="Va muy lenta"):
    """Create a comment; age (a timedelta) publishes it in the past."""
    comment = Comment.objects.create(construction_site=site, author=author or make_citizen(), text=text)
    if age is not None:
        Comment.objects.filter(pk=comment.pk).update(published_at=timezone.now() - age)
        comment.refresh_from_db()
    return comment


def make_report(comment, reporter=None, **overrides):
    """Create a pending report."""
    data = {"reason": CommentReport.Reason.SPAM}
    data.update(overrides)
    return CommentReport.objects.create(comment=comment, reporter=reporter or make_citizen(), **data)