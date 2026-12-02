from django import forms
from django.contrib import admin
from django.utils import timezone
from django.utils.html import format_html

from . import services
from .selectors import is_site_active
from .models import (
    ConstructionSite,
    Contractor,
    Locality,
    Milestone,
    ProgressRecord,
    PublicEntity,
    RoadClosure,
    SiteImage,
)

# The admin writes through Django's ModelForms, so the business rules that the
# database cannot enforce are checked in each form's clean() with the same
# validators the services use. That way an invalid value shows up as a form
# error instead of a 500 page.


# ---------------------------------------------------------------------------
# Catalogs
# ---------------------------------------------------------------------------

@admin.register(Locality)
class LocalityAdmin(admin.ModelAdmin):
    list_display = ("code", "name")
    search_fields = ("name", "code")
    ordering = ("code",)


@admin.register(Contractor)
class ContractorAdmin(admin.ModelAdmin):
    list_display = ("name", "tax_id")
    search_fields = ("name", "tax_id")


@admin.register(PublicEntity)
class PublicEntityAdmin(admin.ModelAdmin):
    list_display = ("acronym", "name", "petition_email")
    search_fields = ("acronym", "name")


# ---------------------------------------------------------------------------
# Forms with business-rule validation
# ---------------------------------------------------------------------------

class ConstructionSiteForm(forms.ModelForm):
    class Meta:
        model = ConstructionSite
        fields = "__all__"

    def clean(self):
        data = super().clean()
        if data.get("geometry_kind") and "geometry" in data:
            services.validate_site_rules(
                status=data.get("status"),
                start_date=data.get("start_date"),
                geometry_kind=data["geometry_kind"],
                geometry=data["geometry"],
            )
        return data


class MilestoneForm(forms.ModelForm):
    class Meta:
        model = Milestone
        fields = ("name", "planned_date", "actual_date")

    def clean(self):
        data = super().clean()
        services.validate_completion_date(data.get("actual_date"))  # BR-23
        return data


class RoadClosureForm(forms.ModelForm):
    class Meta:
        model = RoadClosure
        fields = ("road_section_kind", "road_section", "description", "start_date", "end_date")

    def clean(self):
        data = super().clean()
        if data.get("road_section_kind") and "road_section" in data:
            services.validate_road_section(
                road_section_kind=data["road_section_kind"],
                road_section=data["road_section"],
            )
        return data


class SiteImageForm(forms.ModelForm):
    class Meta:
        model = SiteImage
        fields = ("image", "caption")

    def clean(self):
        data = super().clean()
        if "image" in self.changed_data:  # only check new uploads
            services.validate_image(data.get("image"))
        return data


class ProgressRecordForm(forms.ModelForm):
    class Meta:
        model = ProgressRecord
        fields = ("construction_site", "physical_progress", "estimated_end_date")

    def clean(self):
        data = super().clean()
        site = data.get("construction_site")
        if site and data.get("physical_progress") is not None and data.get("estimated_end_date"):
            # Not lower than the current progress, not on finished/suspended sites,
            # between 0 and 100, estimated end not before the start date.
            services.validate_new_progress(
                site=site,
                progress=data["physical_progress"],
                estimated_end_date=data["estimated_end_date"],
            )
        return data


# ---------------------------------------------------------------------------
# Inlines shown inside a construction site
# ---------------------------------------------------------------------------

class ProgressRecordInline(admin.TabularInline):
    """Read-only history (BR-22). New progress is added from ProgressRecordAdmin."""
    model = ProgressRecord
    extra = 0
    can_delete = False
    fields = ("recorded_at", "physical_progress", "estimated_end_date", "registered_by")
    readonly_fields = fields

    def has_add_permission(self, request, obj=None):
        return False


class MilestoneInline(admin.TabularInline):
    model = Milestone
    form = MilestoneForm
    extra = 0


class RoadClosureInline(admin.TabularInline):
    model = RoadClosure
    form = RoadClosureForm
    extra = 0


