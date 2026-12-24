"""Synchronization of construction site data with external sources.

Order of trust (see sources/trust.py): official sources first, then trusted ones, then the press.

- SECOP II contract data: filling a missing value, a later contractual end date or a higher contract
  value is applied automatically; any other difference waits for review.
- Physical progress found on web pages: always waits for an administrator (UpdateProposal PENDING).
- New construction contracts of Bogotá entities in SECOP II: proposed as new sites.

Every write to a site goes through sites.services (Facade), so the business rules still apply:
progress never goes down and 100 % finishes the site (BR-22), an in-progress site needs a start date (BR-15).
"""
import logging
from dataclasses import dataclass
from datetime import date, timedelta
from decimal import Decimal

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone

from apps.sites import services as site_services
from apps.sites.importers import get_or_create_contractor
from apps.sites.models import ConstructionSite

from .models import SourceLink, SourceTier, SyncRun, UpdateProposal
from .sources import http, pages, secop, trust

logger = logging.getLogger(__name__)

Status = ConstructionSite.Status
Proposal = UpdateProposal
CLOSED_STATUSES = {Status.FINISHED, Status.SUSPENDED}
DATA_SOURCE_MAX = 200


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def merge_data_source(current: str, addition: str) -> str:
    """Add a source to data_source (max. 200 characters): the oldest entries are dropped first."""
    parts = [p.strip() for p in (current or "").split(";") if p.strip()]
    # The same source with another date replaces the previous entry
    key = addition.split(" (")[0]
    parts = [p for p in parts if p.split(" (")[0] != key] + [addition]
    text = "; ".join(parts)
    while len(text) > DATA_SOURCE_MAX and len(parts) > 1:
        parts.pop(0)
        text = "; ".join(parts)
    return text[:DATA_SOURCE_MAX]


def _json_value(value):
    if value is None:
        return None
    if isinstance(value, (date, Decimal)):
        return str(value)
    if hasattr(value, "pk"):
        return {"id": value.pk, "name": str(value)}
    return value


class _Log:
    """Collects the run's messages and counters."""

    def __init__(self):
        self.lines: list[str] = []
        self.counts = {
            "sites_checked": 0, "auto_applied": 0, "proposals": 0, "new_sites": 0, "errors": 0,
        }

    def info(self, message: str):
        logger.info(message)
        self.lines.append(message)

    def error(self, message: str):
        logger.warning(message)
        self.lines.append(f"ERROR: {message}")
        self.counts["errors"] += 1


# ---------------------------------------------------------------------------
# SECOP II contract data
# ---------------------------------------------------------------------------

def _contract_changes(site: ConstructionSite, contract: secop.ContractData):
    """Split the differences into the ones applied automatically and the ones that need review."""
    automatic, review = {}, {}

    if contract.value is not None and contract.value != site.budget:
        # A contract only grows with additions; a lower value needs a person to look at it
        (automatic if site.budget is None or contract.value > site.budget else review)["budget"] = contract.value

    if contract.start_date and contract.start_date != site.start_date:
        (automatic if site.start_date is None else review)["start_date"] = contract.start_date

    if contract.end_date and contract.end_date != site.contractual_end_date:
        later = site.contractual_end_date is None or contract.end_date > site.contractual_end_date
        (automatic if later else review)["contractual_end_date"] = contract.end_date

    if contract.contractor_name:
        same = site.contractor is not None and (
            (contract.contractor_tax_id and site.contractor.tax_id == contract.contractor_tax_id)
            or site.contractor.name.casefold() == contract.contractor_name.casefold()
        )
        if not same:
            data = {"name": contract.contractor_name[:200], "tax_id": contract.contractor_tax_id or None}
            (automatic if site.contractor is None else review)["contractor"] = data
    return automatic, review


def _resolve_fields(fields: dict) -> dict:
    """JSON values of a CONTRACT proposal -> values for sites.services.update_site."""
    resolved = {}
    for name, value in fields.items():
        if name == "contractor":
            resolved[name] = get_or_create_contractor(value)
        elif name == "budget":
            resolved[name] = Decimal(str(value))
        elif name in ("start_date", "contractual_end_date"):
            resolved[name] = date.fromisoformat(str(value))
        else:
            resolved[name] = value
    return resolved


def _secop_source(reference: str) -> str:
    return f"SECOP II contrato {reference} ({timezone.localdate().isoformat()})"


