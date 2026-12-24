from datetime import date
from decimal import Decimal
from unittest import mock

from django.test import SimpleTestCase

from apps.datasync.models import SourceTier
from apps.datasync.sources import pages, secop, trust

SECOP_ROW = {
    "nombre_entidad": "INSTITUTO DE DESARROLLO URBANO",
    "referencia_del_contrato": "IDU-1771-2023",
    "estado_contrato": "Modificado",
    "objeto_del_contrato": "CONSTRUCCIÓN DE LA AVENIDA FRANCISCO MIRANDA CL. 45",
    "valor_del_contrato": "15720241187",
    "fecha_de_inicio_del_contrato": "2024-02-06T12:00:00.000",
    "fecha_de_fin_del_contrato": "2025-12-25T11:59:00.000",
    "fecha_de_firma": "2023-12-29T00:13:11.992",
    "tipodocproveedor": "NIT",
    "documento_proveedor": "901252860",
    "proveedor_adjudicado": "BELZCON SAS",
    "urlproceso": {"url": "https://community.secop.gov.co/Public/Tendering/OpportunityDetail/Index?noticeUID=CO1.NTC.5199174"},
    "ultima_actualizacion": "2025-08-22T21:44:04.611",
}


class TrustTests(SimpleTestCase):
    def test_government_sites_are_official(self):
        self.assertEqual(trust.classify("https://www.idu.gov.co/page/avenida-68"), (SourceTier.OFFICIAL, "IDU"))
        self.assertEqual(trust.classify("https://calidad.idu.gov.co/blog/x")[0], SourceTier.OFFICIAL)
        self.assertEqual(trust.classify("https://www.transmilenio.gov.co/noticia")[0], SourceTier.OFFICIAL)
        self.assertEqual(trust.classify("https://renobo.com.co/proyecto")[0], SourceTier.OFFICIAL)

    def test_ccb_is_trusted_and_newspapers_are_press(self):
        self.assertEqual(trust.classify("https://www.ccb.org.co/observatorio")[0], SourceTier.TRUSTED)
        self.assertEqual(trust.classify("https://www.eltiempo.com/bogota/obra"), (SourceTier.PRESS, "El Tiempo"))

    def test_other_sites_are_not_accepted(self):
        self.assertIsNone(trust.classify("https://blog-cualquiera.com/obra")[0])
        self.assertIsNone(trust.classify("https://gov.co.example.com/x")[0])
        self.assertIsNone(trust.classify("no es una url")[0])


class FindProgressTests(SimpleTestCase):
    def values(self, text, match_text=""):
        return [f.value for f in pages.find_progress(text, match_text)]

    def test_figure_after_the_word(self):
        self.assertEqual(self.values("El grupo 1 registra un avance del 71,69 %."), [Decimal("71.69")])
        self.assertEqual(self.values("Con corte a junio, reporte de ejecución del 64.37%."), [Decimal("64.37")])

    def test_figure_before_the_word(self):
        self.assertEqual(self.values("La obra ya tiene 99,80% de avance."), [Decimal("99.80")])

    def test_planned_financial_and_received_figures_are_ignored(self):
        text = (
            "El avance programado es de 8,94 %. La ejecución financiera va en 50 %. "
            "Fue recibido en 2024 con un avance del 39,91 %."
        )
        self.assertEqual(self.values(text), [])

    def test_a_number_of_the_name_is_not_taken_as_the_figure(self):
        self.assertEqual(self.values("El avance del grupo 4 es de 80 %."), [Decimal("80")])

    def test_match_text_keeps_only_that_work(self):
        text = "El Grupo 4 tiene 99,80 % de avance. El grupo 8 tiene 80,48 % de avance."
        self.assertEqual(self.values(text, "grupo 8"), [Decimal("80.48")])

    def test_match_text_in_a_list_of_cards(self):
        # Layout of the IDU page of the Av. 68: the name, then the details on separate lines
        text = (
            "Así avanzan cada uno de los grupos\nGrupo 1\nTramo: desde la autopista Sur\nAvance: 80,61 %\n"
            "Fecha de corte: 14 de diciembre de 2026\nGrupo 2\nTramo: desde la calle 18 sur\nAvance:  94,03 %\n"
            "Grupo 10\nAvance: 50 %"
        )
        self.assertEqual(self.values(text, "Grupo 1"), [Decimal("80.61")])
        self.assertEqual(self.values(text, "grupo 2"), [Decimal("94.03")])

    def test_values_over_100_are_ignored(self):
        self.assertEqual(self.values("Un avance del 120 % según el titular."), [])

    def test_best_progress_is_the_highest(self):
        findings = pages.find_progress("Avance del 30 %. Hoy el avance es del 45 %.")
        self.assertEqual(pages.best_progress(findings).value, Decimal("45"))
        self.assertIsNone(pages.best_progress([]))

    def test_html_to_text_skips_scripts(self):
        text = pages.html_to_text("<html><script>var a='avance del 99 %'</script><p>Avance del 10&nbsp;%</p></html>")
        self.assertEqual(self.values(text), [Decimal("10")])


