"""Run the synchronization once.

Usage:
    python manage.py sync_sites                    # all the sites with sources + new works in SECOP II
    python manage.py sync_sites --no-discovery     # do not look for new works
    python manage.py sync_sites --site 12 --site 40
    python manage.py sync_sites --dry-run          # does everything but saves nothing

The changes that need review appear in the Django admin, under "Cambios propuestos".
"""
from django.core.management.base import BaseCommand

from apps.datasync import services


class Command(BaseCommand):
    help = "Busca datos nuevos de las obras en SECOP II, páginas oficiales, la CCB y prensa."

    def add_arguments(self, parser):
        parser.add_argument("--no-discovery", action="store_true", help="No buscar obras nuevas en SECOP II.")
        parser.add_argument("--site", type=int, action="append", dest="site_ids", help="Solo esta obra (id). Se puede repetir.")
        parser.add_argument("--dry-run", action="store_true", help="Simular: no guarda ningún cambio.")

    def handle(self, *args, no_discovery, site_ids, dry_run, **options):
        result = services.run_sync(discovery=not no_discovery, site_ids=site_ids, dry_run=dry_run)
        for line in result["log"]:
            self.stdout.write(line)
        self.stdout.write(self.style.SUCCESS(
            f"Obras revisadas: {result['sites_checked']} · aplicados automáticamente: {result['auto_applied']} · "
            f"para revisión: {result['proposals']} · obras nuevas: {result['new_sites']} · errores: {result['errors']}"
        ))
