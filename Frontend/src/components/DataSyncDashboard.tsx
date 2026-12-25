import { useEffect, useState, type ReactNode, type SyntheticEvent } from "react";
import { useNavigate } from "react-router-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import CustomTabPanel from "./CustomTabPanel";
import { ApproveProposalDialog, RejectProposalDialog } from "./ProposalReviewDialogs";
import { usePaginatedList } from "../hooks/usePaginatedList";
import { getDataSyncSummary, getProposals } from "../services/datasyncServices";
import type { ContractPayload, DataSyncSummary, SourceTier, UpdateProposal } from "../types/api.types";
import { formatCurrency } from "../utils/currency";
import { formatDate } from "../utils/dates";

// Cada pestaña pide su lista; funciones fijas para que usePaginatedList no vuelva a pedir en cada render
const getPendingProgress = (page: number) => getProposals({ status: "PENDING", kind: "PROGRESS", page });
const getPendingContracts = (page: number) => getProposals({ status: "PENDING", kind: "CONTRACT", page });
const getPendingNewSites = (page: number) => getProposals({ status: "PENDING", kind: "NEW_SITE", page });
const getAutoApplied = (page: number) => getProposals({ status: "AUTO_APPLIED", page });

const TIER_STYLE: Record<SourceTier, { label: string; className: string }> = {
    1: { label: "Fuente oficial", className: "text-[var(--app-accent-green)] bg-[var(--app-accent-green-soft)]" },
    2: { label: "Fuente confiable", className: "text-[var(--app-accent-blue)] bg-[var(--app-accent-blue-soft)]" },
    3: { label: "Prensa", className: "text-[var(--app-accent-amber)] bg-[var(--app-accent-amber-soft)]" },
};

const FIELD_LABELS: Record<string, string> = {
    budget: "Valor del contrato",
    start_date: "Fecha de inicio",
    contractual_end_date: "Fin contractual",
    contractor: "Contratista",
};

const tabSx = { color: "var(--app-font-color-primary)", fontFamily: "Space Mono, monospace", fontSize: "var(--app-font-size-fourth)" };
const actionSx = { fontFamily: "Space Mono, monospace", fontSize: "var(--app-font-size-fifth)", textTransform: "none", borderRadius: "10px" };
const textClass = "font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]";

const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

// Valor de un campo de contrato para mostrar
function fieldText(field: string, value: unknown): string {
    if (value === null || value === undefined || value === "") return "Sin dato";
    if (field === "budget") return formatCurrency(Number(value));
    if (field.endsWith("_date")) return formatDate(String(value));
    if (field === "contractor" && typeof value === "object") {
        const contractor = value as { name?: string; tax_id?: string | null };
        return contractor.tax_id ? `${contractor.name} (NIT ${contractor.tax_id})` : contractor.name ?? "Sin dato";
    }
    return String(value);
}

// Qué cambia: avance anterior → nuevo, campos del contrato o los datos del contrato nuevo
function ChangeDetails({ proposal }: { proposal: UpdateProposal }) {
    if (proposal.kind === "PROGRESS") {
        const before = proposal.previous.physical_progress;
        return (
            <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-primary)]">
                Avance: {before === null || before === undefined ? "sin dato" : `${Number(before)} %`} → <strong>{Number(proposal.payload.physical_progress)} %</strong>
                {proposal.payload.estimated_end_date ? ` · entrega estimada ${formatDate(String(proposal.payload.estimated_end_date))}` : ""}
            </p>
        );
    }
    if (proposal.kind === "NEW_SITE") {
        const contract = proposal.payload as ContractPayload;
        return (
            <dl className="grid grid-cols-1 gap-x-4 gap-y-1 sm:grid-cols-2">
                {[
                    ["Entidad", contract.entity_name],
                    ["Valor", contract.value ? formatCurrency(Number(contract.value)) : "Sin dato"],
                    ["Inicio · fin", `${formatDate(contract.start_date, "Sin dato")} · ${formatDate(contract.end_date, "Sin dato")}`],
                    ["Contratista", contract.contractor_name || "Sin dato"],
                ].map(([label, value]) => (
                    <div key={label}>
                        <dt className={textClass}>{label}</dt>
                        <dd className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-primary)]">{value}</dd>
                    </div>
                ))}
            </dl>
        );
    }
    return (
        <ul className="flex flex-col gap-1">
            {Object.entries(proposal.payload).map(([field, value]) => (
                <li key={field} className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-primary)]">
                    {FIELD_LABELS[field] ?? field}: {fieldText(field, proposal.previous[field])} → <strong>{fieldText(field, value)}</strong>
                </li>
            ))}
        </ul>
    );
}

