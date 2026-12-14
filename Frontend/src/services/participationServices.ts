import { apiBackend } from "../adapters/api";
import type { SiteRating, SiteAverage, SiteComment, Paginated, UserComment, SiteSubscription } from "../types/api.types";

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
