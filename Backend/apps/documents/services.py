from django.core.exceptions import ValidationError
from django.utils.text import slugify

from .pdf import generate_petition
from .selectors import get_site_sheet_data
from .sheet_pdf import generate_site_sheet

PETITION_GUIDE = {
    "title": "¿Cómo hacer un derecho de petición?",
    "description": (
        "El derecho de petición le permite a cualquier persona pedir información, documentos o una "
        "acción a una entidad pública. Está en el artículo 23 de la Constitución Política y en la "
        "Ley 1755 de 2015."
    ),
    "steps": [
        "Busque la obra sobre la que quiere hacer la petición.",
        "Inicie sesión y descargue la plantilla: ya trae sus datos, los de la obra y los de la entidad.",
        "Escriba con claridad qué solicita y para qué lo necesita.",
        "Si tiene fotos u otros documentos, menciónelos en los anexos y adjúntelos.",
        "Complete su dirección, documento de identidad y teléfono, y firme la carta.",
        "Envíela a la entidad por su correo o su página web, y guarde el número de radicado.",
    ],
    "response_times": [
        {"type": "Petición general", "business_days": 15},
        {"type": "Petición de documentos o información", "business_days": 10},
        {"type": "Consulta", "business_days": 30},
    ],
    "disclaimer": "DistriMaps no radica peticiones. Cada persona presenta la suya ante la entidad.",
}


def get_petition_guide() -> dict:
    """Guide to write a petition, public for everyone (BR-06)."""
    return PETITION_GUIDE


def get_disclaimer(entity) -> str:
    """Notice printed on the petition: who files it and where (BR-34)."""
    channels = entity.petition_email
    if entity.petition_url:
        channels = f"{channels} o {entity.petition_url}"
    return (
        "DistriMaps no radica esta petición ni le hace seguimiento. "
        f"Debe presentarla usted ante la entidad: {channels}"
    )


def build_filename(*, requester, site) -> str:
    """File name in snake case, for example ana_perez_puente_calle_153.pdf."""
    name = slugify(requester.get_full_name())[:80].strip("-") or "usuario"
    site_name = slugify(site.name)[:100].strip("-")
    return f"{name}_{site_name}.pdf".replace("-", "_")


def create_petition(*, site, requester) -> tuple[str, bytes]:
    """File name and PDF of the petition letter, filled with the requester's data (BR-06).

    Raises ValidationError when the entity has no petition email to send it to.
    """
    if not site.responsible_entity.petition_email:
        raise ValidationError(
            "La entidad responsable de esta obra no tiene un correo de peticiones registrado."
        )
    content = generate_petition(
        site=site,
        requester_name=requester.get_full_name() or "_" * 40,
        requester_email=requester.email,
        disclaimer=get_disclaimer(site.responsible_entity),
    )
    return build_filename(requester=requester, site=site), content



def create_site_sheet(site_id: int) -> tuple[str, bytes]:
    """File name and PDF of the site data sheet (BR-05). Raises ConstructionSite.DoesNotExist."""
    data = get_site_sheet_data(site_id)
    site_name = slugify(data["site"].name)[:100].strip("-").replace("-", "_")
    return f"ficha_{site_name}.pdf", generate_site_sheet(data)