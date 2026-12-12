"""Import of real construction sites from a GeoJSON file (Adapter pattern).

The team builds the file from public sources (IDU project viewer, SECOP contracts...)
and records that source in each feature's data_source (BR-21). SiteFeatureAdapter
translates one GeoJSON feature into the arguments of services.create_site() /
update_site(); the load_sites command only walks the file and reports.

Expected format: a FeatureCollection whose features have a Point or LineString
geometry ([longitude, latitude]) and these properties:

    name                    required  unique name; used to find the site on later loads
    description             required
    type                    required  ROAD | BUILDING
    status                  required  PLANNED | IN_PROGRESS | SUSPENDED | FINISHED
    budget                  required  number, COP
    start_date              optional  YYYY-MM-DD (required unless PLANNED)
    contractual_end_date    required  YYYY-MM-DD
    estimated_end_date      required  YYYY-MM-DD
    physical_progress       optional  0-100, default 0 (100 requires FINISHED)
    locality                required  name or code of one of the 20 localities
    contractor_name         required
    contractor_tax_id       optional  NIT; empty if unknown (SECOP does not publish it for consortia)
    entity_acronym          required  e.g. IDU
    entity_name             required when the entity is new
    entity_address          required when the entity is new
    entity_petition_email   required when the entity is new
    entity_petition_url     optional
    data_source             required  where the data comes from (BR-21)
    last_data_update        optional  YYYY-MM-DD, default today
"""
import unicodedata
from dataclasses import dataclass, field
from datetime import date
from decimal import Decimal, InvalidOperation

from django.core.exceptions import ValidationError
from django.utils import timezone

from .models import ConstructionSite, Contractor, GeometryKind, Locality, PublicEntity

GEOMETRY_KIND_BY_TYPE = {"Point": GeometryKind.POINT, "LineString": GeometryKind.LINE}

REQUIRED_PROPERTIES = [
    "name", "description", "type", "status", "budget",
    "contractual_end_date", "estimated_end_date", "locality",
    "contractor_name", "entity_acronym", "data_source",
]


def _normalize(text):
    """Lowercase without accents, to match 'Usaquen' with 'Usaquén'."""
    text = unicodedata.normalize("NFKD", str(text).strip().lower())
    return "".join(char for char in text if not unicodedata.combining(char))


def _parse_date(value, name):
    if value in (None, ""):
        return None
    try:
        return date.fromisoformat(str(value))
    except ValueError:
        raise ValidationError({name: f"Use the YYYY-MM-DD format (got {value!r})."})


def _parse_decimal(value, name):
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError):
        raise ValidationError({name: f"Must be a number (got {value!r})."})


@dataclass
class SiteImportData:
    """What the adapter extracts from one feature."""
    site_fields: dict
    data_source: str
    physical_progress: Decimal
    last_data_update: date
    contractor: dict = field(default_factory=dict)
    entity: dict = field(default_factory=dict)


class SiteFeatureAdapter:
    """Translates a GeoJSON feature into DistriMaps' model fields."""

    def __init__(self, feature):
        self.feature = feature or {}
        self.properties = self.feature.get("properties") or {}

    def adapt(self) -> SiteImportData:
        props = self.properties
        missing = [name for name in REQUIRED_PROPERTIES if props.get(name) in (None, "")]
        if missing:
            raise ValidationError({name: "This property is required." for name in missing})

        geometry = self.feature.get("geometry") or {}
        kind = GEOMETRY_KIND_BY_TYPE.get(geometry.get("type"))
        if kind is None:
            raise ValidationError(
                {"geometry": f"Only Point and LineString are supported (got {geometry.get('type')!r})."}
            )

        progress = _parse_decimal(props.get("physical_progress", 0) or 0, "physical_progress")
        if not Decimal("0") <= progress <= Decimal("100"):
            raise ValidationError({"physical_progress": "Must be between 0 and 100."})
        if progress == Decimal("100") and props["status"] != ConstructionSite.Status.FINISHED:
            raise ValidationError({"status": "A site at 100% must be FINISHED."})

        site_fields = {
            "name": str(props["name"]).strip(),
            "description": str(props["description"]).strip(),
            "type": props["type"],
            "status": props["status"],
            "geometry_kind": kind,
            "geometry": {"type": geometry["type"], "coordinates": geometry.get("coordinates")},
            "budget": _parse_decimal(props["budget"], "budget"),
            "start_date": _parse_date(props.get("start_date"), "start_date"),
            "contractual_end_date": _parse_date(props["contractual_end_date"], "contractual_end_date"),
            "estimated_end_date": _parse_date(props["estimated_end_date"], "estimated_end_date"),
            "locality": self._find_locality(props["locality"]),
        }
        return SiteImportData(
            site_fields=site_fields,
            data_source=str(props["data_source"]).strip(),
            physical_progress=progress,
            last_data_update=_parse_date(props.get("last_data_update"), "last_data_update") or timezone.localdate(),
            contractor={
                "name": str(props["contractor_name"]).strip(),
                "tax_id": str(props.get("contractor_tax_id") or "").strip() or None,
            },
            entity={
                "acronym": str(props["entity_acronym"]).strip(),
                "name": props.get("entity_name"),
                "address": props.get("entity_address"),
                "petition_email": props.get("entity_petition_email"),
                "petition_url": props.get("entity_petition_url") or None,
            },
        )

    @staticmethod
    def _find_locality(value):
        wanted = _normalize(value)
        for locality in Locality.objects.all():
            if wanted in (_normalize(locality.name), _normalize(locality.code)):
                return locality
        raise ValidationError(
            {"locality": f"Unknown locality {value!r}. Run load_localities and use a name or code."}
        )


def get_or_create_contractor(data):
    """Find the contractor by NIT or, when the file has none, by name.

    A contractor first loaded without NIT gets it when a later file brings it.
    """
    name, tax_id = data["name"], data["tax_id"]
    if tax_id:
        contractor = Contractor.objects.filter(tax_id=tax_id).first()
        if contractor is None:
            contractor = Contractor.objects.filter(tax_id__isnull=True, name__iexact=name).first()
            if contractor is not None:
                contractor.tax_id = tax_id
                contractor.full_clean()
                contractor.save(update_fields=["tax_id"])
    else:
        contractor = Contractor.objects.filter(name__iexact=name).first()
    if contractor is None:
        contractor = Contractor(name=name, tax_id=tax_id)
        contractor.full_clean()
        contractor.save()
    return contractor


def get_or_create_entity(data):
    entity = PublicEntity.objects.filter(acronym=data["acronym"]).first()
    if entity is not None:
        return entity
    missing = [key for key in ("name", "address", "petition_email") if not data.get(key)]
    if missing:
        raise ValidationError(
            {f"entity_{key}": "Required because this entity does not exist yet." for key in missing}
        )
    entity = PublicEntity(**data)
    entity.full_clean()
    entity.save()
    return entity
