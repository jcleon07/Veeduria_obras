import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { isAxiosError } from "axios";
import Button from "@mui/material/Button";
import Snackbar from "@mui/material/Snackbar";
import { LineChart } from "@mui/x-charts/LineChart";
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CustomTabPanel from "./CustomTabPanel";
import ConfirmDialog from "./ConfirmDialog";
import { usePaginatedList } from "../hooks/usePaginatedList";
import { deleteComment, getReports, getReportsByMonth, resolveReport } from "../services/participationServices";
import type { ModerationReport, ReportMonthCount } from "../types/api.types";
import { REPORT_REASON_LABELS } from "../utils/labels";
import { useCssVariables } from "../hooks/useCssVariables";
import type { SyntheticEvent } from "react";

// Cada pestaña pide su estado; funciones fijas para que usePaginatedList no vuelva a pedir en cada render
const getPendingReports = (page: number) => getReports({ status: "PENDING", page });
const getResolvedReports = (page: number) => getReports({ status: "RESOLVED", page });

const CHART_MONTHS = 6;
// Recibidos y pendientes; los valores reales dependen del tema (index.css)
const SERIES_COLOR_VARS = ["--app-accent-blue", "--app-accent-amber"];
const axisLabelStyle = { fontFamily: 'Space Mono, monospace', fontSize: 'var(--app-font-size-fourth)' };

// "2026-07" -> "jul 2026" (se arma con año y mes para que la zona horaria no lo corra al mes anterior)
const formatMonth = (month: string) => {
    const [year, monthNumber] = month.split("-").map(Number);
    return new Date(year, monthNumber - 1, 1).toLocaleDateString("es-CO", { month: "short", year: "numeric" });
};

const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString("es-CO", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const tabSx = {
    color: 'var(--app-font-color-primary)',
    fontFamily: 'Space Mono, monospace',
    fontSize: 'var(--app-font-size-fourth)',
};

const actionSx = {
    fontFamily: 'Space Mono, monospace',
    fontSize: 'var(--app-font-size-fifth)',
    textTransform: 'none',
    borderRadius: '10px',
};

const textClass = "font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]";

// Tarjeta de un reporte: motivo, quién reportó, el comentario y su obra
function ReportCard({ report, actions, onOpenSite }: { report: ModerationReport; actions?: ReactNode; onOpenSite: (siteId: number) => void }) {
    return (
        <article className="flex flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] p-4 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-space-mono text-[length:var(--app-font-size-fourth)] font-bold text-[var(--app-font-color-primary)]">
                    {REPORT_REASON_LABELS[report.reason]}
                </h3>
                <span className={textClass}>
                    Reportado por {report.reporter_name} · {formatDateTime(report.created_at)}
                </span>
            </div>
            {report.details && <p className={textClass}>Detalles: {report.details}</p>}
            <blockquote className="rounded-xl border-l-4 border-[var(--app-border-color)] bg-[var(--app-list-hover-color)] px-3 py-2">
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-font-color-primary)]">
                    {report.comment.author_name} · {formatDateTime(report.comment.published_at)}
                </p>
                <p className="whitespace-pre-line break-words font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-primary)]">
                    {report.comment.text}
                </p>
                <Button
                onClick={() => onOpenSite(report.comment.construction_site.id)}
                sx={{ ...actionSx, color: 'var(--app-link-color)', px: 0, minWidth: 0 }}
                >
                    Obra: {report.comment.construction_site.name}
                </Button>
            </blockquote>
            {report.status === "RESOLVED" && (
                <p className={textClass}>
                    Descartado por {report.resolved_by_name ?? "un administrador"}
                    {report.resolved_at ? ` · ${formatDateTime(report.resolved_at)}` : ""}
                </p>
            )}
            {actions && <div className="flex flex-wrap justify-end gap-2">{actions}</div>}
        </article>
    );
}

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    'aria-controls': `simple-tabpanel-${index}`,
  };
}

