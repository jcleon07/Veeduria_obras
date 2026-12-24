"""Review of the changes found by the synchronization (Django admin).

- "Cambios propuestos": the administrator approves or discards each change. A new site needs its
  location (locality, latitude and longitude), because SECOP II does not publish it.
- "Fuentes de las obras": the SECOP II contracts and pages that are checked for each site.
- "Ejecuciones": the log of every run.
"""
import json

from django import forms
from django.contrib import admin, messages
from django.core.exceptions import ValidationError
from django.utils.html import format_html

from apps.sites.models import ConstructionSite, Locality, PublicEntity

from . import services
from .models import SourceLink, SyncRun, UpdateProposal

# Approximate limits of Bogotá (the same ones the frontend uses)
LAT_RANGE = (3.7, 4.9)
LNG_RANGE = (-74.5, -73.9)


def _errors_text(error: ValidationError) -> str:
    if hasattr(error, "message_dict"):
        return "; ".join(f"{field}: {' '.join(msgs)}" for field, msgs in error.message_dict.items())
    return "; ".join(error.messages)


class ProposalReviewForm(forms.ModelForm):
    DECISIONS = [("", "Dejar pendiente"), ("approve", "Aprobar y aplicar"), ("reject", "Descartar")]

    decision = forms.ChoiceField(choices=DECISIONS, required=False, label="Decisión")
    estimated_end_date = forms.DateField(
        required=False, label="Fecha estimada de entrega",
        help_text="Avance: se usa esta fecha si la propuesta no trae una o si quieres corregirla.",
        widget=forms.DateInput(attrs={"type": "date"}),
    )
    # Only for new sites
    name = forms.CharField(required=False, max_length=200, label="Nombre de la obra")
    type = forms.ChoiceField(required=False, choices=[("", "---------")] + list(ConstructionSite.Type.choices), label="Tipo")
    locality = forms.ModelChoiceField(required=False, queryset=Locality.objects.all(), label="Localidad")
    responsible_entity = forms.ModelChoiceField(required=False, queryset=PublicEntity.objects.all(), label="Entidad responsable")
    latitude = forms.DecimalField(required=False, max_digits=9, decimal_places=6, min_value=LAT_RANGE[0], max_value=LAT_RANGE[1], label="Latitud")
    longitude = forms.DecimalField(required=False, max_digits=9, decimal_places=6, min_value=LNG_RANGE[0], max_value=LNG_RANGE[1], label="Longitud")

    class Meta:
        model = UpdateProposal
        fields = ["review_note"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        proposal = self.instance
        if proposal.kind == UpdateProposal.Kind.NEW_SITE and not self.is_bound:
            self.fields["name"].initial = (proposal.payload.get("object") or "")[:200]
            entity = PublicEntity.objects.filter(name__iexact=proposal.payload.get("entity_name", "")).first()
            self.fields["responsible_entity"].initial = entity
        if proposal.kind == UpdateProposal.Kind.PROGRESS and not self.is_bound:
            self.fields["estimated_end_date"].initial = proposal.payload.get("estimated_end_date")

    def clean(self):
        data = super().clean()
        if self.instance.status != UpdateProposal.Status.PENDING and data.get("decision"):
            raise ValidationError("Este cambio ya fue revisado.")
        if data.get("decision") == "approve" and self.instance.kind == UpdateProposal.Kind.NEW_SITE:
            for field in ("name", "type", "locality", "responsible_entity", "latitude", "longitude"):
                if data.get(field) in (None, ""):
                    self.add_error(field, "Obligatorio para crear la obra.")
        return data


@admin.register(UpdateProposal)
class UpdateProposalAdmin(admin.ModelAdmin):
    form = ProposalReviewForm
    list_display = ("created_at", "kind", "site_or_contract", "summary", "source_name", "source_tier", "status")
    list_filter = ("status", "kind", "source_tier")
    search_fields = ("construction_site__name", "external_id", "evidence", "source_name")
    date_hierarchy = "created_at"
    actions = ["approve_selected", "reject_selected"]
    readonly_fields = (
        "kind", "status", "construction_site", "proposed_values", "previous_values", "source_link",
        "source_tier", "source_date", "evidence", "external_id", "run", "created_at", "reviewed_by", "reviewed_at",
    )
    fieldsets = (
        ("Cambio", {"fields": ("kind", "status", "construction_site", "proposed_values", "previous_values")}),
        ("Fuente", {"fields": ("source_link", "source_tier", "source_date", "evidence", "external_id", "run", "created_at")}),
        ("Revisión", {"fields": ("decision", "estimated_end_date", "review_note", "reviewed_by", "reviewed_at")}),
        ("Solo obra nueva: datos que SECOP II no tiene", {
            "classes": ("collapse",),
            "fields": ("name", "type", "locality", "responsible_entity", "latitude", "longitude"),
        }),
    )

    def has_add_permission(self, request):
        return False    # proposals only come from the synchronization

    @admin.display(description="Obra / contrato")
    def site_or_contract(self, obj):
        return obj.construction_site or obj.external_id

    @admin.display(description="Cambio")
    def summary(self, obj):
        if obj.kind == UpdateProposal.Kind.PROGRESS:
            return f"{obj.previous.get('physical_progress')} % → {obj.payload.get('physical_progress')} %"
        if obj.kind == UpdateProposal.Kind.NEW_SITE:
            return (obj.payload.get("object") or "")[:80]
        return ", ".join(obj.payload)

    @admin.display(description="Valores propuestos")
    def proposed_values(self, obj):
        return format_html("<pre>{}</pre>", json.dumps(obj.payload, ensure_ascii=False, indent=2))

    @admin.display(description="Valores anteriores")
    def previous_values(self, obj):
        return format_html("<pre>{}</pre>", json.dumps(obj.previous, ensure_ascii=False, indent=2))

    @admin.display(description="Fuente")
    def source_link(self, obj):
        return format_html('<a href="{}" target="_blank" rel="noopener">{}</a>', obj.source_url, obj.source_name)

    def save_model(self, request, obj, form, change):
        decision = form.cleaned_data.get("decision")
        note = form.cleaned_data.get("review_note", "")
        if not decision:
            obj.save(update_fields=["review_note"])
            return
        try:
            if decision == "reject":
                services.reject_proposal(obj, admin=request.user, note=note)
                messages.success(request, "Cambio descartado.")
            else:
                overrides = {key: form.cleaned_data.get(key) for key in (
                    "estimated_end_date", "name", "type", "locality", "responsible_entity", "latitude", "longitude",
                )}
                overrides["note"] = note
                services.apply_proposal(obj, admin=request.user, overrides=overrides)
                messages.success(request, "Cambio aplicado a la obra.")
        except ValidationError as error:
            obj.refresh_from_db()
            messages.error(request, f"No se aplicó: {_errors_text(error)}")

    @admin.action(description="Aprobar y aplicar (avance y datos de contrato)")
    def approve_selected(self, request, queryset):
        applied, failed = 0, []
        for proposal in queryset.filter(status=UpdateProposal.Status.PENDING).exclude(kind=UpdateProposal.Kind.NEW_SITE):
            try:
                services.apply_proposal(proposal, admin=request.user)
                applied += 1
            except ValidationError as error:
                failed.append(f"{proposal}: {_errors_text(error)}")
        if applied:
            messages.success(request, f"{applied} cambio(s) aplicados.")
        for text in failed:
            messages.error(request, text)
        if queryset.filter(kind=UpdateProposal.Kind.NEW_SITE, status=UpdateProposal.Status.PENDING).exists():
            messages.warning(request, "Las obras nuevas se aprueban una por una, porque necesitan su ubicación.")

    @admin.action(description="Descartar")
    def reject_selected(self, request, queryset):
        count = 0
        for proposal in queryset.filter(status=UpdateProposal.Status.PENDING):
            services.reject_proposal(proposal, admin=request.user)
            count += 1
        messages.success(request, f"{count} cambio(s) descartados.")


@admin.register(SourceLink)
class SourceLinkAdmin(admin.ModelAdmin):
    list_display = ("construction_site", "kind", "value", "match_text", "is_active", "last_checked_at", "has_error")
    list_filter = ("kind", "is_active")
    list_editable = ("is_active",)
    search_fields = ("construction_site__name", "value")
    autocomplete_fields = ("construction_site",)
    readonly_fields = ("last_checked_at", "last_error")

    @admin.display(boolean=True, description="Error")
    def has_error(self, obj):
        return bool(obj.last_error)


@admin.register(SyncRun)
class SyncRunAdmin(admin.ModelAdmin):
    list_display = ("started_at", "finished_at", "status", "discovery", "summary")
    list_filter = ("status",)
    readonly_fields = ("started_at", "finished_at", "status", "discovery", "summary", "log")

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False
