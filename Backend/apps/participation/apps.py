from django.apps import AppConfig


class ParticipationConfig(AppConfig):
    """Configuration of the participation module."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.participation"

    def ready(self):
        """Email the subscribers each time sites registers progress (BR-33)."""
        from apps.sites.events import subscribe_to_progress

        from .services import notify_subscribers

        subscribe_to_progress(notify_subscribers)