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

export type SiteType = 'ROAD' | 'BUILDING';
export type SiteStatus = 'PLANNED' | 'IN_PROGRESS' | 'SUSPENDED' | 'FINISHED';
export type GeometryKind = 'POINT' | 'LINE';
export type Locality = {
    id: number;
    name: string;
    code: string;
};
// site_count cuenta todas las obras de la localidad, también las finalizadas
export type LocalityWithCount = Locality & {
    site_count: number;
};
// GET sites/stats/by-locality/ (solo administradores): cuenta todas las obras, también las
// planeadas sin fecha de inicio que el listado público no incluye
export type LocalityStatusCount = Locality & {
    counts: Record<SiteStatus, number>;
    total: number;
};
export type Contractor = {
    id:number;
    name:string;
    tax_id: string;
};
export type Geometry = 
    | { type: 'Point'; coordinates: [number, number] }
    | { type:'LineString'; coordinates: [number, number][] };
export type Milestone = {
    id: number;
    name:string;
    planned_date:string;
    actual_date:string | null;
    is_completed: boolean;
};
export type SiteImage = {
    id: number;
    image: string;
    caption: string | null;
    uploaded_at: string;
};
export type RoadClosure = {
    id: number;
    road_section_kind: GeometryKind;
    road_section: Geometry;
    description: string;
    start_date: string;
    end_date: string | null;
};
export type ResponsibleEntity = {
    id: number;
    name: string;
    acronym: string;
    address: string;
    petition_email: string;
    petition_url: string;
};
export type SiteListItem = {
    id: number;
    name:string;
    type: SiteType;
    status: SiteStatus;
    locality: Locality;
    physical_progress: number;
    start_date: string | null;
    estimated_end_date: string;
};
export type Paginated<T> = {
    count: number;
    next: string | null;
    previous: string | null;
    results: T[];
};

export type SiteOrderingField = 'name' | 'start_date' | 'estimated_end_date' | 'physical_progress' | 'budget';
export type SiteOrdering = SiteOrderingField | `-${SiteOrderingField}`;

export type SiteFilters = {
    locality?: number;
    status?: SiteStatus;
    type?:SiteType;
    contractor?: number;
    responsible_entity?: number;
    search?: string;
    ordering?: SiteOrdering;
    page?: number;
    include_inactive?: boolean;     // solo administradores: también finalizadas y planeadas sin fecha de inicio
};
export type SingleSite = SiteListItem & {
    budget: number | null;              // opcionales al crear la obra
    contractor: Contractor | null;
    contractual_end_date: string | null;
    description: string;
    geometry_kind: GeometryKind;
    geometry: Geometry;
    performance_index: number | null;
    data_source: string;
    last_data_update: string;
    planned_progress: number | null;
    responsible_entity: ResponsibleEntity;
    milestones: Milestone[];
    images: SiteImage[];
    active_road_closures: RoadClosure[];
};
export type ProgressRecord = {
    id: number;
    recorded_at: string;
    physical_progress: number;
    estimated_end_date: string;
};
export type SiteCreate = {
    name: string;
    description: string;
    type: SiteType;
    status: SiteStatus;
    geometry_kind: GeometryKind;
    geometry: Geometry;
    locality: number;
    responsible_entity: number;
    data_source: string;
    budget?: number | null;
    start_date?: string | null;
    contractual_end_date?: string | null;
    estimated_end_date?: string | null;
    contractor?: number | null; 
};
// Una calificación de una obra (participation). No incluye quién calificó.
export type SiteRating = {
    id: number;
    score: number;          // entero de 0 a 5
    created_at: string;
};
export type SiteAverage = {
    average: number | null;
    count: number;
}
export type SiteComment = {
    id: number;
    author_name: string;
    text: string;
    published_at: string;
    is_mine: boolean;
};
export type UserComment = SiteComment & {
    construction_site: { id: number; name: string };
};

// GET participation/me/subscriptions/ (solo ciudadanos): obras que sigue el ciudadano.
// El backend solo lista las activas; una suscripción por obra.
export type SiteSubscription = {
    id: number;
    construction_site: { id: number; name: string };
    created_at: string;
    is_active: boolean;
};

