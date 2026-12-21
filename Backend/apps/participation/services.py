from datetime import timedelta
from django.contrib.auth import get_user_model
from django.core.exceptions import ValidationError
from django.db import transaction
from django.utils import timezone
from apps.core.services import send_email
from . import selectors
from .models import Comment, CommentReport, Rating, Subscription

MIN_SCORE = 0
MAX_SCORE = 5
MAX_TEXT_LENGTH = 400
COMMENT_INTERVAL = timedelta(minutes=1)

def add_rating(*, citizen, site, score: int) -> Rating:
    """Every call adds a new rating; the previous ones are kept (BR-26)."""
    if score not in range(MIN_SCORE, MAX_SCORE + 1):
        raise ValidationError({"score": "La calificación debe ser un número entero de 0 a 5."})
    return Rating.objects.create(citizen=citizen, construction_site=site, score=score)



@transaction.atomic
def publish_comment(*, author, site, text: str) -> Comment:
    """Publish a comment, at most one per minute per user (BR-27)."""
    text = (text or "").strip()
    if not text:
        raise ValidationError({"text": "El comentario no puede estar vacío."})
    if len(text) > MAX_TEXT_LENGTH:
        raise ValidationError({"text": f"El comentario no puede superar {MAX_TEXT_LENGTH} caracteres."})

    get_user_model().objects.select_for_update().get(pk=author.pk)
    if Comment.objects.filter(
        author=author, published_at__gt=timezone.now() - COMMENT_INTERVAL
    ).exists():
        raise ValidationError("Solo puedes publicar un comentario por minuto.")

    return Comment.objects.create(author=author, construction_site=site, text=text)

def delete_comment(*, comment: Comment) -> None:
    """Delete a comment together with its reports (BR-28, BR-30)."""
    comment.delete()



def report_comment(*, reporter, comment: Comment, reason: str, details: str = "") -> CommentReport:
    """Report someone else's comment, only once (BR-29). It stays visible (BR-30)."""
    if comment.author_id == reporter.pk:
        raise ValidationError("No puedes reportar tu propio comentario.")
    if reason not in CommentReport.Reason.values:
        raise ValidationError({"reason": "El motivo del reporte no es válido."})
    details = (details or "").strip()
    if len(details) > MAX_TEXT_LENGTH:
        raise ValidationError({"details": f"Los detalles no pueden superar {MAX_TEXT_LENGTH} caracteres."})

    report, created = CommentReport.objects.get_or_create(
        comment=comment,
        reporter=reporter,
        defaults={"reason": reason, "details": details},
    )
    if not created:
        raise ValidationError("Ya reportaste este comentario.")
    return report


@transaction.atomic
def resolve_report(*, report: CommentReport, admin) -> CommentReport:
    """Dismiss a report: it becomes resolved and the comment stays (BR-30)."""
    report = CommentReport.objects.select_for_update().get(pk=report.pk)
    if report.status == CommentReport.Status.RESOLVED:
        raise ValidationError("Este reporte ya fue resuelto.")

    report.status = CommentReport.Status.RESOLVED
    report.resolved_at = timezone.now()
    report.resolved_by = admin
    report.save(update_fields=["status", "resolved_at", "resolved_by"])
    return report



def subscribe(*, citizen, site) -> Subscription:
    """One subscription per citizen and site; a cancelled one is reactivated (BR-32)."""
    subscription, _ = Subscription.objects.get_or_create(citizen=citizen, construction_site=site)
    if not subscription.is_active:
        subscription.is_active = True
        subscription.save(update_fields=["is_active"])
    return subscription


def unsubscribe(*, citizen, site) -> None:
    """Cancel the subscription without deleting it (BR-32)."""
    Subscription.objects.filter(
        citizen=citizen, construction_site=site, is_active=True
    ).update(is_active=False)



def notify_subscribers(record) -> int:
    """Email the active subscribers when progress or estimated end date changes (BR-33).

    Receives the ProgressRecord published by apps.sites.events and returns how
    many emails were sent.
    """
    site = record.construction_site
    previous = site.progress_records.filter(pk__lt=record.pk).order_by("-pk").first()

    changes = []
    if previous is None or previous.physical_progress != record.physical_progress:
        before = f" (antes: {float(previous.physical_progress):g}%)" if previous else ""
        changes.append(f"- Avance físico: {float(record.physical_progress):g}%{before}")
    if previous is None or previous.estimated_end_date != record.estimated_end_date:
        before = f" (antes: {previous.estimated_end_date:%d/%m/%Y})" if previous else ""
        changes.append(f"- Fecha estimada de fin: {record.estimated_end_date:%d/%m/%Y}{before}")
    if not changes:
        return 0

    emails = list(selectors.list_active_subscribers(site).values_list("email", flat=True))
    body = (
        f"Hola:\n\nLa obra \"{site.name}\" tiene novedades:\n\n"
        + "\n".join(changes)
        + "\n\nRecibes este correo porque estás suscrito a esta obra en DistriMaps. "
        "Puedes cancelar la suscripción cuando quieras."
    )
    return send_email(to=emails, subject=f"Novedades de la obra {site.name}", body=body)