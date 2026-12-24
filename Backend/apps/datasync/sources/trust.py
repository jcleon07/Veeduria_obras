"""Which web sources are accepted and how much they are trusted.

Official sources come first, then trusted ones and the press only as a last resort.
Pages from any other site are ignored.
"""
from urllib.parse import urlparse

from ..models import SourceTier

# Any Colombian government site (idu.gov.co, bogota.gov.co, datos.gov.co, secop.gov.co, concejodebogota.gov.co...)
OFFICIAL_SUFFIXES = (".gov.co",)
# District companies whose site is not under .gov.co
OFFICIAL_DOMAINS = {
    "renobo.com.co": "RenoBo",
    "acueducto.com.co": "Empresa de Acueducto de Bogotá",
    "metrodebogota.gov.co": "Empresa Metro de Bogotá",
}
OFFICIAL_NAMES = {
    "idu.gov.co": "IDU",
    "bogota.gov.co": "Alcaldía de Bogotá",
    "datos.gov.co": "SECOP II (datos.gov.co)",
    "secop.gov.co": "SECOP II",
    "concejodebogota.gov.co": "Concejo de Bogotá",
}
TRUSTED_DOMAINS = {
    "ccb.org.co": "Cámara de Comercio de Bogotá",
}
PRESS_DOMAINS = {
    "eltiempo.com": "El Tiempo",
    "elespectador.com": "El Espectador",
    "semana.com": "Semana",
    "larepublica.co": "La República",
    "portafolio.co": "Portafolio",
    "infobae.com": "Infobae",
    "publimetro.co": "Publimetro",
    "lafm.com.co": "La FM",
    "caracol.com.co": "Caracol Radio",
    "noticiascaracol.com": "Noticias Caracol",
    "bluradio.com": "Blu Radio",
    "rcnradio.com": "RCN Radio",
    "noticiasrcn.com": "Noticias RCN",
    "citytv.co": "Citytv",
    "canal1.com.co": "Canal 1",
    "las2orillas.co": "Las2orillas",
    "pulzo.com": "Pulzo",
    "elcarrocolombiano.com": "El Carro Colombiano",
}


def _host(url: str) -> str:
    host = (urlparse(url).hostname or "").lower()
    return host[4:] if host.startswith("www.") else host


def _lookup(host: str, table: dict) -> str | None:
    """Name of the domain or of a parent domain (calidad.idu.gov.co -> idu.gov.co)."""
    parts = host.split(".")
    for i in range(len(parts) - 1):
        name = table.get(".".join(parts[i:]))
        if name:
            return name
    return None


def classify(url: str) -> tuple[int | None, str]:
    """Return (tier, source name). tier is None for sites that are not accepted."""
    host = _host(url)
    if not host:
        return None, ""
    name = _lookup(host, OFFICIAL_DOMAINS) or _lookup(host, OFFICIAL_NAMES)
    if name or host.endswith(OFFICIAL_SUFFIXES):
        return SourceTier.OFFICIAL, name or host
    name = _lookup(host, TRUSTED_DOMAINS)
    if name:
        return SourceTier.TRUSTED, name
    name = _lookup(host, PRESS_DOMAINS)
    if name:
        return SourceTier.PRESS, name
    return None, host
