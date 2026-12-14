import { apiBackend } from "../adapters/api";
import type { SiteRating, SiteAverage } from "../types/api.types";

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
