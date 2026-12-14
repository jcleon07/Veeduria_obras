from smtplib import SMTPException
from unittest import mock

from django.core import mail
from django.http import HttpResponse
from django.test import Client, SimpleTestCase, override_settings
from django.urls import path
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.views import APIView

from .errors import GENERIC_MESSAGE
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


# ---------------------------------------------------------------------------
# NFR_05: unexpected errors never expose internal details
# ---------------------------------------------------------------------------

SECRET = "/app/config/settings.py SELECT password FROM auth_user"


class _BrokenApiView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        raise RuntimeError(SECRET)


class _InvalidApiView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        raise ValidationError({"name": ["This field is required."]})


def _broken_django_view(request):
    raise RuntimeError(SECRET)


urlpatterns = [  # used as ROOT_URLCONF by the tests below
    path("api/broken/", _BrokenApiView.as_view()),
    path("api/invalid/", _InvalidApiView.as_view()),
    path("api/plain-broken/", _broken_django_view),
    path("plain-broken/", _broken_django_view),
]
handler500 = "apps.core.errors.server_error"


@override_settings(ROOT_URLCONF=__name__, DEBUG=False)
class SecureErrorHandlingTests(SimpleTestCase):
    def setUp(self):
        self.client = Client(raise_request_exception=False)

    def get_logged(self, url):
        with self.assertLogs("apps.core.errors", "ERROR") as logs:
            response = self.client.get(url)
        return response, "\n".join(logs.output)

    def assert_hides_internals(self, response):
        content = response.content.decode()
        self.assertNotIn(SECRET, content)
        self.assertNotIn("Traceback", content)
        self.assertNotIn("RuntimeError", content)

    def test_api_error_returns_generic_message_and_reference(self):
        response, log = self.get_logged("/api/broken/")
        self.assertEqual(response.status_code, 500)
        self.assertEqual(response.json()["detail"], GENERIC_MESSAGE)
        self.assertEqual(len(response.json()["reference"]), 12)
        self.assert_hides_internals(response)

    def test_log_keeps_the_details_under_the_same_reference(self):
        response, log = self.get_logged("/api/broken/")
        self.assertIn(response.json()["reference"], log)
        self.assertIn(SECRET, log)
        self.assertIn("GET /api/broken/", log)

    def test_each_error_gets_its_own_reference(self):
        first, _ = self.get_logged("/api/broken/")
        second, _ = self.get_logged("/api/broken/")
        self.assertNotEqual(first.json()["reference"], second.json()["reference"])

    def test_known_api_errors_keep_their_answer(self):
        response = self.client.get("/api/invalid/")
        self.assertEqual(response.status_code, 400)
        self.assertEqual(response.json(), {"name": ["This field is required."]})

    def test_error_outside_drf_under_api_answers_json(self):
        response, log = self.get_logged("/api/plain-broken/")
        self.assertEqual(response.status_code, 500)
        self.assertIn(response.json()["reference"], log)
        self.assert_hides_internals(response)

    def test_error_outside_the_api_answers_plain_text(self):
        response, log = self.get_logged("/plain-broken/")
        self.assertEqual(response.status_code, 500)
        self.assertIn("Código de referencia", response.content.decode())
        self.assert_hides_internals(response)
