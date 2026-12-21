from rest_framework.permissions import BasePermission
from apps.accounts.permissions import is_administrator
class IsCitizen(BasePermission):
    """Logged-in registered citizens only, not administrators (BR-01 to BR-06)."""
    message = "Solo los ciudadanos registrados pueden realizar esta acción."
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and not is_administrator(user))

class IsCommentAuthorOrAdministrator(BasePermission):
    """The author deletes their own comments; an administrator deletes any (BR-28)."""
    message = "Solo puedes eliminar tus propios comentarios."
    def has_permission(self, request, view):
        return bool(request.user and request.user.is_authenticated)

    def has_object_permission(self, request, view, obj):
        return obj.author_id == request.user.pk or is_administrator(request.user)