type ModerationDashboardProps = {
    // Avisa al panel cada vez que cambia el número de pendientes (al cargar, descartar o eliminar)
    onPendingCountChange?: (count: number) => void;
};

export default function ModerationDashboard({ onPendingCountChange }: ModerationDashboardProps) { 

    const [value, setValue] = useState(0);
    const handleChange = (event: SyntheticEvent, newValue: number) => {
        void event; setValue(newValue);
    };

    const navigate = useNavigate();
    const pending = usePaginatedList(getPendingReports, true);
    const [receivedColor, pendingColor] = useCssVariables(SERIES_COLOR_VARS);
    useEffect(() => {
        if (pending.count !== null) onPendingCountChange?.(pending.count);
    }, [pending.count, onPendingCountChange]);
    const resolved = usePaginatedList(getResolvedReports, true);
    const [actingReportId, setActingReportId] = useState<number | null>(null);
    const [reportToDeleteComment, setReportToDeleteComment] = useState<ModerationReport | null>(null);
    const [deletingComment, setDeletingComment] = useState(false);
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [notice, setNotice] = useState<string | null>(null);
    const [monthly, setMonthly] = useState<ReportMonthCount[] | null>(null);
    const [monthlyError, setMonthlyError] = useState(false);
    const [monthlyVersion, setMonthlyVersion] = useState(0); // se sube al descartar o eliminar para volver a pedir la gráfica

    useEffect(() => {
        let ignore = false;
        getReportsByMonth(CHART_MONTHS)
            .then((rows) => {
                if (ignore) return;
                setMonthly(rows);
                setMonthlyError(false);
            })
            .catch(() => {
                if (!ignore) setMonthlyError(true);
            });
        return () => { ignore = true; };
    }, [monthlyVersion]);

    // Descartar: el reporte pasa a resueltos y el comentario se mantiene
    const handleResolve = async (report: ModerationReport) => {
        if (actingReportId !== null) return;
        setActingReportId(report.id);
        try {
            await resolveReport(report.id);
            setNotice("Reporte descartado. El comentario se mantiene.");
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            setNotice(
                status === 400 ? "Otro administrador ya había resuelto este reporte."
                : status === 404 ? "El reporte ya no existe (el comentario fue eliminado)."
                : status === 401 || status === 403 ? "Solo los administradores pueden moderar reportes."
                : "No se pudo descartar el reporte. Intenta de nuevo."
            );
            if (status !== 400 && status !== 404) return; // con 400/404 la lista igual está desactualizada
        } finally {
            setActingReportId(null);
        }
        pending.removeWhere((item) => item.id === report.id);
        resolved.reload();
        setMonthlyVersion((version) => version + 1);
    };

    // Eliminar el comentario borra también todos sus reportes (de cualquier ciudadano y estado)
    const handleDeleteComment = async () => {
        if (reportToDeleteComment === null || deletingComment) return;
        setDeletingComment(true);
        setDeleteError(null);
        try {
            await deleteComment(reportToDeleteComment.comment.id);
            setNotice("Comentario eliminado junto con sus reportes.");
        } catch (error) {
            const status = isAxiosError(error) ? error.response?.status : undefined;
            if (status !== 404) {
                setDeleteError(
                    status === 401 || status === 403 ? "Solo los administradores pueden eliminar comentarios ajenos."
                    : "No se pudo eliminar el comentario. Intenta de nuevo."
                );
                setDeletingComment(false);
                return;
            }
            setNotice("El comentario ya había sido eliminado.");
        }
        setDeletingComment(false);
        setReportToDeleteComment(null);
        pending.reload();
        resolved.reload();
        setMonthlyVersion((version) => version + 1);
    };

    const renderList = (
        list: ReturnType<typeof usePaginatedList<ModerationReport>>,
        emptyMessage: string,
        withActions: boolean,
    ) => (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 overflow-y-auto [scrollbar-gutter:stable]">
            {list.error && list.items.length === 0 ? (
                <p className={`${textClass} text-[var(--app-input-rejected-color)]`}>No se pudieron cargar los reportes. Intenta de nuevo más tarde.</p>
            ) : list.count === null ? (
                <p role="status" className={textClass}>Cargando reportes...</p>
            ) : list.items.length === 0 ? (
                <p className={textClass}>{emptyMessage}</p>
            ) : (
                list.items.map((report) => (
                    <ReportCard
                    key={report.id}
                    report={report}
                    onOpenSite={(siteId) => navigate(`/works/${siteId}`)}
                    actions={withActions && (
                        <>
                            <Button
                            variant="outlined"
                            onClick={() => handleResolve(report)}
                            disabled={actingReportId !== null}
                            sx={{ ...actionSx, color: 'var(--app-font-color-primary)', borderColor: 'var(--app-border-color)' }}
                            >
                                {actingReportId === report.id ? "Descartando..." : "Descartar reporte"}
                            </Button>
                            <Button
                            variant="outlined"
                            onClick={() => { setDeleteError(null); setReportToDeleteComment(report); }}
                            disabled={actingReportId !== null}
                            sx={{ ...actionSx, color: 'var(--app-input-rejected-color)', borderColor: 'var(--app-input-rejected-color)' }}
                            >
                                Eliminar comentario
                            </Button>
                        </>
                    )}
                    />
                ))
            )}
            {list.hasMore && (
                <div className="flex justify-center">
                    <Button onClick={list.loadMore} disabled={list.loadingMore} sx={{ ...actionSx, color: 'var(--app-link-color)' }}>
                        {list.loadingMore ? "Cargando..." : "Ver más"}
                    </Button>
                </div>
            )}
        </div>
    );

    const monthLabels = (monthly ?? []).map((row) => formatMonth(row.month));
    const latestMonthTotal = monthly && monthly.length > 0 ? monthly[monthly.length - 1].total : null;

    return (
        <section className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 p-4">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Moderación de contenido
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                    Administra los reportes de obras y usuarios en la plataforma, realiza acciones de moderación según sea necesario.
                </p>
            </header>
            <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col gap-3">
                <Box sx={{ width: '100%', minHeight: 0, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Box sx={{ borderBottom: 1, borderColor: 'var(--app-divider-color)' }}>
                    <Tabs value={value} onChange={handleChange} aria-label="Moderación de reportes" variant="scrollable" allowScrollButtonsMobile>
                    <Tab label="Estadísticas" {...a11yProps(0)} sx={tabSx} />
                    <Tab label={`Pendientes${pending.count !== null ? ` (${pending.count})` : ""}`} {...a11yProps(1)} sx={tabSx} />
                    <Tab label="Resueltos" {...a11yProps(2)} sx={tabSx} />
                    </Tabs>
                </Box>
                <CustomTabPanel value={value} index={0}>
                {/* Scroll propio: en escritorio el panel de Dashboard tiene alto fijo y cortaba la gráfica */}
                <div className="min-h-0 min-w-0 flex-1 overflow-y-auto [scrollbar-gutter:stable]">
                <div className="flex min-w-0 flex-col gap-3 lg:flex-row">
                    {/* min-w-0: sin él la gráfica no puede encogerse y se sale a lo ancho */}
                    <section className="flex min-w-0 flex-[3] flex-col gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] p-4 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div className="min-w-0">
                                <h3 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">Comentarios reportados</h3>
                                <p className="font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-tertiary)]">
                                    {monthlyError ? "No se pudo cargar la gráfica. Intenta de nuevo más tarde." : `Reportes recibidos por mes (últimos ${CHART_MONTHS} meses)`}
                                </p>
                            </div>
                            <div className="shrink-0 rounded-xl border border-[var(--app-accent-blue-soft)] bg-[var(--app-accent-blue-soft)] px-3 py-2 text-right">
                                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-accent-blue)]">Este mes: {latestMonthTotal ?? "—"}</p>
                            </div>
                        </div>
                        <div aria-hidden="true">
                        <LineChart
                            height={330}
                            loading={monthly === null && !monthlyError}
                            localeText={{ loading: "Cargando reportes…", noData: "Sin datos para mostrar" }}
                            slotProps={{
                                legend: {
                                    sx: {
                                        '& .MuiChartsLegend-label': {
                                            fontFamily: '"Space Mono", monospace',
                                            fontSize: 'var(--app-font-size-fourth)',
                                        },
                                    },
                                },
                            }}
                            xAxis={[{ data: monthLabels, scaleType: 'point', label: 'Mes', labelStyle: axisLabelStyle }]}
                            series={[
                                {
                                    data: (monthly ?? []).map((row) => row.total),
                                    curve: 'monotoneX', // no se sale por debajo de 0 como 'natural'
                                    showMark: true,
                                    shape: 'circle',
                                    label: 'Reportes recibidos',
                                    color: receivedColor,
                                },
                                {
                                    data: (monthly ?? []).map((row) => row.pending),
                                    curve: 'monotoneX',
                                    showMark: true,
                                    shape: 'circle',
                                    label: 'Siguen pendientes',
                                    color: pendingColor,
                                },
                            ]}
                            grid={{ horizontal: true }}
                            yAxis={[{ label: 'N de reportes', min: 0, tickMinStep: 1, labelStyle: axisLabelStyle }]}
                        />
                        </div>
                        {/* sr-only va en un div: en Firefox el <caption> de una tabla sr-only no se recorta y se ve encima del título */}
                        <div className="sr-only">
                            <table>
                                <caption>Reportes recibidos y pendientes por mes</caption>
                                <thead><tr><th scope="col">Mes</th><th scope="col">Recibidos</th><th scope="col">Siguen pendientes</th></tr></thead>
                                <tbody>
                                    {(monthly ?? []).map((row) => (
                                        <tr key={row.month}><td>{formatMonth(row.month)}</td><td>{row.total}</td><td>{row.pending}</td></tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </section>
                    <div className="flex min-w-0 flex-[1] flex-col justify-center gap-3">
                        {[
                            { label: "Reportes pendientes", value: pending.count ?? "—", color: "text-[var(--app-accent-amber)]", background: "bg-[var(--app-accent-amber-soft)]" },
                            { label: "Reportes resueltos", value: resolved.count ?? "—", color: "text-[var(--app-accent-blue)]", background: "bg-[var(--app-accent-blue-soft)]" },
                            {
                                label: "Total de reportes",
                                value: pending.count !== null && resolved.count !== null ? pending.count + resolved.count : "—",
                                color: "text-[var(--app-accent-green)]",
                                background: "bg-[var(--app-accent-green-soft)]",
                            },
                        ].map((metric) => (
                            <div
                                key={metric.label}
                                className={`flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-border-color)] p-4 ${metric.background}`}
                            >
                                <span className="font-space-mono font-bold text-[length:var(--app-font-size-third)] text-[var(--app-font-color-secondary)]">
                                    {metric.label}
                                </span>
                                <span className={`font-space-mono text-xl font-bold ${metric.color}`}>
                                    {metric.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
                </div>
                </CustomTabPanel>
                <CustomTabPanel value={value} index={1}>
                    {renderList(pending, "No hay reportes pendientes.", true)}
                </CustomTabPanel>
                <CustomTabPanel value={value} index={2}>
                    {renderList(resolved, "Aún no hay reportes resueltos.", false)}
                </CustomTabPanel>
                </Box>
            </div>
            <ConfirmDialog
            open={reportToDeleteComment !== null}
            title="¿Eliminar comentario?"
            message="Se borrarán el comentario y todos sus reportes, también los de otros ciudadanos. Esta acción no se puede deshacer."
            confirmLabel="Eliminar"
            busy={deletingComment}
            error={deleteError}
            onConfirm={handleDeleteComment}
            onClose={() => setReportToDeleteComment(null)}
            />
            <Snackbar
            open={notice !== null}
            autoHideDuration={4000}
            onClose={() => setNotice(null)}
            message={notice}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            />
        </section>
    );
}
