from django.conf import settings
from django.db import models

from apps.sites.models import ConstructionSite


class SourceTier(models.IntegerChoices):
    """How much a source is trusted: the lower, the better."""

    OFFICIAL = 1, "Oficial"          # SECOP II, IDU, bogota.gov.co and other .gov.co sites
    TRUSTED = 2, "Confiable"         # Cámara de Comercio de Bogotá
    PRESS = 3, "Prensa"              # only when there is no official or trusted figure


class SyncRun(models.Model):
    """One execution of the synchronization (weekly, or by hand with sync_sites)."""

    class Status(models.TextChoices):
        RUNNING = "RUNNING", "En curso"
        SUCCESS = "SUCCESS", "Terminada"
        FAILED = "FAILED", "Fallida"

    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.RUNNING)
    discovery = models.BooleanField(default=True)   # also looked for new works in SECOP
    summary = models.JSONField(default=dict, blank=True)
    log = models.TextField(blank=True)

    class Meta:
        db_table = "datasync_run"
        ordering = ["-started_at"]
        verbose_name = "ejecución"
        verbose_name_plural = "ejecuciones"

    def __str__(self):
        return f"{self.started_at:%Y-%m-%d %H:%M} ({self.get_status_display()})"


class SourceLink(models.Model):
    """Where to look for the data of a site: a SECOP II contract or a web page."""

    class Kind(models.TextChoices):
        SECOP_CONTRACT = "SECOP_CONTRACT", "Contrato SECOP II"
        PAGE = "PAGE", "Página web"

    construction_site = models.ForeignKey(ConstructionSite, on_delete=models.CASCADE, related_name="source_links")
    kind = models.CharField(max_length=20, choices=Kind.choices)
    value = models.CharField(max_length=500, help_text="Número del contrato (p. ej. IDU-1771-2023) o URL de la página.")
    match_text = models.CharField(
        max_length=200, blank=True,
        help_text="Solo páginas con varias obras: texto que debe tener la frase del avance (p. ej. «Grupo 4»).",
    )
    is_active = models.BooleanField(default=True)
    last_checked_at = models.DateTimeField(null=True, blank=True)
    last_error = models.TextField(blank=True)

    class Meta:
        db_table = "datasync_source_link"
        ordering = ["construction_site__name", "kind"]
        constraints = [
            models.UniqueConstraint(fields=["construction_site", "kind", "value"], name="datasync_source_link_unique"),
        ]
        verbose_name = "fuente de una obra"
        verbose_name_plural = "fuentes de las obras"

    def __str__(self):
        return f"{self.construction_site} · {self.value}"


class UpdateProposal(models.Model):
    """A change found by the synchronization.

    - CONTRACT: contract data from SECOP II. Filling a missing value, a later end date or a higher
      value is applied automatically (AUTO_APPLIED); anything else waits for review.
    - PROGRESS: physical progress found on a page. Always waits for an administrator.
    - NEW_SITE: a SECOP II construction contract of a Bogotá entity that is not in DistriMaps yet.
      The administrator completes the location before creating the site.
    """

    class Kind(models.TextChoices):
        CONTRACT = "CONTRACT", "Datos del contrato"
        PROGRESS = "PROGRESS", "Avance físico"
        NEW_SITE = "NEW_SITE", "Obra nueva"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pendiente"
        APPLIED = "APPLIED", "Aprobada"
        AUTO_APPLIED = "AUTO_APPLIED", "Aplicada automáticamente"
        REJECTED = "REJECTED", "Descartada"
        SUPERSEDED = "SUPERSEDED", "Reemplazada por una más reciente"

    run = models.ForeignKey(SyncRun, on_delete=models.SET_NULL, null=True, blank=True, related_name="proposals")
    construction_site = models.ForeignKey(
        ConstructionSite, on_delete=models.CASCADE, null=True, blank=True, related_name="update_proposals",
    )
    kind = models.CharField(max_length=20, choices=Kind.choices)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payload = models.JSONField(default=dict, help_text="Valores propuestos.")
    previous = models.JSONField(default=dict, blank=True, help_text="Valores que tenía la obra.")
    source_name = models.CharField(max_length=200)
    source_url = models.URLField(max_length=500)
    source_tier = models.PositiveSmallIntegerField(choices=SourceTier.choices)
    source_date = models.DateField(null=True, blank=True, help_text="Fecha de publicación del dato, si la fuente la indica.")
    evidence = models.TextField(blank=True, help_text="Frase o registro de donde sale el dato.")
    external_id = models.CharField(max_length=120, blank=True, db_index=True)   # SECOP contract reference
    created_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="reviewed_proposals",
    )
    review_note = models.TextField(blank=True)

    class Meta:
        db_table = "datasync_update_proposal"
        ordering = ["-created_at"]
        indexes = [models.Index(fields=["status", "kind"])]
        verbose_name = "cambio propuesto"
        verbose_name_plural = "cambios propuestos"

    def __str__(self):
        target = self.construction_site or self.payload.get("reference", "")
        return f"{self.get_kind_display()} · {target}"
