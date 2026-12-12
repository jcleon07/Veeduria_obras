from rest_framework.permissions import BasePermission

from .models import AccountProfile


def is_administrator(user):
	"""True for superusers and for users whose profile has the administrator role."""
	if not user or not user.is_authenticated:
		return False
	if user.is_superuser:
		return True
	profile = getattr(user, "account_profile", None)
	return profile is not None and profile.role == AccountProfile.Role.ADMINISTRATOR


class IsAdministrator(BasePermission):
	"""Endpoints reserved for administrators (writes on sites, comment moderation...)."""

	message = "Solo los administradores pueden realizar esta acción."

	def has_permission(self, request, view):
		return is_administrator(request.user)


class IsAccountOwner(BasePermission):
	def has_object_permission(self, request, view, obj):
		return obj.user_id == request.user.pk
