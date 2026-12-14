"""Secure handling of unexpected errors (NFR_05).

The client never receives file paths, stack traces or SQL: it gets a generic
message and a reference code. The full error goes to the server log with that
same code, so it can be found with `docker compose logs backend`.

- api_exception_handler: every DRF view (/api/...). Errors DRF already knows
  (validation, 401, 403, 404, 429...) keep their normal answer.
- server_error: Django's handler500, for anything outside DRF (e.g. /admin/).
"""
import logging
import sys
import uuid

from django.http import HttpResponse, JsonResponse
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger(__name__)

GENERIC_MESSAGE = (
    "Ocurrió un error inesperado. Si el problema continúa, comparte este código de referencia con el equipo."
)


def new_reference() -> str:
    """Short code that links the client's answer to the log entry."""
    return uuid.uuid4().hex[:12].upper()


def _log(reference, request, exc_info):
    method = getattr(request, "method", "?")
    path = getattr(request, "path", "?")
    logger.error("Unhandled error [ref %s] on %s %s", reference, method, path, exc_info=exc_info)


def api_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        return response  # an error DRF already answers safely

    reference = new_reference()
    _log(reference, context.get("request"), (type(exc), exc, exc.__traceback__))
    return Response(
        {"detail": GENERIC_MESSAGE, "reference": reference},
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def server_error(request):
    reference = new_reference()
    _log(reference, request, sys.exc_info())
    if request.path.startswith("/api/"):
        return JsonResponse({"detail": GENERIC_MESSAGE, "reference": reference}, status=500)
    return HttpResponse(
        f"Error interno del servidor. Código de referencia: {reference}",
        status=500,
        content_type="text/plain; charset=utf-8",
    )
