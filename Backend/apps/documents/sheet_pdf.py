from io import BytesIO
from xml.sax.saxutils import escape

from django.utils import timezone
from reportlab.lib.colors import black
from reportlab.lib.pagesizes import letter
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table

from .pdf import BODY, MARGIN, NORMAL, STATUS_LABELS, TEXT_WIDTH, TITLE, _long_date, _notice

TYPE_LABELS = {"ROAD": "Vial", "BUILDING": "Edificación"}
NOT_AVAILABLE = "No disponible"


def _percent(value) -> str:
    """Percentage with a decimal comma, or a notice when there is no value."""
    return NOT_AVAILABLE if value is None else f"{value}%".replace(".", ",")


def _optional_date(value) -> str:
    """Long date, or a notice when the source does not have it."""
    return _long_date(value) if value else NOT_AVAILABLE


def _location(site) -> str:
    """Latitude and longitude of the site: one point, or both ends of a line."""
    coordinates = site.geometry["coordinates"]
    if site.geometry_kind == "POINT":
        longitude, latitude = coordinates[:2]
        return f"{latitude}, {longitude}"
    start, end = coordinates[0], coordinates[-1]
    return f"Desde {start[1]}, {start[0]} hasta {end[1]}, {end[0]}"


def _performance(index) -> str:
    """Performance index and its meaning (BR-20)."""
    if index is None:
        return NOT_AVAILABLE
    meaning = "al día" if index >= 1 else "atrasada"
    return f"{index} ({meaning})".replace(".", ",")


def _rating(rating: dict) -> str:
    """Average of the ratings given by the citizens (BR-26)."""
    if not rating["count"]:
        return "Sin calificaciones"
    average = str(rating["average"]).replace(".", ",")
    return f"{average} de 5 (calificaciones: {rating['count']})"


def _data_table(rows) -> Table:
    """Table with the name of each data on the left and its value on the right."""
    return Table(
        [
            [Paragraph(f"<b>{label}</b>", NORMAL), Paragraph(escape(value), NORMAL)]
            for label, value in rows
        ],
        colWidths=[5 * cm, TEXT_WIDTH - 5 * cm],
        style=[
            ("GRID", (0, 0), (-1, -1), 0.5, black),
            ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ("TOPPADDING", (0, 0), (-1, -1), 2),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ],
    )


def _milestones(milestones) -> list:
    """Planned and actual date of each milestone; nothing when the site has none."""
    if not milestones:
        return []
    return [Spacer(1, 0.3 * cm), Paragraph("<b>Hitos</b>", BODY)] + [
        Paragraph(
            f"{escape(item.name)}: planeado para el {_long_date(item.planned_date)}, "
            + (f"cumplido el {_long_date(item.actual_date)}." if item.actual_date else "pendiente."),
            BODY,
        )
        for item in milestones
    ]


def _road_closures(closures) -> list:
    """Description and dates of each active closure; nothing when the site has none."""
    if not closures:
        return []
    return [Spacer(1, 0.3 * cm), Paragraph("<b>Cierres viales activos</b>", BODY)] + [
        Paragraph(
            f"{escape(item.description)}. Desde el {_long_date(item.start_date)}"
            + (f" hasta el {_long_date(item.end_date)}." if item.end_date else ", sin fecha de fin."),
            BODY,
        )
        for item in closures
    ]


def generate_site_sheet(data: dict) -> bytes:
    """Site data sheet in PDF (BR-05). Receives the result of get_site_sheet_data."""
    site = data["site"]
    budget = f"${site.budget:,.0f}".replace(",", ".") if site.budget is not None else NOT_AVAILABLE
    start_date = _optional_date(site.start_date)
    source = (
        f"Fuente: {site.data_source}. Datos actualizados el {_long_date(site.last_data_update)}. "
        f"Ficha descargada de DistriMaps el {_long_date(timezone.localdate())}."
    )
    content = [
        Paragraph("Ficha de la obra", TITLE),
        Spacer(1, 0.4 * cm),
        Paragraph(f"<b>{escape(site.name)}</b>", BODY),
        Paragraph(escape(site.description), BODY),
        Spacer(1, 0.2 * cm),
        _data_table([
            ("Tipo", TYPE_LABELS[site.type]),
            ("Estado", STATUS_LABELS[site.status].capitalize()),
            ("Localidad", site.locality.name),
            ("Ubicación", _location(site)),
            ("Entidad responsable", site.responsible_entity.name),
            ("Contratista", site.contractor.name if site.contractor else NOT_AVAILABLE),
            ("Presupuesto", budget),
            ("Fecha de inicio", start_date),
            ("Fin según contrato", _optional_date(site.contractual_end_date)),
            ("Fin estimado", _optional_date(site.estimated_end_date)),
            ("Avance físico", _percent(site.physical_progress)),
            ("Avance planeado", _percent(data["planned_progress"])),
            ("Índice de desempeño", _performance(data["performance_index"])),
            ("Calificación ciudadana", _rating(data["rating"])),
        ]),
        *_milestones(data["milestones"]),
        *_road_closures(data["road_closures"]),
        Spacer(1, 0.6 * cm),
        _notice(source),
    ]
    buffer = BytesIO()
    SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=2 * cm,
        bottomMargin=2 * cm,
        title=f"Ficha de la obra {site.name}",
        author="DistriMaps",
    ).build(content)
    return buffer.getvalue()