"""Polite HTTP client of the scraper.

- Identifies itself with its own User-Agent.
- Respects robots.txt.
- Waits between two requests to the same site and limits the size of a response.
Only the standard library is used.
"""
import json
import time
from urllib import robotparser
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode, urlparse
from urllib.request import Request, urlopen

USER_AGENT = "DistriMapsBot/1.0 (veeduria ciudadana de obras publicas; proyecto academico UNAL)"
TIMEOUT = 30                      # seconds
MAX_BYTES = 3 * 1024 * 1024       # pages larger than 3 MB are cut
DELAY_PER_HOST = 1.5              # seconds between two requests to the same site

_last_request: dict[str, float] = {}
_robots: dict[str, robotparser.RobotFileParser | None] = {}


class FetchError(Exception):
    """The page could not be read (network, HTTP error, robots.txt...)."""


def _wait_for(host: str) -> None:
    elapsed = time.monotonic() - _last_request.get(host, 0.0)
    if elapsed < DELAY_PER_HOST:
        time.sleep(DELAY_PER_HOST - elapsed)
    _last_request[host] = time.monotonic()


def _read(url: str) -> tuple[bytes, str]:
    host = urlparse(url).netloc
    _wait_for(host)
    request = Request(url, headers={"User-Agent": USER_AGENT, "Accept-Language": "es-CO,es;q=0.9"})
    try:
        with urlopen(request, timeout=TIMEOUT) as response:   # noqa: S310 (only http/https, see _check_scheme)
            charset = response.headers.get_content_charset() or "utf-8"
            return response.read(MAX_BYTES), charset
    except HTTPError as error:
        raise FetchError(f"HTTP {error.code} en {url}") from error
    except (URLError, TimeoutError, OSError) as error:
        raise FetchError(f"No se pudo conectar con {url}: {error}") from error


def _check_scheme(url: str) -> None:
    if urlparse(url).scheme not in ("http", "https"):
        raise FetchError(f"URL no permitida: {url}")


def _allowed_by_robots(url: str) -> bool:
    parts = urlparse(url)
    base = f"{parts.scheme}://{parts.netloc}"
    if base not in _robots:
        parser = robotparser.RobotFileParser()
        try:
            body, charset = _read(f"{base}/robots.txt")
            parser.parse(body.decode(charset, errors="replace").splitlines())
            _robots[base] = parser
        except FetchError:
            _robots[base] = None          # without robots.txt everything is allowed
    parser = _robots[base]
    return parser is None or parser.can_fetch(USER_AGENT, url)


def fetch_text(url: str) -> str:
    """HTML or text of a page."""
    _check_scheme(url)
    if not _allowed_by_robots(url):
        raise FetchError(f"robots.txt no permite leer {url}")
    body, charset = _read(url)
    return body.decode(charset, errors="replace")


def fetch_json(url: str, params: dict | None = None):
    """JSON of an API (datos.gov.co). APIs are not checked against robots.txt."""
    _check_scheme(url)
    full_url = f"{url}?{urlencode(params)}" if params else url
    body, charset = _read(full_url)
    try:
        return json.loads(body.decode(charset, errors="replace"))
    except ValueError as error:
        raise FetchError(f"Respuesta que no es JSON en {url}") from error
