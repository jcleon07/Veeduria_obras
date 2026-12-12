from django.conf import settings
from django.db import models
from django.db.models import Q


class AccountProfile(models.Model):
    class Role(models.TextChoices):
        CITIZEN = "citizen", "Ciudadano registrado"
        ADMINISTRATOR = "administrator", "Administrador"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="account_profile",
    )
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.CITIZEN,
    )
    profile_photo = models.ImageField(
        upload_to="accounts/profile_photos/",
        blank=True,
    )
    description = models.TextField(blank=True)
    personal_data_policy_accepted_at = models.DateTimeField(
        null=True,
        blank=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "perfil de cuenta"
        verbose_name_plural = "perfiles de cuenta"
        ordering = ("user__username",)
        constraints = [
            models.CheckConstraint(
                condition=Q(role__in=["citizen", "administrator"]),
                name="account_profile_role_valid",
            ),
        ]

    def __str__(self):
        return f"Perfil de {self.user.get_username()}"

    @property
    def is_administrator(self):
        return self.role == self.Role.ADMINISTRATOR


class PasswordResetCode(models.Model):
    """One-time code sent by email to recover a password (BR-13).

    Only a hash of the code is stored. A code stops working when it expires,
    when it reaches the maximum number of failed attempts, or once used_at is set
    (used, or replaced by a newer code).
    """

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="password_reset_codes",
    )
    code_hash = models.CharField(max_length=128)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    attempts = models.PositiveSmallIntegerField(default=0)
    used_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "código de recuperación"
        verbose_name_plural = "códigos de recuperación"
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=["user", "created_at"], name="reset_code_user_created_idx"),
        ]

    def __str__(self):
        return f"Código de recuperación de {self.user.get_username()}"
