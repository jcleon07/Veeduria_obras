from django.conf import settings
from django.db import migrations


def name_existing_superusers(apps, schema_editor):
    """Superusers created with createsuperuser before this change have no first or last name:
    give them their username as first name (new ones get it in services.ensure_account_profile)."""
    app_label, model_name = settings.AUTH_USER_MODEL.split(".")
    User = apps.get_model(app_label, model_name)
    for user in User.objects.filter(is_superuser=True, first_name="", last_name=""):
        user.first_name = user.username[:150]
        user.save(update_fields=["first_name"])


class Migration(migrations.Migration):

    dependencies = [
        ("accounts", "0002_role_check_reset_codes_profiles"),
    ]

    operations = [
        migrations.RunPython(name_existing_superusers, migrations.RunPython.noop),
    ]
