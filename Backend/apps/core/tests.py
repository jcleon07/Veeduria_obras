from smtplib import SMTPException
from unittest import mock

from django.core import mail
from django.test import SimpleTestCase, override_settings

from .services import send_email


@override_settings(
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
    DEFAULT_FROM_EMAIL="DistriMaps <no-reply@distrimaps.local>",
)
class SendEmailTests(SimpleTestCase):
    def test_sends_to_one_address(self):
        sent = send_email(to="ana@example.com", subject="Avance registrado", body="La obra avanzó.")
        self.assertEqual(sent, 1)
        self.assertEqual(len(mail.outbox), 1)
        message = mail.outbox[0]
        self.assertEqual(message.to, ["ana@example.com"])
        self.assertEqual(message.subject, "Avance registrado")
        self.assertEqual(message.body, "La obra avanzó.")
        self.assertEqual(message.from_email, "DistriMaps <no-reply@distrimaps.local>")

    def test_each_recipient_gets_a_separate_message(self):
        sent = send_email(to=["ana@example.com", "luis@example.com"], subject="S", body="B")
        self.assertEqual(sent, 2)
        self.assertEqual([m.to for m in mail.outbox], [["ana@example.com"], ["luis@example.com"]])
        for message in mail.outbox:
            self.assertEqual(message.cc, [])
            self.assertEqual(message.bcc, [])

    def test_empty_and_repeated_addresses_are_skipped(self):
        sent = send_email(to=["ana@example.com", "", "  ", "ana@example.com"], subject="S", body="B")
        self.assertEqual(sent, 1)
        self.assertEqual(len(mail.outbox), 1)

    def test_no_recipients_sends_nothing(self):
        self.assertEqual(send_email(to=[], subject="S", body="B"), 0)
        self.assertEqual(len(mail.outbox), 0)

    def test_html_alternative(self):
        send_email(to="ana@example.com", subject="S", body="Texto", html_body="<p>Texto</p>")
        self.assertEqual(mail.outbox[0].alternatives[0][0], "<p>Texto</p>")
        self.assertEqual(mail.outbox[0].alternatives[0][1], "text/html")

    def test_a_failed_message_is_logged_and_the_rest_are_sent(self):
        original_send = mail.EmailMultiAlternatives.send
        calls = {"n": 0}

        def flaky_send(message, *args, **kwargs):
            calls["n"] += 1
            if calls["n"] == 1:
                raise SMTPException("server down")
            return original_send(message, *args, **kwargs)

        with mock.patch("apps.core.services.EmailMultiAlternatives.send", flaky_send):
            with self.assertLogs("apps.core.services", level="ERROR"):
                sent = send_email(to=["ana@example.com", "luis@example.com"], subject="S", body="B")
        self.assertEqual(sent, 1)
        self.assertEqual([m.to for m in mail.outbox], [["luis@example.com"]])

    def test_connection_failure_is_logged_and_returns_zero(self):
        with mock.patch("apps.core.services.get_connection", side_effect=OSError("no smtp")):
            with self.assertLogs("apps.core.services", level="ERROR"):
                self.assertEqual(send_email(to="ana@example.com", subject="S", body="B"), 0)
