from .models import AccountProfile


def get_account_profile(user):
	return AccountProfile.objects.select_related("user").get(user=user)