def sync_contract(site: ConstructionSite, link: SourceLink, run: SyncRun | None, log: _Log) -> None:
    contract = secop.get_contract(link.value)
    if contract is None:
        log.error(f"{site.name}: el contrato {link.value} no aparece en SECOP II.")
        return
    automatic, review = _contract_changes(site, contract)
    common = {
        "run": run, "construction_site": site, "kind": Proposal.Kind.CONTRACT,
        "source_name": secop.SOURCE_NAME, "source_url": contract.url[:500], "source_tier": SourceTier.OFFICIAL,
        "source_date": contract.last_update, "external_id": contract.reference[:120],
        "evidence": f"Contrato {contract.reference} · {contract.entity_name} · estado: {contract.status}",
    }
    if automatic:
        previous = {name: _json_value(getattr(site, name)) for name in automatic}
        try:
            site_services.update_site(
                site=site, data_source=merge_data_source(site.data_source, _secop_source(contract.reference)),
                **_resolve_fields({k: _json_value(v) if k != "contractor" else v for k, v in automatic.items()}),
            )
        except ValidationError as error:
            log.error(f"{site.name}: SECOP II no se pudo aplicar ({'; '.join(error.messages)}).")
            review.update(automatic)
        else:
            Proposal.objects.create(
                **common, status=Proposal.Status.AUTO_APPLIED,
                payload={k: _json_value(v) for k, v in automatic.items()}, previous=previous,
            )
            log.counts["auto_applied"] += 1
            log.info(f"{site.name}: actualizado desde SECOP II ({', '.join(automatic)}).")
    if review:
        payload = {k: _json_value(v) for k, v in review.items()}
        exists = any(p == payload for p in Proposal.objects.filter(
            construction_site=site, kind=Proposal.Kind.CONTRACT,
            status__in=[Proposal.Status.PENDING, Proposal.Status.REJECTED],
        ).values_list("payload", flat=True))
        if not exists:
            Proposal.objects.create(
                **common, status=Proposal.Status.PENDING, payload=payload,
                previous={name: _json_value(getattr(site, name)) for name in review},
            )
            log.counts["proposals"] += 1
            log.info(f"{site.name}: SECOP II difiere en {', '.join(review)} (para revisión).")


# ---------------------------------------------------------------------------
# Physical progress from web pages
# ---------------------------------------------------------------------------

@dataclass
class _Candidate:
    value: Decimal
    snippet: str
    url: str
    tier: int
    name: str
    published: date | None


def _page_candidate(link: SourceLink) -> _Candidate | None:
    tier, name = trust.classify(link.value)
    if tier is None:
        return None
    html = http.fetch_text(link.value)
    text = pages.html_to_text(html)
    best = pages.best_progress(pages.find_progress(text, link.match_text))
    if best is None:
        return None
    return _Candidate(best.value, best.snippet, link.value, tier, name, pages.find_published_date(html, text))


def choose_candidate(candidates: list[_Candidate]) -> _Candidate | None:
    """The best figure: the most trusted source; among equals, the most recent and then the highest."""
    if not candidates:
        return None
    return min(
        candidates,
        key=lambda c: (c.tier, -(c.published or date.min).toordinal(), -c.value),
    )


def propose_progress(site: ConstructionSite, candidate: _Candidate, run: SyncRun | None, log: _Log) -> None:
    if site.status in CLOSED_STATUSES:
        return
    if site.physical_progress is not None and candidate.value <= site.physical_progress:
        return
    value = str(candidate.value)
    # Compared in Python: JSON lookups type the values differently in MySQL and SQLite
    seen = Proposal.objects.filter(
        construction_site=site, kind=Proposal.Kind.PROGRESS,
        status__in=[Proposal.Status.PENDING, Proposal.Status.REJECTED, Proposal.Status.APPLIED],
    ).values_list("payload", flat=True)
    if any(Decimal(str(p.get("physical_progress"))) == candidate.value for p in seen):
        return
    # Older pending figures of this site are replaced by the new one
    Proposal.objects.filter(
        construction_site=site, kind=Proposal.Kind.PROGRESS, status=Proposal.Status.PENDING,
    ).update(status=Proposal.Status.SUPERSEDED)
    estimated = site.estimated_end_date or site.contractual_end_date
    Proposal.objects.create(
        run=run, construction_site=site, kind=Proposal.Kind.PROGRESS, status=Proposal.Status.PENDING,
        payload={"physical_progress": value, "estimated_end_date": _json_value(estimated)},
        previous={"physical_progress": _json_value(site.physical_progress)},
        source_name=candidate.name, source_url=candidate.url[:500], source_tier=candidate.tier,
        source_date=candidate.published, evidence=candidate.snippet,
    )
    log.counts["proposals"] += 1
    log.info(f"{site.name}: avance {value} % según {candidate.name} (para revisión).")