class PublishedDateTests(SimpleTestCase):
    def test_meta_tag(self):
        html = '<meta property="article:published_time" content="2026-07-22T10:00:00-05:00">'
        self.assertEqual(pages.find_published_date(html), date(2026, 7, 22))

    def test_bogota_gov_format_and_long_date(self):
        self.assertEqual(pages.find_published_date("<p>19·MAY·2026</p>"), date(2026, 5, 19))
        self.assertEqual(pages.find_published_date("<p>Bogotá, 3 de diciembre de 2026</p>"), date(2026, 12, 3))

    def test_no_date(self):
        self.assertIsNone(pages.find_published_date("<p>Sin fecha</p>"))


class SecopTests(SimpleTestCase):
    def test_parse_contract(self):
        contract = secop.parse_contract(SECOP_ROW)
        self.assertEqual(contract.reference, "IDU-1771-2023")
        self.assertEqual(contract.value, Decimal("15720241187"))
        self.assertEqual(contract.start_date, date(2024, 2, 6))
        self.assertEqual(contract.end_date, date(2025, 12, 25))
        self.assertEqual(contract.contractor_tax_id, "901252860")
        self.assertTrue(contract.url.startswith("https://community.secop.gov.co/"))
        self.assertEqual(contract.to_json()["value"], "15720241187")

    def test_consortium_without_nit_and_undefined_values(self):
        row = {**SECOP_ROW, "tipodocproveedor": "No Definido", "documento_proveedor": "No Definido", "valor_del_contrato": "0"}
        contract = secop.parse_contract(row)
        self.assertEqual(contract.contractor_tax_id, "")
        self.assertIsNone(contract.value)

    @mock.patch("apps.datasync.sources.http.fetch_json")
    def test_get_contract_queries_by_reference(self, fetch_json):
        fetch_json.return_value = [SECOP_ROW]
        self.assertEqual(secop.get_contract("IDU-1771-2023").reference, "IDU-1771-2023")
        params = fetch_json.call_args.args[1]
        self.assertIn("referencia_del_contrato='IDU-1771-2023'", params["$where"])

    @mock.patch("apps.datasync.sources.http.fetch_json", return_value=[])
    def test_get_contract_not_found(self, fetch_json):
        self.assertIsNone(secop.get_contract("NO-EXISTE"))

    def test_quotes_are_escaped(self):
        with mock.patch("apps.datasync.sources.http.fetch_json", return_value=[]) as fetch_json:
            secop.get_contract("X' OR '1'='1")
        self.assertIn("X'' OR ''1''=''1", fetch_json.call_args.args[1]["$where"])

    @mock.patch("apps.datasync.sources.http.fetch_json")
    def test_search_keeps_only_district_entities(self, fetch_json):
        fetch_json.return_value = [
            {**SECOP_ROW, "referencia_del_contrato": "A-1", "nombre_entidad": "ALCALDIA LOCAL DE TEUSAQUILLO"},
            {**SECOP_ROW, "referencia_del_contrato": "B-2", "nombre_entidad": "INSTITUTO DE CAMINOS Y CONSTRUCCIONES DE CUNDINAMARCA - ICCU"},
            {**SECOP_ROW, "referencia_del_contrato": "C-3", "nombre_entidad": "TRANSMILENIO S.A."},
            {**SECOP_ROW, "referencia_del_contrato": "D-4", "nombre_entidad": "INVIAS"},
        ]
        found = secop.search_new_works(signed_since=date(2026, 6, 1), min_value=1)
        self.assertEqual([c.reference for c in found], ["A-1", "C-3"])
        self.assertIn("tipo_de_contrato='Obra'", fetch_json.call_args.args[1]["$where"])
