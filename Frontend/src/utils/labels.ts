import type { SiteStatus } from "../types/api.types";

// Texto en español para cada estado de obra que envía la API
export const STATUS_LABELS: Record<SiteStatus, string> = {
    PLANNED: "Planeada",
    IN_PROGRESS: "En progreso",
    SUSPENDED: "Suspendida",
    FINISHED: "Finalizada",
};