export type ReportReason = "OFFENSIVE" | "FALSE_INFORMATION" | "SPAM" | "OTHER";
export type ReportStatus = "PENDING" | "RESOLVED";

export type CommentReport = {
    id: number;
    reason: ReportReason;
    details: string | null;
    status: ReportStatus;
    created_at: string;
};

export type ModerationReport = CommentReport & {
    resolved_at: string | null;
    comment: UserComment;              // ya lo tienes: comentario + construction_site
    reporter_name: string;
    resolved_by_name: string | null;
};

// GET participation/reports/stats/by-month/: reportes creados por mes, el más antiguo primero
export type ReportMonthCount = {
    month: string;      // "YYYY-MM"
    total: number;
    pending: number;
    resolved: number;
};
export type SiteMapItem = {
    id: number;
    name: string;
    type: SiteType;
    status: SiteStatus;
    geometry_kind: GeometryKind;
    geometry: Geometry;
    physical_progress: number | null;
};

// ---- Escrituras del administrador (sites/) ----
// PATCH sites/<id>/: los mismos campos que al crear, menos estimated_end_date,
// que solo cambia al registrar avance (BR-22)
export type SiteUpdate = Partial<Omit<SiteCreate, "estimated_end_date">>;
// POST sites/<id>/progress/: el avance no puede bajar; al llegar a 100 la obra queda finalizada
export type ProgressCreate = {
    physical_progress: number;
    estimated_end_date: string;
};
// POST sites/<id>/milestones/: actual_date no puede ser futura (BR-23)
export type MilestoneCreate = {
    name: string;
    planned_date: string;
    actual_date?: string | null;
};
// POST sites/<id>/road-closures/: sin end_date el cierre queda indefinido (BR-24)
export type RoadClosureCreate = {
    road_section_kind: GeometryKind;
    road_section: Geometry;
    description: string;
    start_date: string;
    end_date?: string | null;
};

// ---- Actualización automática (datasync/, solo administradores) ----
export type ProposalKind = "CONTRACT" | "PROGRESS" | "NEW_SITE";
export type ProposalStatus = "PENDING" | "APPLIED" | "AUTO_APPLIED" | "REJECTED" | "SUPERSEDED";
export type SourceTier = 1 | 2 | 3;     // 1 oficial, 2 confiable (CCB), 3 prensa

// Contrato de SECOP II tal como llega en una propuesta de obra nueva
export type ContractPayload = {
    reference: string;
    entity_name?: string;
    status?: string;
    object?: string;
    value?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    signed_at?: string | null;
    contractor_name?: string;
    contractor_tax_id?: string;
    url?: string;
};

export type UpdateProposal = {
    id: number;
    kind: ProposalKind;
    status: ProposalStatus;
    construction_site: { id: number; name: string; status: SiteStatus } | null;
    payload: Record<string, unknown>;       // valores propuestos (según kind)
    previous: Record<string, unknown>;      // valores que tenía la obra
    source_name: string;
    source_url: string;
    source_tier: SourceTier;
    source_date: string | null;
    evidence: string;
    external_id: string;
    created_at: string;
    reviewed_at: string | null;
    reviewed_by_name: string | null;
    review_note: string;
};

export type ProposalFilters = { status?: ProposalStatus; kind?: ProposalKind; page?: number };

// POST datasync/proposals/<id>/approve/: los datos de obra nueva solo hacen falta para NEW_SITE
export type ProposalApproval = {
    note?: string;
    estimated_end_date?: string | null;
    name?: string;
    type?: SiteType;
    locality?: number;
    responsible_entity?: number;
    latitude?: number;
    longitude?: number;
};

export type SyncRun = {
    id: number;
    started_at: string;
    finished_at: string | null;
    status: "RUNNING" | "SUCCESS" | "FAILED";
    discovery: boolean;
    summary: Partial<Record<"sites_checked" | "auto_applied" | "proposals" | "new_sites" | "errors", number>>;
};

export type DataSyncSummary = {
    pending: Record<ProposalKind, number>;
    pending_total: number;
    last_run: SyncRun | null;
};