# ---------------------------------------------------------------------------
# New works in SECOP II
# ---------------------------------------------------------------------------

def discover_new_works(run: SyncRun | None, log: _Log) -> None:
    days = getattr(settings, "DATASYNC_DISCOVERY_DAYS", 180)
    contracts = secop.search_new_works(signed_since=timezone.localdate() - timedelta(days=days))
    known = set(
        SourceLink.objects.filter(kind=SourceLink.Kind.SECOP_CONTRACT).values_list("value", flat=True)
    ) | set(
        Proposal.objects.filter(kind=Proposal.Kind.NEW_SITE).values_list("external_id", flat=True)
    )
    known = {ref.casefold() for ref in known}
    for contract in contracts:
        if contract.reference.casefold() in known:
            continue
        known.add(contract.reference.casefold())
        Proposal.objects.create(
            run=run, kind=Proposal.Kind.NEW_SITE, status=Proposal.Status.PENDING,
            payload=contract.to_json(), source_name=secop.SOURCE_NAME, source_url=contract.url[:500],
            source_tier=SourceTier.OFFICIAL, source_date=contract.signed_at, external_id=contract.reference[:120],
            evidence=f"{contract.entity_name}: {contract.object}"[:2000],
        )
        log.counts["new_sites"] += 1
    log.info(f"SECOP II: {log.counts['new_sites']} contratos de obra nuevos para revisar.")


# ---------------------------------------------------------------------------
# Run
# ---------------------------------------------------------------------------

def sync_site(site: ConstructionSite, run: SyncRun | None, log: _Log) -> None:
    candidates = []
    links = list(site.source_links.filter(is_active=True))
    # SECOP first: its contract dates are used as the default estimated end date of a progress proposal
    for link in sorted(links, key=lambda l: l.kind != SourceLink.Kind.SECOP_CONTRACT):
        try:
            if link.kind == SourceLink.Kind.SECOP_CONTRACT:
                sync_contract(site, link, run, log)
                site.refresh_from_db()
            else:
                candidate = _page_candidate(link)
                if candidate:
                    candidates.append(candidate)
            link.last_error = ""
        except http.FetchError as error:
            link.last_error = str(error)[:1000]
            log.error(f"{site.name}: {error}")
        link.last_checked_at = timezone.now()
        link.save(update_fields=["last_error", "last_checked_at"])
    best = choose_candidate(candidates)
    if best:
        propose_progress(site, best, run, log)
    log.counts["sites_checked"] += 1


class _DryRun(Exception):
    pass


def run_sync(*, discovery: bool = True, site_ids: list[int] | None = None, dry_run: bool = False) -> dict:
    """Synchronize every site that has sources (or only site_ids). Returns the summary of the run.

    dry_run: everything is done inside a transaction that is rolled back at the end.
    """
    log = _Log()
    run = None
    try:
        with transaction.atomic():
            run = SyncRun.objects.create(discovery=discovery)
            sites = ConstructionSite.objects.filter(source_links__is_active=True).distinct().order_by("name")
            if site_ids:
                sites = sites.filter(pk__in=site_ids)
            for site in sites.select_related("contractor"):
                try:
                    with transaction.atomic():
                        sync_site(site, run, log)
                except Exception as error:     # one broken site must not stop the others
                    log.error(f"{site.name}: error inesperado {error!r}")
            if discovery:
                try:
                    discover_new_works(run, log)
                except http.FetchError as error:
                    log.error(f"Búsqueda de obras nuevas: {error}")
            run.status = SyncRun.Status.SUCCESS
            run.finished_at = timezone.now()
            run.summary = log.counts
            run.log = "\n".join(log.lines)
            run.save()
            if dry_run:
                raise _DryRun
    except _DryRun:
        log.info("Simulación: no se guardó ningún cambio.")
    except Exception as error:
        logger.exception("The synchronization failed")
        SyncRun.objects.create(
            discovery=discovery, status=SyncRun.Status.FAILED, finished_at=timezone.now(),
            summary=log.counts, log="\n".join(log.lines + [f"ERROR: {error!r}"]),
        )
        raise
    return {**log.counts, "log": log.lines}


