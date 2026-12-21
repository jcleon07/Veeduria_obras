from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("sites", "0001_initial"),
    ]

    operations = [
        migrations.AlterField(
            model_name="contractor",
            name="tax_id",
            field=models.CharField(blank=True, max_length=20, null=True, unique=True),
        ),
    ]
