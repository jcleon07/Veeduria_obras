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
    type LocalityStatusCount,
    type SiteUpdate,
    type ProgressCreate,
    type Milestone,
    type MilestoneCreate,
    type RoadClosure,
    type RoadClosureCreate,
    type SiteImage } from "../types/api.types";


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
    const response = await apiBackend.get<ProgressRecord[]>(`sites/${id}/progress/`)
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

// ---- Escrituras del administrador. El backend valida permisos y reglas; un 400 trae el campo y el mensaje. ----

export const updateSite = async (id: number, data: SiteUpdate): Promise<SingleSite> => {
    const response = await apiBackend.patch<SingleSite, SiteUpdate>(`sites/${id}/`, data);
    return response.data;   // la obra completa, ya actualizada
};

export const registerProgress = async (id: number, data: ProgressCreate): Promise<ProgressRecord> => {
    const response = await apiBackend.post<ProgressRecord, ProgressCreate>(`sites/${id}/progress/`, data);
    return response.data;
};

export const addMilestone = async (siteId: number, data: MilestoneCreate): Promise<Milestone> => {
    const response = await apiBackend.post<Milestone, MilestoneCreate>(`sites/${siteId}/milestones/`, data);
    return response.data;
};

// Sin fecha el backend usa la de hoy
export const completeMilestone = async (milestoneId: number, actualDate?: string): Promise<Milestone> => {
    const response = await apiBackend.post<Milestone, { actual_date?: string }>(
        `sites/milestones/${milestoneId}/complete/`, actualDate ? { actual_date: actualDate } : {});
    return response.data;
};

export const deleteMilestone = async (milestoneId: number): Promise<void> => {
    await apiBackend.delete(`sites/milestones/${milestoneId}/`);
};

export const createRoadClosure = async (siteId: number, data: RoadClosureCreate): Promise<RoadClosure> => {
    const response = await apiBackend.post<RoadClosure, RoadClosureCreate>(`sites/${siteId}/road-closures/`, data);
    return response.data;
};

// Sin fecha el backend usa la de hoy
export const endRoadClosure = async (closureId: number, endDate?: string): Promise<RoadClosure> => {
    const response = await apiBackend.post<RoadClosure, { end_date?: string }>(
        `sites/road-closures/${closureId}/end/`, endDate ? { end_date: endDate } : {});
    return response.data;
};

// multipart/form-data: axios pone el encabezado solo al recibir un FormData
export const uploadSiteImage = async (siteId: number, image: File, caption: string): Promise<SiteImage> => {
    const formData = new FormData();
    formData.append("image", image);
    if (caption.trim() !== "") formData.append("caption", caption.trim());
    const response = await apiBackend.post<SiteImage, FormData>(`sites/${siteId}/images/`, formData);
    return response.data;
};

export const deleteSiteImage = async (imageId: number): Promise<void> => {
    await apiBackend.delete(`sites/images/${imageId}/`);
};