function ProposalCard({ proposal, actions, onOpenSite }: { proposal: UpdateProposal; actions?: ReactNode; onOpenSite: (id: number) => void }) {
    const tier = TIER_STYLE[proposal.source_tier];
    const contract = proposal.payload as ContractPayload;
    return (
        <article className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
                {proposal.construction_site ? (
                    <button type="button" onClick={() => onOpenSite(proposal.construction_site!.id)}
                        className="cursor-pointer text-left font-space-mono text-[length:var(--app-font-size-fourth)] font-bold text-[var(--app-link-color)] underline-offset-2 hover:underline">
                        {proposal.construction_site.name}
                    </button>
                ) : (
                    <h3 className="font-space-mono text-[length:var(--app-font-size-fourth)] font-bold text-[var(--app-font-color-primary)]">
                        {contract.object ? contract.object.slice(0, 140) : proposal.external_id}
                    </h3>
                )}
                <span className={`shrink-0 rounded-lg px-2 py-1 font-space-mono text-[12px] font-bold ${tier.className}`}>{tier.label}</span>
            </div>
            <ChangeDetails proposal={proposal} />
            {proposal.evidence && (
                <blockquote className={`border-l-2 border-[var(--app-border-color)] pl-3 italic ${textClass}`}>
                    {proposal.evidence.length > 300 ? `${proposal.evidence.slice(0, 300)}…` : proposal.evidence}
                </blockquote>
            )}
            <p className={textClass}>
                <a href={proposal.source_url} target="_blank" rel="noreferrer" className="text-[var(--app-link-color)] underline">
                    {proposal.source_name}
                </a>
                {proposal.source_date ? ` · publicado ${formatDate(proposal.source_date)}` : ""}
                {` · encontrado ${formatDateTime(proposal.created_at)}`}
                {proposal.kind === "NEW_SITE" ? ` · contrato ${proposal.external_id}` : ""}
            </p>
            {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
        </article>
    );
}

function a11yProps(index: number) {
    return { id: `datasync-tab-${index}`, "aria-controls": `datasync-tabpanel-${index}` };
}

type DataSyncDashboardProps = {
    onPendingCountChange?: (count: number) => void;     // para la tarjeta del panel
};

// Cambios que encontró la actualización automática (SECOP II, páginas oficiales, CCB y prensa) para revisar
export default function DataSyncDashboard({ onPendingCountChange }: DataSyncDashboardProps) {
    const navigate = useNavigate();
    const [tab, setTab] = useState(0);
    const [summary, setSummary] = useState<DataSyncSummary | null>(null);
    const [summaryVersion, setSummaryVersion] = useState(0);
    const [approving, setApproving] = useState<UpdateProposal | null>(null);
    const [rejecting, setRejecting] = useState<UpdateProposal | null>(null);
    const [notice, setNotice] = useState<string | null>(null);

    const progress = usePaginatedList(getPendingProgress, true);
    const contracts = usePaginatedList(getPendingContracts, true);
    const newSites = usePaginatedList(getPendingNewSites, true);
    const automatic = usePaginatedList(getAutoApplied, true);

    useEffect(() => {
        let ignore = false;
        getDataSyncSummary()
            .then((data) => {
                if (ignore) return;
                setSummary(data);
                onPendingCountChange?.(data.pending_total);
            })
            .catch((error) => console.error("Error fetching datasync summary:", error));
        return () => { ignore = true; };
    }, [summaryVersion, onPendingCountChange]);

    const afterReview = (updated: UpdateProposal, message: string) => {
        setApproving(null);
        setRejecting(null);
        setNotice(message);
        progress.reload();
        contracts.reload();
        newSites.reload();
        setSummaryVersion((version) => version + 1);
        if (updated.kind === "NEW_SITE" && updated.construction_site) {
            setNotice(`Obra «${updated.construction_site.name}» creada.`);
        }
    };

    const renderList = (list: ReturnType<typeof usePaginatedList<UpdateProposal>>, emptyMessage: string, withActions: boolean) => (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto [scrollbar-gutter:stable]">
            {list.error && list.items.length === 0 ? (
                <p className={`${textClass} text-[var(--app-input-rejected-color)]`}>No se pudieron cargar los cambios. Intenta de nuevo más tarde.</p>
            ) : list.count === null ? (
                <p role="status" className={textClass}>Cargando cambios...</p>
            ) : list.items.length === 0 ? (
                <p className={textClass}>{emptyMessage}</p>
            ) : (
                list.items.map((proposal) => (
                    <ProposalCard
                        key={proposal.id}
                        proposal={proposal}
                        onOpenSite={(id) => navigate(`/works/${id}`)}
                        actions={withActions && (
                            <>
                                <Button variant="outlined" onClick={() => setRejecting(proposal)}
                                    sx={{ ...actionSx, color: "var(--app-input-rejected-color)", borderColor: "var(--app-input-rejected-color)" }}>
                                    Descartar
                                </Button>
                                <Button variant="outlined" onClick={() => setApproving(proposal)}
                                    sx={{ ...actionSx, color: "var(--app-font-color-primary)", borderColor: "var(--app-border-color)" }}>
                                    {proposal.kind === "NEW_SITE" ? "Ubicar y crear obra" : "Aprobar"}
                                </Button>
                            </>
                        )}
                    />
                ))
            )}
            {list.hasMore && (
                <div className="flex justify-center">
                    <Button onClick={list.loadMore} disabled={list.loadingMore} sx={{ ...actionSx, color: "var(--app-link-color)" }}>
                        {list.loadingMore ? "Cargando..." : "Ver más"}
                    </Button>
                </div>
            )}
        </div>
    );

    const lastRun = summary?.last_run;
    const pendingLabel = (label: string, count: number | null) => (count === null ? label : `${label} (${count})`);

    return (
        <section className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 p-4">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Actualización de datos
                </h2>
                <p className={textClass}>
                    Cambios que encontró la revisión semanal en SECOP II, páginas oficiales, la Cámara de Comercio y prensa.
                    El avance y las obras nuevas solo se aplican cuando los apruebas.
                </p>
                <p className={textClass}>
                    {lastRun
                        ? `Última revisión: ${formatDateTime(lastRun.started_at)}${lastRun.status === "FAILED" ? " (falló)" : ""} · `
                          + `${lastRun.summary.sites_checked ?? 0} obras revisadas · ${lastRun.summary.auto_applied ?? 0} aplicados automáticamente · `
                          + `${lastRun.summary.errors ?? 0} errores`
                        : summary ? "Todavía no se ha ejecutado ninguna revisión." : ""}
                </p>
            </header>
            <Box sx={{ width: "100%", minHeight: 0, flex: 1, display: "flex", flexDirection: "column" }}>
                <Box sx={{ borderBottom: 1, borderColor: "var(--app-divider-color)" }}>
                    <Tabs value={tab} onChange={(_: SyntheticEvent, value: number) => setTab(value)} aria-label="Cambios por revisar"
                        variant="scrollable" allowScrollButtonsMobile>
                        <Tab label={pendingLabel("Avance", progress.count)} {...a11yProps(0)} sx={tabSx} />
                        <Tab label={pendingLabel("Contratos", contracts.count)} {...a11yProps(1)} sx={tabSx} />
                        <Tab label={pendingLabel("Obras nuevas", newSites.count)} {...a11yProps(2)} sx={tabSx} />
                        <Tab label="Aplicados automáticamente" {...a11yProps(3)} sx={tabSx} />
                    </Tabs>
                </Box>
                <CustomTabPanel value={tab} index={0}>
                    {renderList(progress, "No hay avances por revisar.", true)}
                </CustomTabPanel>
                <CustomTabPanel value={tab} index={1}>
                    {renderList(contracts, "No hay diferencias de contrato por revisar.", true)}
                </CustomTabPanel>
                <CustomTabPanel value={tab} index={2}>
                    {renderList(newSites, "No hay contratos nuevos por revisar.", true)}
                </CustomTabPanel>
                <CustomTabPanel value={tab} index={3}>
                    {renderList(automatic, "Todavía no se ha aplicado ningún dato automáticamente.", false)}
                </CustomTabPanel>
            </Box>
            <ApproveProposalDialog key={`approve-${approving?.id ?? "none"}`} proposal={approving} onClose={() => setApproving(null)}
                onDone={(updated) => afterReview(updated, "Cambio aplicado a la obra.")} />
            <RejectProposalDialog key={`reject-${rejecting?.id ?? "none"}`} proposal={rejecting} onClose={() => setRejecting(null)}
                onDone={(updated) => afterReview(updated, "Cambio descartado.")} />
            <Snackbar open={notice !== null} autoHideDuration={4000} onClose={() => setNotice(null)} message={notice}
                anchorOrigin={{ vertical: "bottom", horizontal: "center" }} />
        </section>
    );
}
