from django.core.exceptions import ObjectDoesNotExist
from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import HttpResponse
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.participation.permissions import IsCitizen
from apps.sites.selectors import get_site

from . import services


def _pdf_response(filename, content):
    """Answer with a PDF that the browser downloads."""
    return HttpResponse(
        content,
        content_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


class PetitionGuideView(APIView):
    """GET petition-guide/: how to write a petition (BR-06)."""

    permission_classes = [AllowAny]

    def get(self, request):
        """Return the guide."""
        return Response(services.get_petition_guide())


class SitePetitionView(APIView):
    """GET sites/<id>/petition/: petition letter in PDF (BR-06, BR-34)."""

    permission_classes = [IsCitizen]

    def get(self, request, pk):
        """Download the letter with the data of the site and the logged-in citizen."""
        try:
            site = get_site(pk)
        except ObjectDoesNotExist as error:
            raise NotFound("La obra no existe.") from error
        try:
            filename, content = services.create_petition(site=site, requester=request.user)
        except DjangoValidationError as error:
            raise ValidationError(error.messages) from error
        return _pdf_response(filename, content)



class SiteSheetView(APIView):
    """GET sites/<id>/sheet/: data sheet of the site in PDF (BR-05)."""

    permission_classes = [IsCitizen]

    def get(self, request, pk):
        """Download the data sheet."""
        try:
            filename, content = services.create_site_sheet(pk)
        except ObjectDoesNotExist as error:
            raise NotFound("La obra no existe.") from error
        return _pdf_response(filename, content)