# ---------------------------------------------------------------------------
# Review by an administrator
# ---------------------------------------------------------------------------

def _mark_reviewed(proposal: UpdateProposal, status: str, admin, note: str = "") -> UpdateProposal:
    proposal.status = status
    proposal.reviewed_by = admin
    proposal.reviewed_at = timezone.now()
    proposal.review_note = note
    proposal.save(update_fields=["status", "reviewed_by", "reviewed_at", "review_note", "construction_site"])
    return proposal


def _check_pending(proposal: UpdateProposal) -> None:
    if proposal.status != Proposal.Status.PENDING:
        raise ValidationError("Solo se pueden revisar cambios pendientes.")


def _source_entry(proposal: UpdateProposal) -> str:
    when = (proposal.source_date or timezone.localdate()).isoformat()
    return f"{proposal.source_name} ({when})"


@transaction.atomic
def apply_proposal(proposal: UpdateProposal, *, admin, overrides: dict | None = None) -> UpdateProposal:
    """Apply a pending proposal through sites.services.

    overrides:
    - PROGRESS: estimated_end_date (date) when the proposal has none or the administrator corrects it.
    - NEW_SITE: name, description, type, locality, responsible_entity, latitude, longitude (required:
      SECOP II does not publish where the work is).
    """
    _check_pending(proposal)
    overrides = overrides or {}

    if proposal.kind == Proposal.Kind.PROGRESS:
        site = proposal.construction_site
        estimated = overrides.get("estimated_end_date") or proposal.payload.get("estimated_end_date")
        if not estimated:
            raise ValidationError({"estimated_end_date": "Indica la fecha estimada de entrega para registrar el avance."})
        if isinstance(estimated, str):
            estimated = date.fromisoformat(estimated)
        site_services.register_progress(
            site=site, progress=Decimal(proposal.payload["physical_progress"]),
            estimated_end_date=estimated, admin=admin,
        )
        site.refresh_from_db()
        site_services.update_site(site=site, data_source=merge_data_source(site.data_source, _source_entry(proposal)))

    elif proposal.kind == Proposal.Kind.CONTRACT:
        site = proposal.construction_site
        site_services.update_site(
            site=site, data_source=merge_data_source(site.data_source, _secop_source(proposal.external_id)),
            **_resolve_fields(proposal.payload),
        )

    elif proposal.kind == Proposal.Kind.NEW_SITE:
        proposal.construction_site = _create_site_from_contract(proposal, overrides)

    return _mark_reviewed(proposal, Proposal.Status.APPLIED, admin, overrides.get("note", ""))


def _create_site_from_contract(proposal: UpdateProposal, overrides: dict) -> ConstructionSite:
    required = ["locality", "responsible_entity", "latitude", "longitude", "type"]
    missing = [name for name in required if overrides.get(name) in (None, "")]
    if missing:
        raise ValidationError({name: "Obligatorio para crear la obra." for name in missing})
    data = proposal.payload
    start = date.fromisoformat(data["start_date"]) if data.get("start_date") else None
    end = date.fromisoformat(data["end_date"]) if data.get("end_date") else None
    contractor = None
    if data.get("contractor_name"):
        contractor = get_or_create_contractor({"name": data["contractor_name"][:200], "tax_id": data.get("contractor_tax_id") or None})
    site = site_services.create_site(
        data_source=merge_data_source("", f"SECOP II contrato {data['reference']} ({timezone.localdate().isoformat()})"),
        name=(overrides.get("name") or data.get("object") or data["reference"])[:200],
        description=overrides.get("description") or data.get("object") or data["reference"],
        type=overrides["type"],
        status=Status.IN_PROGRESS if start else Status.PLANNED,
        geometry_kind="POINT",
        geometry={"type": "Point", "coordinates": [float(overrides["longitude"]), float(overrides["latitude"])]},
        budget=Decimal(data["value"]) if data.get("value") else None,
        start_date=start,
        contractual_end_date=end,
        estimated_end_date=end,
        locality=overrides["locality"],
        contractor=contractor,
        responsible_entity=overrides["responsible_entity"],
    )
    SourceLink.objects.get_or_create(
        construction_site=site, kind=SourceLink.Kind.SECOP_CONTRACT, value=data["reference"],
    )
    return site


@transaction.atomic
def reject_proposal(proposal: UpdateProposal, *, admin, note: str = "") -> UpdateProposal:
    _check_pending(proposal)
    return _mark_reviewed(proposal, Proposal.Status.REJECTED, admin, note)
