"""Serializers for the sites module (read endpoints).

They adapt the Django models to the JSON the frontend receives (Adapter pattern).
Each endpoint uses the lightest serializer that covers its needs.
"""
from rest_framework import serializers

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

    class Meta:
        model = ConstructionSite
        fields = [
            "id", "name", "description", "type", "status",
            "geometry_kind", "geometry",
            "budget", "start_date", "contractual_end_date", "estimated_end_date",
            "physical_progress",
            "data_source", "last_data_update",
            "locality", "contractor", "responsible_entity",
            "milestones", "images", "active_road_closures",
        ]
