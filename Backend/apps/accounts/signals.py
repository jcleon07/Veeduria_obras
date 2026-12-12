from django.conf import settings
from django.db.models.signals import post_save
from django.dispatch import receiver


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def create_account_profile(sender, instance, created, **kwargs):
	"""Every new user gets a profile: superusers as administrators, everyone else as citizens.

	This covers users created with createsuperuser, the Django admin or the shell,
	not only the ones that register through the API.
	"""
	if created:
		from . import services

		services.ensure_account_profile(instance)
