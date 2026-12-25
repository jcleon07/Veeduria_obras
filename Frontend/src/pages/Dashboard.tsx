import CardsDashboard from "../components/CardsDashboard";
import { useEffect, useState } from "react";
import WorksDashboard from "../components/WorksDashboard";
import ModerationDashboard from "../components/ModerationDashboard";
import DataSyncDashboard from "../components/DataSyncDashboard";
import { getDataSyncSummary } from "../services/datasyncServices";
import { Avatar } from "@mui/material";
import imgDashboard from "../assets/dashboard.png";
import { getSiteStatsByLocality } from "../services/sitesServices";
import { getReports } from "../services/participationServices";
import type { SiteStatus } from "../types/api.types";
import { usePageTitle } from "../hooks/usePageTitle";

const cardObras =
    {
        id: 1,
        title: "Seguimiento de Obras",
        subTitle: "Obras sin",
        subTitle2: "finalizar",
    }
const cardUsuarios =
    {
        id: 2,
        title: "Moderación de contenido",
        subTitle: "Reportes",
        subTitle2: "activos",
    }

const cardDatos =
    {
        id: 3,
        title: "Actualización de datos",
        subTitle: "Cambios",
        subTitle2: "por revisar",
    }

const UNFINISHED_STATUSES: SiteStatus[] = ["PLANNED", "IN_PROGRESS", "SUSPENDED"];


export default function Dashboard() {
    usePageTitle("Panel de control");
    const [selectedCard, setSelectedCard] = useState<number | null>(null);
    // null mientras carga o si falla: la tarjeta muestra "—"
    const [unfinishedSites, setUnfinishedSites] = useState<number | null>(null);
    const [pendingReports, setPendingReports] = useState<number | null>(null);
    const [pendingChanges, setPendingChanges] = useState<number | null>(null);

    useEffect(() => {
        let ignore = false;
        // Planeadas + en progreso + suspendidas, igual que "Total sin finalizar" en WorksDashboard
        getSiteStatsByLocality()
            .then((stats) => {
                if (ignore) return;
                setUnfinishedSites(stats.reduce(
                    (sum, locality) => sum + UNFINISHED_STATUSES.reduce((acc, status) => acc + locality.counts[status], 0),
                    0,
                ));
            })
            .catch(() => { /* la tarjeta se queda en "—" */ });
        // Solo hace falta el count de la primera página
        getReports({ status: "PENDING", page: 1 })
            .then((page) => { if (!ignore) setPendingReports(page.count); })
            .catch(() => { /* la tarjeta se queda en "—" */ });
        // Cambios del scraper que esperan revisión
        getDataSyncSummary()
            .then((summary) => { if (!ignore) setPendingChanges(summary.pending_total); })
            .catch(() => { /* la tarjeta se queda en "—" */ });
        return () => { ignore = true; };
    }, []);

    return (
        // Escritorio (lg), como antes: a la izquierda el título y las tarjetas, a la derecha el panel de la tarjeta elegida.
        // Móvil y tablet: todo apilado (título, tarjetas, panel) y la página hace scroll.
        <div className="flex h-full w-full flex-col gap-4 overflow-y-auto p-3 sm:p-6 lg:flex-row lg:overflow-hidden">
            <div className="flex shrink-0 flex-col gap-3 lg:min-w-56 lg:flex-[2] lg:overflow-y-auto">
                <h1 className="px-1 font-space-mono text-[length:var(--app-font-size-second)] font-bold text-[var(--app-font-color-primary)] lg:p-4">
                    Panel de control
                </h1>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-1">
                    <CardsDashboard
                        id={cardObras.id}
                        title={cardObras.title}
                        numberDashboard={unfinishedSites ?? "—"}
                        subtitle={cardObras.subTitle}
                        subtitle2={cardObras.subTitle2}
                        selected={selectedCard === cardObras.id}
                        onSelect={setSelectedCard}
                    />
                    <CardsDashboard
                        id={cardUsuarios.id}
                        title={cardUsuarios.title}
                        numberDashboard={pendingReports ?? "—"}
                        subtitle={cardUsuarios.subTitle}
                        subtitle2={cardUsuarios.subTitle2}
                        selected={selectedCard === cardUsuarios.id}
                        onSelect={setSelectedCard}
                    />
                    <CardsDashboard
                        id={cardDatos.id}
                        title={cardDatos.title}
                        numberDashboard={pendingChanges ?? "—"}
                        subtitle={cardDatos.subTitle}
                        subtitle2={cardDatos.subTitle2}
                        selected={selectedCard === cardDatos.id}
                        onSelect={setSelectedCard}
                    />
                </div>
            </div>
            <div className="flex min-h-[32rem] shrink-0 flex-col overflow-hidden lg:min-h-0 lg:min-w-0 lg:flex-[7] lg:shrink">
                <div className="flex min-w-0 h-full border-[1.5px] border-box border-[var(--app-border-color)] rounded-xl gap-1">
                {selectedCard === null && (
                    <div className="flex flex-col items-center justify-center w-full h-full gap-4 p-4 text-center">
                        <h2 className="font-space-mono text-[length:var(--app-font-size-first)] font-bold text-[var(--app-font-color-primary)]">
                            Selecciona una opción
                        </h2>
                        <p className="font-space-mono text-[length:var(--app-font-size-fourth)] font-normal text-[var(--app-font-color-secondary)] text-justify">
                            Para ver más detalles, selecciona una de las opciones del panel de control.
                        </p>
                        <Avatar sx={{ width: 140, height: 140, border: '1.5px solid var(--app-border-color)'}}
                        src={imgDashboard} />
                    </div>
                )}
                {selectedCard === 1 && <WorksDashboard onUnfinishedCountChange={setUnfinishedSites} />}
                {selectedCard === 2 && <ModerationDashboard onPendingCountChange={setPendingReports} />}
                {selectedCard === 3 && <DataSyncDashboard onPendingCountChange={setPendingChanges} />}
                </div>
            </div>
        </div>
    );
}