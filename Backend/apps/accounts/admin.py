from django.contrib import admin

from .models import AccountProfile, PasswordResetCode


@admin.register(AccountProfile)
class AccountProfileAdmin(admin.ModelAdmin):
	list_display = ("user", "role", "created_at", "updated_at")
	list_filter = ("role",)
	search_fields = ("user__username", "user__email", "user__first_name", "user__last_name")
	readonly_fields = ("created_at", "updated_at", "personal_data_policy_accepted_at")


@admin.register(PasswordResetCode)
class PasswordResetCodeAdmin(admin.ModelAdmin):
	"""Read-only audit of recovery codes. The code itself is never shown (only its hash is stored)."""

	list_display = ("user", "created_at", "expires_at", "attempts", "used_at")
	search_fields = ("user__username", "user__email")
	fields = ("user", "created_at", "expires_at", "attempts", "used_at")
	readonly_fields = fields

	def has_add_permission(self, request):
		return False

	def has_change_permission(self, request, obj=None):
		return False
