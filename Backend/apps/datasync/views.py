"""API of the automatic update, for the administrator's panel (all endpoints: administrators only).

GET  proposals/?status=PENDING&kind=PROGRESS   changes found by the synchronization (paginated, newest first)
POST proposals/<id>/approve/                   apply a pending change (through sites.services)
POST proposals/<id>/reject/                    discard a pending change
GET  summary/                                  pending changes per kind and the last run
GET  runs/                                     log of the runs (paginated, newest first)
"""
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsAdministrator

from . import services
from .models import SyncRun, UpdateProposal
from .serializers import ApproveSerializer, ProposalSerializer, RejectSerializer, SyncRunSerializer


def _api_error(error):
    if hasattr(error, "message_dict"):
        return ValidationError(error.message_dict)
    return ValidationError(error.messages)


def _get_proposal(pk) -> UpdateProposal:
    proposal = (
        UpdateProposal.objects.select_related("construction_site", "reviewed_by").filter(pk=pk).first()
    )
    if proposal is None:
        raise NotFound("Change not found.")
    return proposal


class ProposalListView(ListAPIView):
    permission_classes = [IsAdministrator]
    serializer_class = ProposalSerializer

    def get_queryset(self):
        qs = UpdateProposal.objects.select_related("construction_site", "reviewed_by").order_by("-created_at")
        params = self.request.query_params
        for name, choices in (("status", UpdateProposal.Status), ("kind", UpdateProposal.Kind)):
            value = params.get(name)
            if value:
                if value not in choices.values:
                    raise ValidationError({name: f"Use one of: {', '.join(choices.values)}."})
                qs = qs.filter(**{name: value})
        return qs


class ProposalApproveView(APIView):
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        proposal = _get_proposal(pk)
        serializer = ApproveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            proposal = services.apply_proposal(proposal, admin=request.user, overrides=dict(serializer.validated_data))
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(ProposalSerializer(_get_proposal(proposal.pk)).data)


class ProposalRejectView(APIView):
    permission_classes = [IsAdministrator]

    def post(self, request, pk):
        proposal = _get_proposal(pk)
        serializer = RejectSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            services.reject_proposal(proposal, admin=request.user, note=serializer.validated_data["note"])
        except DjangoValidationError as error:
            raise _api_error(error) from error
        return Response(ProposalSerializer(_get_proposal(pk)).data)


class SummaryView(APIView):
    permission_classes = [IsAdministrator]

    def get(self, request):
        pending = UpdateProposal.objects.filter(status=UpdateProposal.Status.PENDING)
        by_kind = {kind: pending.filter(kind=kind).count() for kind in UpdateProposal.Kind.values}
        last_run = SyncRun.objects.order_by("-started_at").first()
        return Response({
            "pending": by_kind,
            "pending_total": sum(by_kind.values()),
            "last_run": SyncRunSerializer(last_run).data if last_run else None,
        })


class SyncRunListView(ListAPIView):
    permission_classes = [IsAdministrator]
    serializer_class = SyncRunSerializer
    queryset = SyncRun.objects.order_by("-started_at")
