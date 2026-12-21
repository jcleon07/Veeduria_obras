import type { ReportReason, SiteStatus } from "../types/api.types";

// Texto en español para cada estado de obra que envía la API
export const STATUS_LABELS: Record<SiteStatus, string> = {
    PLANNED: "Planeada",
    IN_PROGRESS: "En progreso",
    SUSPENDED: "Suspendida",
    FINISHED: "Finalizada",
};

// Motivos de reporte de un comentario
export const REPORT_REASON_LABELS: Record<ReportReason, string> = {
    OFFENSIVE: "Ofensivo",
    FALSE_INFORMATION: "Información falsa",
    SPAM: "Spam",
    OTHER: "Otro",
};
