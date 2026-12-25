from decimal import Decimal

from rest_framework import serializers

from apps.sites.models import ConstructionSite, Locality, PublicEntity

from .models import SyncRun, UpdateProposal

# Approximate limits of Bogotá (the same ones the frontend and the admin use)
LAT_RANGE = (Decimal("3.7"), Decimal("4.9"))
LNG_RANGE = (Decimal("-74.5"), Decimal("-73.9"))


class ProposalSerializer(serializers.ModelSerializer):
    construction_site = serializers.SerializerMethodField()
    reviewed_by_name = serializers.SerializerMethodField()

    class Meta:
        model = UpdateProposal
        fields = [
            "id", "kind", "status", "construction_site", "payload", "previous",
            "source_name", "source_url", "source_tier", "source_date", "evidence", "external_id",
            "created_at", "reviewed_at", "reviewed_by_name", "review_note",
        ]

    def get_construction_site(self, proposal):
        site = proposal.construction_site
        return {"id": site.pk, "name": site.name, "status": site.status} if site else None

    def get_reviewed_by_name(self, proposal):
        user = proposal.reviewed_by
        return (user.get_full_name() or user.get_username()) if user else None


class ApproveSerializer(serializers.Serializer):
    """What the administrator adds when approving. The fields of a new site are required for NEW_SITE
    (checked by services.apply_proposal, which also checks the business rules)."""

    note = serializers.CharField(required=False, allow_blank=True, default="")
    estimated_end_date = serializers.DateField(required=False, allow_null=True)
    name = serializers.CharField(required=False, allow_blank=True, max_length=200)
    description = serializers.CharField(required=False, allow_blank=True)
    type = serializers.ChoiceField(required=False, choices=ConstructionSite.Type.choices)
    locality = serializers.PrimaryKeyRelatedField(required=False, queryset=Locality.objects.all())
    responsible_entity = serializers.PrimaryKeyRelatedField(required=False, queryset=PublicEntity.objects.all())
    latitude = serializers.DecimalField(required=False, max_digits=9, decimal_places=6, min_value=LAT_RANGE[0], max_value=LAT_RANGE[1])
    longitude = serializers.DecimalField(required=False, max_digits=9, decimal_places=6, min_value=LNG_RANGE[0], max_value=LNG_RANGE[1])


class RejectSerializer(serializers.Serializer):
    note = serializers.CharField(required=False, allow_blank=True, default="")


class SyncRunSerializer(serializers.ModelSerializer):
    class Meta:
        model = SyncRun
        fields = ["id", "started_at", "finished_at", "status", "discovery", "summary"]
