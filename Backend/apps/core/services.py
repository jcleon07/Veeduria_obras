"""Services shared by every module.

send_email() is the single way for the modules to send emails (participation
notifications, documents...). accounts keeps its own sender for the password
recovery code for now.

Call it after the database change is committed, so nobody is emailed about
something that was rolled back:

    from django.db import transaction
    from apps.core.services import send_email

    transaction.on_commit(lambda: send_email(to=emails, subject="...", body="..."))
"""
import logging

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, get_connection

logger = logging.getLogger(__name__)


def send_email(*, to, subject, body, html_body=None):
    """Send an email to one or several recipients and return how many were sent.

    - `to`: one address or a list of them. Empty and repeated addresses are skipped.
    - Each recipient gets their own message, so nobody sees the other addresses
      (important when notifying all the subscribers of a site).
    - `html_body` (optional) is sent as an HTML alternative to the plain text.
    - A failure is logged and never raised: an email problem must not break the
      request that triggered it.
    """
    recipients = [to] if isinstance(to, str) else list(to)
    recipients = list(dict.fromkeys(address.strip() for address in recipients if address and address.strip()))
    if not recipients:
        return 0

    sent = 0
    try:
        connection = get_connection()
        connection.open()
    except Exception:
        logger.exception("Could not open the email connection (subject %r)", subject)
        return 0

    try:
        for address in recipients:
            message = EmailMultiAlternatives(
                subject=subject,
                body=body,
                from_email=settings.DEFAULT_FROM_EMAIL,
                to=[address],
                connection=connection,
            )
            if html_body:
                message.attach_alternative(html_body, "text/html")
            try:
                sent += message.send()
            except Exception:
                logger.exception("Could not send the email %r to %s", subject, address)
    finally:
        connection.close()

    return sent
