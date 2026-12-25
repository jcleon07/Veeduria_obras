import { apiBackend } from "../adapters/api.ts";
import type { DataSyncSummary, Paginated, ProposalApproval, ProposalFilters, SyncRun, UpdateProposal } from "../types/api.types";

// Actualización automática de obras (scraper). Todo es solo para administradores.

export const getProposals = async (filters: ProposalFilters = {}): Promise<Paginated<UpdateProposal>> => {
    const response = await apiBackend.get<Paginated<UpdateProposal>>("datasync/proposals/", filters);
    return response.data;   // la más reciente primero
};

// Aplica el cambio a la obra (el backend revisa las reglas: el avance no baja, 100 % finaliza la obra...)
export const approveProposal = async (id: number, data: ProposalApproval = {}): Promise<UpdateProposal> => {
    const response = await apiBackend.post<UpdateProposal, ProposalApproval>(`datasync/proposals/${id}/approve/`, data);
    return response.data;
};

export const rejectProposal = async (id: number, note = ""): Promise<UpdateProposal> => {
    const response = await apiBackend.post<UpdateProposal, { note: string }>(`datasync/proposals/${id}/reject/`, { note });
    return response.data;
};

// Cambios pendientes por tipo y la última ejecución
export const getDataSyncSummary = async (): Promise<DataSyncSummary> => {
    const response = await apiBackend.get<DataSyncSummary>("datasync/summary/");
    return response.data;
};

export const getSyncRuns = async (page = 1): Promise<Paginated<SyncRun>> => {
    const response = await apiBackend.get<Paginated<SyncRun>>("datasync/runs/", { page });
    return response.data;
};
