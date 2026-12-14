"""Serializers for the sites module (read and write endpoints).

They adapt the Django models to the JSON the frontend receives (Adapter pattern).
Each endpoint uses the lightest serializer that covers its needs.
"""
from rest_framework import serializers

from .models import (
    ConstructionSite,
    GeometryKind,
    Contractor,
    Locality,
    Milestone,
    ProgressRecord,
    PublicEntity,
    RoadClosure,
    SiteImage,
)


def _as_number(value):
    """Decimal -> float for JSON (None stays None)."""
    return None if value is None else float(value)


# ---------------------------------------------------------------------------
# Catalogs
# ---------------------------------------------------------------------------

class LocalitySerializer(serializers.ModelSerializer):
    class Meta:
        model = Locality
        fields = ["id", "name", "code"]


class LocalityWithCountSerializer(LocalitySerializer):
    site_count = serializers.IntegerField(read_only=True)

    class Meta(LocalitySerializer.Meta):
        fields = LocalitySerializer.Meta.fields + ["site_count"]


class LocalityStatusCountSerializer(LocalitySerializer):
    """Locality with its number of sites per status, for the administrator dashboard.

    Works on selectors.count_sites_by_locality_and_status(). counts always has every status,
    keyed by the same values the API uses for status (PLANNED, IN_PROGRESS...).
    """
    counts = serializers.SerializerMethodField()
    total = serializers.IntegerField(read_only=True)

    class Meta(LocalitySerializer.Meta):
        fields = LocalitySerializer.Meta.fields + ["counts", "total"]

    def get_counts(self, obj):
        return {value: getattr(obj, f"count_{value.lower()}") for value in ConstructionSite.Status.values}


class ContractorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Contractor
        fields = ["id", "name", "tax_id"]


class PublicEntitySerializer(serializers.ModelSerializer):
    class Meta:
        model = PublicEntity
        fields = ["id", "name", "acronym", "address", "petition_email", "petition_url"]


# ---------------------------------------------------------------------------
# Related data of a site
# ---------------------------------------------------------------------------

class ProgressRecordSerializer(serializers.ModelSerializer):
    # registered_by is left out on purpose: the public API does not expose who registered it.
    physical_progress = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, read_only=True
    )

    class Meta:
        model = ProgressRecord
        fields = ["id", "recorded_at", "physical_progress", "estimated_end_date"]


class MilestoneSerializer(serializers.ModelSerializer):
    is_completed = serializers.BooleanField(read_only=True)

    class Meta:
        model = Milestone
        fields = ["id", "name", "planned_date", "actual_date", "is_completed"]


class RoadClosureSerializer(serializers.ModelSerializer):
    class Meta:
        model = RoadClosure
        fields = ["id", "road_section_kind", "road_section", "description", "start_date", "end_date"]


class ActiveRoadClosureSerializer(RoadClosureSerializer):
    """Closure plus the site it belongs to, for the map layer of active closures."""
    construction_site = serializers.SerializerMethodField()

    class Meta(RoadClosureSerializer.Meta):
        fields = RoadClosureSerializer.Meta.fields + ["construction_site"]

    def get_construction_site(self, obj):
        return {"id": obj.construction_site_id, "name": obj.construction_site.name}


class SiteImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteImage
        fields = ["id", "image", "caption", "uploaded_at"]


# ---------------------------------------------------------------------------
# Construction sites
# ---------------------------------------------------------------------------

class SiteListSerializer(serializers.ModelSerializer):
    """Compact representation for the paginated list."""
    locality = LocalitySerializer(read_only=True)
    physical_progress = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, read_only=True
    )

    class Meta:
        model = ConstructionSite
        fields = [
            "id", "name", "type", "status", "locality",
            "physical_progress", "start_date", "estimated_end_date",
        ]


class SiteMapSerializer(serializers.Serializer):
    """Works on the dicts returned by selectors.list_sites_for_map() (.values())."""
    id = serializers.IntegerField()
    name = serializers.CharField()
    type = serializers.CharField()
    status = serializers.CharField()
    geometry_kind = serializers.CharField()
    geometry = serializers.JSONField()
    physical_progress = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False
    )


