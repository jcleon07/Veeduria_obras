from django.contrib import admin

from .models import AccountProfile


@admin.register(AccountProfile)
class AccountProfileAdmin(admin.ModelAdmin):
	list_display = ("user", "role", "created_at", "updated_at")
	list_filter = ("role",)
	search_fields = ("user__username", "user__email", "user__first_name", "user__last_name")
	readonly_fields = ("created_at", "updated_at", "personal_data_policy_accepted_at")
