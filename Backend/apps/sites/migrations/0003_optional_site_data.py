import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    """Sites can be loaded with incomplete public data (shown as "Sin dato")."""

    dependencies = [
        ("sites", "0002_contractor_optional_tax_id"),
    ]

    operations = [
        migrations.AlterField(
            model_name="constructionsite",
            name="budget",
            field=models.DecimalField(blank=True, decimal_places=2, max_digits=15, null=True),
        ),
        migrations.AlterField(
            model_name="constructionsite",
            name="contractual_end_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="constructionsite",
            name="estimated_end_date",
            field=models.DateField(blank=True, null=True),
        ),
        migrations.AlterField(
            model_name="constructionsite",
            name="physical_progress",
            field=models.DecimalField(blank=True, decimal_places=2, default=0, max_digits=5, null=True),
        ),
        migrations.AlterField(
            model_name="constructionsite",
            name="contractor",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="sites",
                to="sites.contractor",
            ),
        ),
        migrations.AlterField(
            model_name="publicentity",
            name="address",
            field=models.CharField(blank=True, max_length=255),
        ),
        migrations.AlterField(
            model_name="publicentity",
            name="petition_email",
            field=models.EmailField(blank=True, max_length=254),
        ),
    ]
