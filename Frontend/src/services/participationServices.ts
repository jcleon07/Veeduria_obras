import { apiBackend } from "../adapters/api";
import type { SiteRating, SiteAverage, SiteComment, Paginated, UserComment, SiteSubscription, CommentReport, ModerationReport, ReportMonthCount, ReportReason, ReportStatus } from "../types/api.types";

// Público: todas las calificaciones de la obra, de la más reciente a la más antigua (sin paginar)
export const getSiteRatings = async (siteId: number): Promise<SiteRating[]> => {
    const response = await apiBackend.get<SiteRating[]>(`participation/sites/${siteId}/ratings/`);
    return response.data;
};

export const postSiteRating = async (siteId: number, score: number): Promise<SiteRating> => {
    const response = await apiBackend.post<SiteRating, { score: number }>(
        `participation/sites/${siteId}/ratings/`,
        { score },
    );
    return response.data;
};

export const getSitesAverage = async (siteId:number):Promise<SiteAverage> => {
    const response = await apiBackend.get<SiteAverage>(`participation/sites/${siteId}/rating/`)
    return response.data;
}

// Público: comentarios de la obra, del más reciente al más antiguo, 20 por página (?page=N)
export const getSiteComments = async (siteId: number, page = 1): Promise<Paginated<SiteComment>> => {
    const response = await apiBackend.get<Paginated<SiteComment>>(
        `participation/sites/${siteId}/comments/`,
        { page },
    );
    return response.data;
};

// Solo ciudadanos: máximo 400 caracteres y un comentario por minuto. Devuelve el comentario creado.
export const postSiteComment = async (siteId: number, text: string): Promise<SiteComment> => {
    const response = await apiBackend.post<SiteComment, { text: string }>(
        `participation/sites/${siteId}/comments/`,
        { text },
    );
    return response.data;
};

export const getUserComments = async (page = 1): Promise<Paginated<UserComment>> => {
    const response = await apiBackend.get<Paginated<UserComment>>("participation/me/comments/", { page });
    return response.data;
};

// Solo ciudadanos: suscripciones activas, de la más reciente a la más antigua, 20 por página (?page=N)
export const getUserSubscriptions = async (page = 1): Promise<Paginated<SiteSubscription>> => {
    const response = await apiBackend.get<Paginated<SiteSubscription>>("participation/me/subscriptions/", { page });
    return response.data;
};

// Solo ciudadanos: si el ciudadano sigue la obra (para mostrar "Agregar" o "Quitar de favoritos")
export const getSubscriptionStatus = async (siteId: number): Promise<boolean> => {
    const response = await apiBackend.get<{ is_subscribed: boolean }>(`participation/sites/${siteId}/subscription/`);
    return response.data.is_subscribed;
};

// Solo ciudadanos: seguir la obra. Si ya la seguía no pasa nada; si la había dejado, se reactiva.
export const subscribeToSite = async (siteId: number): Promise<SiteSubscription> => {
    const response = await apiBackend.post<SiteSubscription, Record<string, never>>(`participation/sites/${siteId}/subscription/`, {});
    return response.data;
};

// Solo ciudadanos: dejar de seguir la obra (204)
export const unsubscribeFromSite = async (siteId: number): Promise<void> => {
    await apiBackend.delete(`participation/sites/${siteId}/subscription/`);
};

// Solo ciudadanos: reportar un comentario ajeno, una vez por comentario. details es opcional (máx. 400).
export const reportComment = async (commentId: number, reason: ReportReason, details = ""): Promise<CommentReport> => {
    const response = await apiBackend.post<CommentReport, { reason: ReportReason; details: string }>(
        `participation/comments/${commentId}/reports/`,
        { reason, details },
    );
    return response.data;
};

// El autor o un administrador: borra el comentario y todos sus reportes (204)
export const deleteComment = async (commentId: number): Promise<void> => {
    await apiBackend.delete(`participation/comments/${commentId}/`);
};

// Solo administradores: reportes para moderar, del más antiguo al más reciente, 20 por página
export const getReports = async ({ status, page = 1 }: { status?: ReportStatus; page?: number } = {}): Promise<Paginated<ModerationReport>> => {
    const response = await apiBackend.get<Paginated<ModerationReport>>("participation/reports/", { status, page });
    return response.data;
};

// Solo administradores: descartar el reporte (queda RESOLVED y el comentario se mantiene)
export const resolveReport = async (reportId: number): Promise<ModerationReport> => {
    const response = await apiBackend.post<ModerationReport, Record<string, never>>(`participation/reports/${reportId}/resolve/`, {});
    return response.data;
};

// Solo administradores: reportes creados por mes en los últimos `months` meses (1 a 24, incluido el actual).
// Los meses sin reportes vienen en 0; los reportes de comentarios eliminados ya no cuentan.
export const getReportsByMonth = async (months = 6): Promise<ReportMonthCount[]> => {
    const response = await apiBackend.get<ReportMonthCount[]>("participation/reports/stats/by-month/", { months });
    return response.data;
};
