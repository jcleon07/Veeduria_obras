export type Login = {
    username: string;
    password: string;
};
export type SiteListView = {
    id: string
    name: string
    starDate: string
    type:'PLANNED' | 'IN_PROGRESS' | 'SUSPENDED' | 'FINISHED'
    status:'ROAD' | 'BUILDING'
    locality: string
    physicalProgress: string
    startDate: string
    estimatedEndDate: string
}
    
export type SiteMapView = {
    id: string;
    name: string;
    type:'PLANNED' | 'IN_PROGRESS' | 'SUSPENDED' | 'FINISHED'
    status:'ROAD' | 'BUILDING'
    geometryKind: string;
    geometry: string;
    physicalProgress: string;
}