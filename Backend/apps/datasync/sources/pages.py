"""Read the physical progress of a work from the text of a web page.

Looks for sentences such as "la obra registra un avance del 71,69 %" or "va en 45 % de ejecución".
The administrator always reviews the sentence before the figure is applied.
"""
import json
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from html.parser import HTMLParser

NUMBER = r"(\d{1,3}(?:[.,]\d{1,2})?)\s?%"
# "avance del 71,69 %", "avance general de obra de 64,37%", "avance del grupo 4 es de 80 %": up to 60
# characters between the word and the figure; a digit there is fine unless it starts a percentage
PROGRESS_BEFORE = re.compile(
    r"\b(avance|ejecuci[oó]n)\b(?:[^%\d]|\d(?![\d.,]*\s?%)){0,60}?" + NUMBER, re.IGNORECASE,
)
# "71,69 % de avance" / "45 % de ejecución"
PROGRESS_AFTER = re.compile(NUMBER + r"\s+(?:de\s+)?(avance|ejecuci[oó]n)\b", re.IGNORECASE)
# The planned progress is not the executed one
EXCLUDED_WORDS = ("program", "esperad", "proyectad", "meta", "financier", "recibi")

MONTHS = {
    "ene": 1, "feb": 2, "mar": 3, "abr": 4, "may": 5, "jun": 6,
    "jul": 7, "ago": 8, "sep": 9, "oct": 10, "nov": 11, "dic": 12,
}


@dataclass
class ProgressFinding:
    value: Decimal
    snippet: str