class SiteDetailSerializer(serializers.ModelSerializer):
    """Full site with its catalogs and related data (prefetched by the selector)."""
    locality = LocalitySerializer(read_only=True)
    contractor = ContractorSerializer(read_only=True)
    responsible_entity = PublicEntitySerializer(read_only=True)
    milestones = MilestoneSerializer(many=True, read_only=True)
    images = SiteImageSerializer(many=True, read_only=True)
    # The selector prefetches only the closures in force (BR-24) into road_closures.
    active_road_closures = RoadClosureSerializer(source="road_closures", many=True, read_only=True)
    budget = serializers.DecimalField(
        max_digits=15, decimal_places=2, coerce_to_string=False, read_only=True
    )
    physical_progress = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, read_only=True
    )
    planned_progress = serializers.SerializerMethodField()
    performance_index = serializers.SerializerMethodField()

    class Meta:
        model = ConstructionSite
        fields = [
            "id", "name", "description", "type", "status",
            "geometry_kind", "geometry",
            "budget", "start_date", "contractual_end_date", "estimated_end_date",
            "physical_progress", "planned_progress", "performance_index",
            "data_source", "last_data_update",
            "locality", "contractor", "responsible_entity",
            "milestones", "images", "active_road_closures",
        ]

    def get_planned_progress(self, obj):
        return _as_number(obj.planned_progress())

    def get_performance_index(self, obj):
        return _as_number(obj.performance_index())


class SiteComparisonSerializer(serializers.ModelSerializer):
    """Side-by-side comparison of sites (registered users only), with the BR-20 index."""
    locality = LocalitySerializer(read_only=True)
    contractor = ContractorSerializer(read_only=True)
    responsible_entity = PublicEntitySerializer(read_only=True)
    budget = serializers.DecimalField(
        max_digits=15, decimal_places=2, coerce_to_string=False, read_only=True
    )
    physical_progress = serializers.DecimalField(
        max_digits=5, decimal_places=2, coerce_to_string=False, read_only=True
    )
    planned_progress = serializers.SerializerMethodField()
    performance_index = serializers.SerializerMethodField()

    class Meta:
        model = ConstructionSite
        fields = [
            "id", "name", "type", "status",
            "locality", "contractor", "responsible_entity",
            "budget", "start_date", "contractual_end_date", "estimated_end_date",
            "physical_progress", "planned_progress", "performance_index",
            "last_data_update",
        ]

    def get_planned_progress(self, obj):
        return _as_number(obj.planned_progress())

    def get_performance_index(self, obj):
        return _as_number(obj.performance_index())


# ---------------------------------------------------------------------------
# Input serializers for the administrator's writes.
# They only check types and formats; the business rules live in services.py.
# ---------------------------------------------------------------------------

SITE_WRITE_FIELDS = [
    "name", "description", "type", "status",
    "geometry_kind", "geometry",
    "budget", "start_date", "contractual_end_date",
    "locality", "contractor", "responsible_entity",
    "data_source",
]


class SiteCreateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ConstructionSite
        fields = SITE_WRITE_FIELDS + ["estimated_end_date"]


class SiteUpdateSerializer(serializers.ModelSerializer):
    """estimated_end_date and physical_progress change only by registering progress (BR-22)."""

    class Meta:
        model = ConstructionSite
        fields = SITE_WRITE_FIELDS


class ProgressCreateSerializer(serializers.Serializer):
    physical_progress = serializers.DecimalField(max_digits=5, decimal_places=2)
    estimated_end_date = serializers.DateField()


class MilestoneCreateSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=200)
    planned_date = serializers.DateField()
    actual_date = serializers.DateField(required=False, allow_null=True)


class MilestoneCompleteSerializer(serializers.Serializer):
    actual_date = serializers.DateField(required=False, allow_null=True)


class RoadClosureCreateSerializer(serializers.Serializer):
    road_section_kind = serializers.ChoiceField(choices=GeometryKind.choices)
    road_section = serializers.JSONField()
    description = serializers.CharField()
    start_date = serializers.DateField()
    end_date = serializers.DateField(required=False, allow_null=True)


class RoadClosureEndSerializer(serializers.Serializer):
    end_date = serializers.DateField(required=False, allow_null=True)


class SiteImageCreateSerializer(serializers.Serializer):
    image = serializers.FileField()  # extension, size and content are checked by services.validate_image
    caption = serializers.CharField(max_length=255, required=False, allow_null=True, allow_blank=True)
