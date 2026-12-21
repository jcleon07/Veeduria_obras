import { apiBackend } from "../adapters/api.ts"
import { type SiteListItem, 
    type Paginated, 
    type SiteFilters, 
    type SiteStatus, 
    type SingleSite, 
    type ProgressRecord, 
    type LocalityWithCount, 
    type ResponsibleEntity, 
    type Contractor,
    type SiteCreate,
    type SiteMapItem,
    type LocalityStatusCount } from "../types/api.types";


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

export const getEntities = async (): Promise<ResponsibleEntity[]> => {
    const response = await apiBackend.get<ResponsibleEntity[]>("sites/entities/");
    return response.data;   // arreglo directo (no paginado), ordenado por nombre
};

export const getContractors = async (): Promise<Contractor[]> => {
    const response = await apiBackend.get<Contractor[]>("sites/contractors/");
    return response.data;   // arreglo directo (no paginado), ordenado por nombre
};

export const createSite = async (workData:SiteCreate):Promise<void> =>{
    await apiBackend.post("sites/",workData);
}

// Solo administradores: obras por localidad y estado (todas las localidades, ordenadas por nombre)
export const getSiteStatsByLocality = async (): Promise<LocalityStatusCount[]> => {
    const response = await apiBackend.get<LocalityStatusCount[]>("sites/stats/by-locality/");
    return response.data;
};

export const deleteSites = async (id:number):Promise<void> => {
    await apiBackend.delete(`sites/${id}/`);
}

export const getSitesMap = async (filters: SiteFilters = {}): Promise<SiteMapItem[]> => {
    /** Trae las obras activas con sus coordenadas, según la búsqueda y los filtros. */
    const response = await apiBackend.get<SiteMapItem[]>("sites/map/", filters);
    return response.data;
};