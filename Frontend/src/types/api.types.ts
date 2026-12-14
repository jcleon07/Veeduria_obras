export type Login = {
    email: string;
    password: string;
};
export type Registration = {
    first_name: string;
    last_name: string;
    email: string;
    password: string;
    terms_accepted: boolean;
}
export type AccountProfile = {
    id: number;
    first_name: string;
    last_name: string;
    email: string;
    role: 'citizen' | 'administrator';
    profile_photo: string | null;
    description: string;
    personal_data_policy_accepted_at: string;
    created_at: string;
}
export type ProfileUpdate = {
    description?: string;
    profile_photo?:File;
}
export type PasswordCodeVerify = {
    email: string;
    code: string;
}
export type PasswordResetConfirm = {
    email: string;
    code: string;
    new_password: string;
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