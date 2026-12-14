import { apiBackend } from "../adapters/api.ts"
import { type SiteListItem, type Paginated, type SiteFilters, type SiteStatus, type SingleSite, type ProgressRecord, type LocalityWithCount } from "../types/api.types";


export const getSiteListView = async (filters: SiteFilters = {}): Promise<Paginated<SiteListItem>> => {
    const response = await apiBackend.get<Paginated<SiteListItem>>("sites/", filters);
    return response.data;
};

export type SiteStatusCounts = Record<Exclude<SiteStatus, "FINISHED">, number>;

export const getSiteStatusCounts = async (): Promise<SiteStatusCounts> => {
    const [planned, inProgress, suspended] = await Promise.all([
        getSiteListView({ status: "PLANNED" }),
        getSiteListView({ status: "IN_PROGRESS" }),
        getSiteListView({ status: "SUSPENDED" }),
    ]);
    return {
        PLANNED: planned.count,
        IN_PROGRESS: inProgress.count,
        SUSPENDED: suspended.count,
    };
};

export const getSingleSite = async(id:number):Promise<SingleSite> => {
    const response = await apiBackend.get<SingleSite>(`sites/${id}/`);
    return response.data;
}

export const geSiteProgress = async (id: number): Promise<ProgressRecord[]> => {
    const response = await apiBackend.get<ProgressRecord[]>(`sites/${id}/progress`)
    return response.data;
}

export const getLocalities = async (): Promise<LocalityWithCount[]> => {
    const response = await apiBackend.get<LocalityWithCount[]>("sites/localities/");
    return response.data;   // arreglo directo (no paginado), ordenado por nombre
};
