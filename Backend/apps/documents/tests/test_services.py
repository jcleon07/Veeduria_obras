from unittest.mock import patch

from django.core.exceptions import ValidationError
from django.test import TestCase

from apps.documents import services
from apps.participation.tests.factories import make_citizen
from apps.sites.tests.factories import make_entity, make_site


class DisclaimerTests(TestCase):
    """Notice of the petition (BR-34)."""

    def test_includes_the_email_and_the_website(self):
        """It says that DistriMaps does not file it, and where to do it."""
        entity = make_entity(petition_email="pqr@idu.gov.co", petition_url="https://idu.gov.co/pqrs")
        text = services.get_disclaimer(entity)
        self.assertIn("DistriMaps no radica", text)
        self.assertTrue(text.endswith("pqr@idu.gov.co o https://idu.gov.co/pqrs"))

    def test_entity_without_website(self):
        """Only the email is shown."""
        entity = make_entity(petition_email="pqr@idu.gov.co", petition_url=None)
        self.assertTrue(services.get_disclaimer(entity).endswith("entidad: pqr@idu.gov.co"))


class FilenameTests(TestCase):
    """File name of the petition."""

    def test_snake_case_without_accents(self):
        """Lowercase words joined with underscores."""
        ana = make_citizen(first_name="María José", last_name="Ñáñez")
        site = make_site(name="Puente – Calle 153 (Norte)")
        name = services.build_filename(requester=ana, site=site)
        self.assertEqual(name, "maria_jose_nanez_puente_calle_153_norte.pdf")

    def test_citizen_without_name(self):
        """The email is never used in the file name."""
        user = make_citizen(first_name="", last_name="")
        name = services.build_filename(requester=user, site=make_site(name="Puente"))
        self.assertEqual(name, "usuario_puente.pdf")

    def test_long_names_are_shortened(self):
        """Windows does not accept names with more than 255 characters."""
        user = make_citizen(first_name="a" * 150, last_name="b" * 150)
        name = services.build_filename(requester=user, site=make_site(name="c" * 200))
        self.assertLess(len(name), 255)


class CreateDocumentTests(TestCase):
    """PDF of the petition and of the data sheet."""

    def setUp(self):
        """A citizen and a site."""
        self.ana, self.site = make_citizen(), make_site(name="Puente Calle 153")

    def test_petition_is_a_one_page_pdf(self):
        """The letter fits on one page."""
        name, content = services.create_petition(site=self.site, requester=self.ana)
        self.assertEqual(name, "ana_perez_puente_calle_153.pdf")
        self.assertTrue(content.startswith(b"%PDF"))
        self.assertIn(b"/Count 1 ", content)

    def test_petition_uses_the_data_of_the_requester(self):
        """Name, email and notice are sent to the letter (BR-06, BR-34)."""
        with patch("apps.documents.services.generate_petition") as generate:
            services.create_petition(site=self.site, requester=self.ana)
        generate.assert_called_once_with(
            site=self.site,
            requester_name="Ana Pérez",
            requester_email=self.ana.email,
            disclaimer=services.get_disclaimer(self.site.responsible_entity),
        )

    def test_petition_with_symbols_in_the_names(self):
        """Characters like < or & do not break the PDF."""
        user = make_citizen(first_name="<b>Ana", last_name="& Hijos")
        site = make_site(name="Vía <A> & B")
        _, content = services.create_petition(site=site, requester=user)
        self.assertTrue(content.startswith(b"%PDF"))

    def test_petition_with_missing_site_data(self):
        """The letter is written even if contractor, progress or end date are unknown."""
        site = make_site(contractor=None, physical_progress=None, estimated_end_date=None)
        _, content = services.create_petition(site=site, requester=self.ana)
        self.assertTrue(content.startswith(b"%PDF"))

    def test_petition_needs_the_entity_email(self):
        """Without a petition email there is nowhere to send the letter."""
        site = make_site(responsible_entity=make_entity(acronym="SIN", petition_email=""))
        with self.assertRaises(ValidationError):
            services.create_petition(site=site, requester=self.ana)

    def test_site_sheet(self):
        """The name starts with ficha and has no personal data."""
        name, content = services.create_site_sheet(self.site.pk)
        self.assertEqual(name, "ficha_puente_calle_153.pdf")
        self.assertTrue(content.startswith(b"%PDF"))