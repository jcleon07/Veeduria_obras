from django.apps import AppConfig


class DatasyncConfig(AppConfig):
    """Collects and updates construction site data from external sources (scraper).

    Reads from official sources first (SECOP II, IDU, bogota.gov.co), then trusted ones
    (Cámara de Comercio de Bogotá) and the press as a last resort. Every write goes through
    sites.services, so the business rules (BR-15, BR-22...) still apply.
    """

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.datasync"
    verbose_name = "Actualización automática de obras"