class _TextExtractor(HTMLParser):
    SKIP = {"script", "style", "noscript", "svg", "nav", "footer", "header"}
    BLOCK = {"p", "div", "li", "br", "h1", "h2", "h3", "h4", "h5", "h6", "tr", "td", "th", "section", "article"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts: list[str] = []
        self._skip_depth = 0

    def handle_starttag(self, tag, attrs):
        if tag in self.SKIP:
            self._skip_depth += 1
        elif tag in self.BLOCK:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if tag in self.SKIP and self._skip_depth:
            self._skip_depth -= 1
        elif tag in self.BLOCK:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self._skip_depth:
            self.parts.append(data)


def html_to_text(html: str) -> str:
    parser = _TextExtractor()
    parser.feed(html)
    text = "".join(parser.parts).replace("\xa0", " ")
    lines = (re.sub(r"[ \t]+", " ", line).strip() for line in text.splitlines())
    return "\n".join(line for line in lines if line)


def _plain(text: str) -> str:
    text = unicodedata.normalize("NFKD", text)
    return "".join(ch for ch in text if not unicodedata.combining(ch)).lower()


def _sentences(text: str) -> list[str]:
    pieces = re.split(r"(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿\"“])|\n+", text)
    return [piece.strip() for piece in pieces if piece.strip()]


def _to_decimal(raw: str) -> Decimal | None:
    try:
        value = Decimal(raw.replace(",", "."))
    except InvalidOperation:
        return None
    return value if Decimal("0") <= value <= Decimal("100") else None


def _blocks_for(text: str, match_text: str) -> list[str]:
    """Pieces of text about one work of a page that lists several.

    - A sentence that names it: "El grupo 4 registra un avance del 99,80 %".
    - A list or card: the line with its name and the next lines, up to the next item of the same kind
      ("Grupo 1 / Tramo: ... / Avance: 80,61 %" stops before "Grupo 2").
    """
    wanted = _plain(match_text)
    pattern = re.compile(r"(?<!\w)" + re.escape(wanted) + r"(?!\w)")
    first_word = wanted.split()[0] if wanted.split() else wanted
    blocks = [s for s in _sentences(text) if pattern.search(_plain(s))]
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    next_item = re.compile(r"(?<!\w)" + re.escape(first_word) + r"(?!\w)")
    for i, line in enumerate(lines):
        found = pattern.search(_plain(line))
        if not found:
            continue
        # From the name to the next item of the same kind in that line ("... Grupo 8 ...")
        # (_plain keeps the length of Spanish text, so its positions work on the line)
        rest = line[found.start():]
        later = next_item.search(_plain(rest), len(wanted))
        block = [rest[:later.start()] if later else rest]
        if not later:
            for following in lines[i + 1:i + 8]:
                if next_item.match(_plain(following)):       # next item of the list
                    break
                block.append(following)
        blocks.append(" ".join(block))
    return blocks


def _findings_in(piece: str) -> list[ProgressFinding]:
    findings = []
    matches = sorted(
        list(PROGRESS_BEFORE.finditer(piece)) + list(PROGRESS_AFTER.finditer(piece)), key=lambda m: m.start(),
    )
    for match in matches:
        words = _plain(match.group(0))
        # Context just before the figure: "fue recibido con un avance del 39 %" is not the current one
        before = _plain(piece[max(0, match.start() - 40):match.start()])
        if any(word in words or word in before for word in EXCLUDED_WORDS):
            continue
        raw = next(g for g in match.groups() if g and re.fullmatch(r"\d{1,3}(?:[.,]\d{1,2})?", g))
        value = _to_decimal(raw)
        if value is not None:
            findings.append(ProgressFinding(value=value, snippet=piece[:400]))
    return findings


def find_progress(text: str, match_text: str = "") -> list[ProgressFinding]:
    """Every executed-progress figure of the text. With match_text, only the ones about that work."""
    pieces = _blocks_for(text, match_text) if match_text.strip() else _sentences(text)
    findings, seen = [], set()
    for piece in pieces:
        for finding in _findings_in(piece):
            if finding.value not in seen:           # a sentence can also be part of a list block
                seen.add(finding.value)
                findings.append(finding)
    return findings


def best_progress(findings: list[ProgressFinding]) -> ProgressFinding | None:
    """Progress never goes down, so the highest figure of a page is the most recent one."""
    return max(findings, key=lambda f: f.value, default=None)


# ---------------------------------------------------------------------------
# Publication date of the page
# ---------------------------------------------------------------------------

META_DATE = re.compile(
    r"""<meta[^>]+(?:property|name|itemprop)=["'](?:article:published_time|article:modified_time|og:updated_time|datePublished|dateModified|date)["'][^>]+content=["']([^"']+)["']""",
    re.IGNORECASE,
)
JSONLD = re.compile(r'<script[^>]+type=["\']application/ld\+json["\'][^>]*>(.*?)</script>', re.IGNORECASE | re.DOTALL)
# bogota.gov.co: "19·MAY·2026"; text: "19 de mayo de 2026"
DOT_DATE = re.compile(r"\b(\d{1,2})\s?·\s?([A-Za-z]{3})\s?·\s?(\d{4})\b")
LONG_DATE = re.compile(r"\b(\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre) de (\d{4})\b", re.IGNORECASE)


def _iso(value: str) -> date | None:
    try:
        return datetime.fromisoformat(value.strip().replace("Z", "+00:00")[:19]).date()
    except ValueError:
        return None


def _from_parts(day: str, month: str, year: str) -> date | None:
    number = MONTHS.get(_plain(month)[:3])
    try:
        return date(int(year), number, int(day)) if number else None
    except ValueError:
        return None


def find_published_date(html: str, text: str = "") -> date | None:
    for match in META_DATE.finditer(html):
        found = _iso(match.group(1))
        if found:
            return found
    for match in JSONLD.finditer(html):
        try:
            data = json.loads(match.group(1))
        except ValueError:
            continue
        for item in data if isinstance(data, list) else [data]:
            if isinstance(item, dict):
                for key in ("dateModified", "datePublished"):
                    found = _iso(str(item.get(key, "")))
                    if found:
                        return found
    text = text or html_to_text(html)
    match = DOT_DATE.search(text)
    if match:
        found = _from_parts(match.group(1), match.group(2), match.group(3))
        if found:
            return found
    match = LONG_DATE.search(text)
    if match:
        return _from_parts(match.group(1), match.group(2), match.group(3))
    return None
