from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from django.utils import timezone, translation
from django.utils.formats import date_format
from reportlab.lib.colors import black
from reportlab.lib.enums import TA_CENTER, TA_JUSTIFY
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table

LOGO_PATH = Path(__file__).resolve().parent / "assets" / "logo.png"

FONT = "Helvetica"
FONT_BOLD = "Helvetica-Bold"
MARGIN = 2.5 * cm
TEXT_WIDTH = letter[0] - 2 * MARGIN - 12
LINE_HEIGHT = 0.57 * cm

NORMAL = ParagraphStyle("normal", fontName=FONT, fontSize=10, leading=12.5)
BODY = ParagraphStyle("body", parent=NORMAL, alignment=TA_JUSTIFY, spaceAfter=4)
TITLE = ParagraphStyle(
    "title", parent=NORMAL, fontName=FONT_BOLD, fontSize=14, leading=18, alignment=TA_CENTER
)
HEADING = ParagraphStyle(
    "heading", parent=NORMAL, fontName=FONT_BOLD, alignment=TA_CENTER, spaceBefore=7, spaceAfter=3
)
NOTICE = ParagraphStyle("notice", parent=NORMAL, fontSize=8, leading=10)

STATUS_LABELS = {
    "PLANNED": "planeada",
    "IN_PROGRESS": "en ejecución",
    "SUSPENDED": "suspendida",
    "FINISHED": "terminada",
}


def _long_date(value) -> str:
    """Date in Spanish, for example 13 de diciembre de 2026."""
    with translation.override("es"):
        return date_format(value, r"j \d\e F \d\e Y")


def _field(label: str, width: float = TEXT_WIDTH) -> Table:
    """Label followed by a line to write on, up to the given width."""
    label_width = stringWidth(label, NORMAL.fontName, NORMAL.fontSize) + 4
    return Table(
        [[label, ""]],
        colWidths=[label_width, width - label_width],
        rowHeights=[LINE_HEIGHT],
        hAlign="LEFT",
        style=[
            ("FONT", (0, 0), (-1, -1), NORMAL.fontName, NORMAL.fontSize),
            ("VALIGN", (0, 0), (-1, -1), "BOTTOM"),
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ("LINEBELOW", (1, 0), (1, 0), 0.5, black),
        ],
    )


def _blank_lines(count: int) -> Table:
    """Empty lines for the citizen to write on."""
    return Table(
        [[""]] * count,
        colWidths=[TEXT_WIDTH],
        rowHeights=[LINE_HEIGHT] * count,
        style=[("LINEBELOW", (0, 0), (-1, -1), 0.5, black)],
    )


def _site_facts(site) -> list:
    """First two facts of the petition, written with the data of the site."""
    contractor = (
        f"su contratista es {escape(site.contractor.name)}"
        if site.contractor else "no tiene un contratista registrado en DistriMaps"
    )
    progress = (
        "tiene un avance físico del " + str(site.physical_progress).replace(".", ",") + "%"
        if site.physical_progress is not None else "no tiene un avance físico publicado"
    )
    end = (
        f"su fecha estimada de terminación es el {_long_date(site.estimated_end_date)}"
        if site.estimated_end_date else "no tiene una fecha estimada de terminación publicada"
    )
    return [
        Paragraph(
            f"<b>1.</b> La obra “{escape(site.name)}”, ubicada en la localidad de "
            f"{escape(site.locality.name)}, está a cargo de esa entidad y {contractor}.",
            BODY,
        ),
        Paragraph(
            f"<b>2.</b> Según la información publicada en DistriMaps, actualizada el "
            f"{_long_date(site.last_data_update)}, la obra está {STATUS_LABELS[site.status]}, "
            f"{progress} y {end}.",
            BODY,
        ),
    ]


def _notice(text: str) -> Table:
    """Small logo and legal notice at the end of the page (BR-34)."""
    return Table(
        [[Image(LOGO_PATH, width=0.9 * cm, height=0.9 * cm), Paragraph(escape(text), NOTICE)]],
        colWidths=[1.3 * cm, TEXT_WIDTH - 1.3 * cm],
        style=[
            ("LINEABOVE", (0, 0), (-1, 0), 0.5, black),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (0, 0), 0),
        ],
    )


def generate_petition(*, site, requester_name: str, requester_email: str, disclaimer: str) -> bytes:
    """Petition letter about a site, with blank spaces for the citizen (BR-06)."""
    entity = site.responsible_entity
    content = [
        Paragraph("Derecho de petición", TITLE),
        Spacer(1, 0.3 * cm),
        Paragraph(f"Bogotá D.C., {_long_date(timezone.localdate())}", NORMAL),
        Spacer(1, 0.3 * cm),
        Paragraph(
            f"<b>Señores<br/>{escape(entity.name)}</b><br/>"
            + "<br/>".join(escape(line) for line in (entity.address, entity.petition_email) if line),
            NORMAL,
        ),
        Spacer(1, 0.3 * cm),
        Paragraph(
            "<b>Asunto:</b> Derecho de petición. Artículo 23 de la Constitución Política y "
            f"Ley 1755 de 2015. Obra “{escape(site.name)}”.",
            BODY,
        ),
        Spacer(1, 0.1 * cm),
        Paragraph("Respetados señores:", BODY),
        Spacer(1, 0.1 * cm),
        Paragraph(
            f"Yo, <b>{escape(requester_name)}</b>, identificado(a) como aparece al pie de mi firma, "
            "de conformidad con lo establecido en el artículo 23 de la Constitución Política, en "
            "concordancia con la Ley 1755 de 2015, comedidamente me permito presentar la petición "
            "que más adelante se describe.",
            BODY,
        ),
        Paragraph("HECHOS", HEADING),
        *_site_facts(site),
        _field("3."),
        Paragraph("PETICIÓN", HEADING),
        _field("Solicito:"),
        _blank_lines(3),
        Paragraph("FINALIDAD", HEADING),
        _field("Lo anterior lo requiero para:"),
        _blank_lines(1),
        Paragraph("DOCUMENTOS ANEXOS (opcional)", HEADING),
        _blank_lines(1),
        Paragraph("NOTIFICACIÓN", HEADING),
        Paragraph(
            "Por favor enviar la correspondencia a través de alguno de los siguientes medios:", NORMAL
        ),
        Spacer(1, 0.1 * cm),
        Paragraph(f"Correo electrónico: {escape(requester_email)}", NORMAL),
        _field("Dirección de correspondencia:"),
        Spacer(1, 0.3 * cm),
        Paragraph("Cordialmente,", NORMAL),
        Spacer(1, 0.5 * cm),
        _field("Firma:", 9 * cm),
        _field("Documento de identidad No.:", 9 * cm),
        _field("Teléfono:", 9 * cm),
        Spacer(1, 0.4 * cm),
        _notice(disclaimer),
    ]
    buffer = BytesIO()
    SimpleDocTemplate(
        buffer,
        pagesize=letter,
        leftMargin=MARGIN,
        rightMargin=MARGIN,
        topMargin=1.3 * cm,
        bottomMargin=0.8 * cm,
        title="Derecho de petición",
        author=requester_name,
    ).build(content)
    return buffer.getvalue()