class SiteImageInline(admin.TabularInline):
    model = SiteImage
    form = SiteImageForm
    extra = 0
    fields = ("image", "preview", "caption", "uploaded_at")
    readonly_fields = ("preview", "uploaded_at")

    @admin.display(description="Preview")
    def preview(self, obj):
        if obj.pk and obj.image:
            return format_html('<img src="{}" style="height:60px">', obj.image.url)
        return "—"


# ---------------------------------------------------------------------------
# Construction site
# ---------------------------------------------------------------------------

@admin.register(ConstructionSite)
class ConstructionSiteAdmin(admin.ModelAdmin):
    form = ConstructionSiteForm
    list_display = (
        "name", "type", "status", "locality", "physical_progress", "is_active", "last_data_update",
    )
    list_filter = ("status", "type", "locality")
    search_fields = ("name", "description")
    list_select_related = ("locality",)
    autocomplete_fields = ("locality", "contractor", "responsible_entity")
    inlines = [MilestoneInline, RoadClosureInline, SiteImageInline, ProgressRecordInline]

    fieldsets = (
        ("General", {"fields": ("name", "description", "type", "status")}),
        ("Location", {"fields": ("locality", "geometry_kind", "geometry")}),
        ("Budget and schedule", {"fields": (
            "budget", "start_date", "contractual_end_date", "estimated_end_date", "physical_progress",
        )}),
        ("Responsible parties", {"fields": ("contractor", "responsible_entity")}),
        ("Data traceability", {"fields": ("data_source", "last_data_update")}),
    )

    @admin.display(boolean=True, description="Active (BR-15)")
    def is_active(self, obj):
        return is_site_active(obj)

    def get_readonly_fields(self, request, obj=None):
        # Progress always comes from ProgressRecord (BR-22) and last_data_update is
        # set automatically (BR-21). Once the site exists, the estimated end date is
        # also updated only by registering progress.
        if obj:
            return ("physical_progress", "estimated_end_date", "last_data_update")
        return ("physical_progress", "last_data_update")

    def save_model(self, request, obj, form, change):
        obj.last_data_update = timezone.localdate()  # BR-21
        super().save_model(request, obj, form, change)

    def save_formset(self, request, form, formset, change):
        # Deleted images go through the service so their files are removed too.
        instances = formset.save(commit=False)
        for obj in formset.deleted_objects:
            if isinstance(obj, SiteImage):
                services.delete_site_image(site_image=obj)
            else:
                obj.delete()
        for instance in instances:
            instance.save()
        formset.save_m2m()

    def delete_model(self, request, obj):
        services.delete_site(site=obj)  # BR-25, also removes image files

    def delete_queryset(self, request, queryset):
        for site in queryset:
            services.delete_site(site=site)


# ---------------------------------------------------------------------------
# Progress records: insert-only (BR-22)
# ---------------------------------------------------------------------------

@admin.register(ProgressRecord)
class ProgressRecordAdmin(admin.ModelAdmin):
    form = ProgressRecordForm
    list_display = ("construction_site", "physical_progress", "estimated_end_date", "recorded_at", "registered_by")
    list_filter = ("construction_site__locality",)
    search_fields = ("construction_site__name",)
    autocomplete_fields = ("construction_site",)
    fields = ("construction_site", "physical_progress", "estimated_end_date")

    def has_change_permission(self, request, obj=None):
        return False  # history is immutable

    def has_delete_permission(self, request, obj=None):
        return False

    def save_model(self, request, obj, form, change):
        # The form already validated the rules; the service writes the record,
        # updates the site and activates it if it was planned.
        record = services.register_progress(
            site=obj.construction_site,
            progress=obj.physical_progress,
            estimated_end_date=obj.estimated_end_date,
            admin=request.user,
        )
        obj.pk = record.pk
        obj.recorded_at = record.recorded_at
        obj.registered_by = record.registered_by
