"""SECOP II electronic contracts, through the open data API of datos.gov.co (official source).

Dataset jbjy-vk9h ("SECOP II - Contratos Electrónicos"), queried with SoQL.
"""
import unicodedata
from dataclasses import asdict, dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from django.conf import settings

from . import http

DATASET_URL = "https://www.datos.gov.co/resource/jbjy-vk9h.json"
SOURCE_NAME = "SECOP II (datos.gov.co)"

# A district construction contract: the entity must look like a Bogotá entity...
DISTRICT_ENTITY_KEYWORDS = (
    "DISTRITAL", "ALCALDIA LOCAL", "FONDO DE DESARROLLO LOCAL", "INSTITUTO DE DESARROLLO URBANO",
    "TRANSMILENIO", "EMPRESA METRO", "ACUEDUCTO", "RENOVACION Y DESARROLLO URBANO", "BOGOTA",
    "RECREACION Y DEPORTE", "SECRETARIA", "UNIDAD ADMINISTRATIVA ESPECIAL",
)
# ...and not a national or departmental one that just has its office in Bogotá
EXCLUDED_ENTITY_KEYWORDS = ("CUNDINAMARCA", "NACIONAL", "MINISTERIO", "INVIAS")


@dataclass
class ContractData:
    reference: str
    entity_name: str
    status: str
    object: str
    value: Decimal | None
    start_date: date | None
    end_date: date | None
    signed_at: date | None
    contractor_name: str
    contractor_tax_id: str
    url: str
    last_update: date | None

    def to_json(self) -> dict:
        """Plain values for a JSONField."""
        data = asdict(self)
        for key, value in data.items():
            if isinstance(value, (date, Decimal)):
                data[key] = str(value)
        return data


def _normalize(text: str) -> str:
    text = unicodedata.normalize("NFKD", text or "")
    return "".join(ch for ch in text if not unicodedata.combining(ch)).upper()


def _date(value) -> date | None:
    if not value:
        return None
    try:
        return datetime.fromisoformat(str(value)[:19]).date()
    except ValueError:
        return None


def _decimal(value) -> Decimal | None:
    try:
        number = Decimal(str(value))
    except (InvalidOperation, TypeError):
        return None
    return number if number > 0 else None


def _text(value) -> str:
    text = str(value or "").strip()
    return "" if _normalize(text) in {"", "NO DEFINIDO", "SIN DESCRIPCION", "NO APLICA"} else text


def parse_contract(row: dict) -> ContractData:
    url = row.get("urlproceso")
    if isinstance(url, dict):
        url = url.get("url", "")
    tax_id = _text(row.get("documento_proveedor")) if _normalize(row.get("tipodocproveedor", "")) == "NIT" else ""
    return ContractData(
        reference=_text(row.get("referencia_del_contrato")),
        entity_name=_text(row.get("nombre_entidad")),
        status=_text(row.get("estado_contrato")),
        object=_text(row.get("objeto_del_contrato") or row.get("descripcion_del_proceso")),
        value=_decimal(row.get("valor_del_contrato")),
        start_date=_date(row.get("fecha_de_inicio_del_contrato")),
        end_date=_date(row.get("fecha_de_fin_del_contrato")),
        signed_at=_date(row.get("fecha_de_firma")),
        contractor_name=_text(row.get("proveedor_adjudicado")),
        contractor_tax_id=tax_id,
        url=str(url or "") or DATASET_URL,
        last_update=_date(row.get("ultima_actualizacion")),
    )


def _soql_text(value: str) -> str:
    return value.replace("'", "''")


def get_contract(reference: str) -> ContractData | None:
    """The contract with this reference (the most recently updated row if there are several)."""
    rows = http.fetch_json(DATASET_URL, {
        "$where": f"referencia_del_contrato='{_soql_text(reference)}'",
        "$order": "ultima_actualizacion DESC",
        "$limit": 5,
    })
    if not rows:
        return None
    return parse_contract(rows[0])


def is_district_entity(entity_name: str) -> bool:
    name = _normalize(entity_name)
    if any(word in name for word in EXCLUDED_ENTITY_KEYWORDS):
        return False
    return any(word in name for word in DISTRICT_ENTITY_KEYWORDS)


def search_new_works(*, signed_since: date, min_value: Decimal | int | None = None, limit: int = 300) -> list[ContractData]:
    """Construction contracts of Bogotá entities signed since a date, the newest first."""
    if min_value is None:
        min_value = getattr(settings, "DATASYNC_MIN_CONTRACT_VALUE", 1_000_000_000)
    where = (
        "tipo_de_contrato='Obra' AND departamento='Distrito Capital de Bogotá' AND orden='Territorial' "
        f"AND fecha_de_firma>='{signed_since.isoformat()}' AND valor_del_contrato>{int(min_value)}"
    )
    rows = http.fetch_json(DATASET_URL, {"$where": where, "$order": "fecha_de_firma DESC", "$limit": limit})
    contracts = [parse_contract(row) for row in rows or []]
    return [c for c in contracts if c.reference and is_district_entity(c.entity_name)]
