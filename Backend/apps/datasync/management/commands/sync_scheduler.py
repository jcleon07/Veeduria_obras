"""Keep running and launch the synchronization every week (the "scheduler" service of docker-compose).

Usage:
    python manage.py sync_scheduler                       # every 7 days
    python manage.py sync_scheduler --interval-days 1

It checks every hour whether the last successful run is older than the interval, so a restart of
the container neither repeats nor skips a run. It waits until the backend has applied the migrations.
"""
import time
from datetime import timedelta

from django.core.management.base import BaseCommand
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.utils import timezone

from apps.datasync import services
from apps.datasync.models import SyncRun

CHECK_EVERY = 60 * 60       # seconds


def migrations_pending() -> bool:
    executor = MigrationExecutor(connection)
    return bool(executor.migration_plan(executor.loader.graph.leaf_nodes()))


def run_is_due(interval: timedelta) -> bool:
    last = SyncRun.objects.filter(status=SyncRun.Status.SUCCESS).order_by("-started_at").first()
    return last is None or timezone.now() - last.started_at >= interval


class Command(BaseCommand):
    help = "Ejecuta la actualización automática de obras cada cierto número de días."

    def add_arguments(self, parser):
        parser.add_argument("--interval-days", type=float, default=7)

    def handle(self, *args, interval_days, **options):
        interval = timedelta(days=interval_days)
        self.stdout.write(f"Actualización automática cada {interval_days:g} día(s).")
        while True:
            try:
                if migrations_pending():
                    self.stdout.write("Esperando a que el backend aplique las migraciones...")
                    time.sleep(60)
                    continue
                if run_is_due(interval):
                    self.stdout.write(f"{timezone.now():%Y-%m-%d %H:%M} · iniciando actualización")
                    result = services.run_sync()
                    self.stdout.write(
                        f"Terminada: {result['proposals']} cambios para revisión, {result['auto_applied']} "
                        f"aplicados, {result['new_sites']} obras nuevas, {result['errors']} errores."
                    )
            except Exception as error:      # keep the service alive; the next check tries again
                self.stderr.write(f"La actualización falló: {error!r}")
            finally:
                connection.close()          # do not keep an idle connection open for an hour
            time.sleep(CHECK_EVERY)
