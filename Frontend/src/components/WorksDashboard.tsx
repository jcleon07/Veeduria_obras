import { useEffect, useState } from "react";
import { PieChart } from "@mui/x-charts/PieChart";
import Box from '@mui/material/Box';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CustomTabPanel from "./CustomTabPanel";
import Cards from "./Cards";
import LocalitySitesDialog from "./LocalitySitesDialog";
import { useNavigate } from "react-router-dom";
import type { SyntheticEvent } from "react";
import type { LocalityStatusCount, SiteStatus } from "../types/api.types";
import { getSiteStatsByLocality } from "../services/sitesServices";
import { STATUS_LABELS } from "../utils/labels";
import { useCssVariables } from "../hooks/useCssVariables";

// Estados que muestra el panel (las finalizadas quedan fuera)
type ActiveStatus = Exclude<SiteStatus, "FINISHED">;
const ACTIVE_STATUSES: ActiveStatus[] = ["PLANNED", "IN_PROGRESS", "SUSPENDED"];

const STATUS_METRIC_STYLE: Record<ActiveStatus, { color: string; background: string }> = {
    PLANNED: { color: "text-[var(--app-accent-blue)]", background: "bg-[var(--app-accent-blue-soft)]" },
    IN_PROGRESS: { color: "text-[var(--app-accent-green)]", background: "bg-[var(--app-accent-green-soft)]" },
    SUSPENDED: { color: "text-[var(--app-accent-amber)]", background: "bg-[var(--app-accent-amber-soft)]" },
};

// Colores de las localidades, definidos por tema en index.css (--app-chart-1 ... --app-chart-8)
const CHART_COLOR_VARS = Array.from({ length: 8 }, (_, index) => `--app-chart-${index + 1}`);

type LocalitySlice = { id: string; label: string; value: number; color: string };

// Una porción por localidad con obras en ese estado. Cada localidad conserva su color en las tres pestañas.
function buildChartData(stats: LocalityStatusCount[], chartColors: string[]): Record<ActiveStatus, LocalitySlice[]> {
    const withSites = stats.filter((locality) => ACTIVE_STATUSES.some((status) => locality.counts[status] > 0));
    const sliceFor = (status: ActiveStatus) =>
        withSites
            .map((locality, index) => ({
                id: String(locality.id),
                label: locality.name,
                value: locality.counts[status],
                color: chartColors[index % chartColors.length],
            }))
            .filter((slice) => slice.value > 0); // la leyenda solo muestra localidades con obras

    return { PLANNED: sliceFor("PLANNED"), IN_PROGRESS: sliceFor("IN_PROGRESS"), SUSPENDED: sliceFor("SUSPENDED") };
}

function a11yProps(index: number) {
  return {
    id: `simple-tab-${index}`,
    'aria-controls': `simple-tabpanel-${index}`,
  };
}

const tabSx = {
    color: 'var(--app-font-color-primary)',
    fontFamily: 'Space Mono, monospace',
    fontSize: 'var(--app-font-size-fourth)',
};

const messageClass = "font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]";

type WorksDashboardProps = {
    // Avisa al panel cuando carga el total, para que la tarjeta muestre la misma cifra
    onUnfinishedCountChange?: (count: number) => void;
};

export default function WorksDashboard({ onUnfinishedCountChange }: WorksDashboardProps) {
    const [stats, setStats] = useState<LocalityStatusCount[] | null>(null);
    const [loadError, setLoadError] = useState(false);
    const [value, setValue] = useState(0);
    // Localidad elegida en la gráfica o en la lista: abre la lista de todas sus obras
    const [selectedLocality, setSelectedLocality] = useState<{ id: number; name: string } | null>(null);
    const navigate = useNavigate();

    useEffect(() => {
        getSiteStatsByLocality()
            .then(setStats)
            .catch((error) => {
                console.error("Error fetching site stats:", error);
                setLoadError(true);
            });
    }, []);

    const handleChange = (event: SyntheticEvent, newValue: number) => {
        void event; setValue(newValue);
    };

    const chartColors = useCssVariables(CHART_COLOR_VARS);
    const chartData = stats ? buildChartData(stats, chartColors) : null;
    // Obras planeadas, en progreso y suspendidas (sin las finalizadas)
    const totalUnfinished = (stats ?? []).reduce(
        (sum, locality) => sum + ACTIVE_STATUSES.reduce((acc, status) => acc + locality.counts[status], 0),
        0,
    );

    useEffect(() => {
        if (stats !== null) onUnfinishedCountChange?.(totalUnfinished);
    }, [stats, totalUnfinished, onUnfinishedCountChange]);

    return (
        <section className="flex h-full min-h-0 w-full min-w-0 flex-col gap-4 overflow-x-hidden overflow-y-auto p-4 [scrollbar-gutter:stable]">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Seguimiento de obras
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                    Obras por localidad según su estado.
                </p>
            </header>
            <div className="grid w-full min-w-0 gap-3">
                <Box sx={{ width: '100%' }}>
                <Box sx={{ borderBottom: 1, borderColor: 'var(--app-divider-color)' }}>
                    <Tabs value={value} onChange={handleChange} aria-label="Estados de las obras" variant="scrollable" allowScrollButtonsMobile>
                        {ACTIVE_STATUSES.map((status, index) => (
                            <Tab key={status} label={STATUS_LABELS[status]} {...a11yProps(index)} sx={tabSx} />
                        ))}
                    </Tabs>
                </Box>
                {ACTIVE_STATUSES.map((status, index) => {
                    const data = chartData?.[status] ?? [];
                    const statusTotal = data.reduce((sum, slice) => sum + slice.value, 0);
                    return (
                        <CustomTabPanel key={status} value={value} index={index}>
                        <div className="flex min-w-0 flex-col gap-3 lg:flex-row">
                        <section className="flex flex-[3] min-w-0 rounded-xl border border-[var(--app-border-color)] p-3">
                            <div className="flex w-full flex-col items-center gap-4 pt-2">
                                {loadError ? (
                                    <p className={`${messageClass} text-[var(--app-input-rejected-color)]`}>
                                        No se pudieron cargar las obras. Intenta de nuevo más tarde.
                                    </p>
                                ) : chartData === null ? (
                                    <p role="status" className={messageClass}>Cargando obras...</p>
                                ) : data.length === 0 ? (
                                    <p className={messageClass}>
                                        No hay obras en estado "{STATUS_LABELS[status].toLowerCase()}".
                                    </p>
                                ) : (
                                    <>
                                        <PieChart
                                            series={[
                                                {
                                                    data,
                                                    innerRadius: '35%',
                                                    outerRadius: '95%',
                                                    paddingAngle: 2,
                                                    cornerRadius: 3,
                                                    arcLabelMinAngle: 15,
                                                },
                                            ]}
                                            hideLegend
                                            height={300}
                                            onItemClick={(_, item) => {
                                                const slice = data[item.dataIndex];
                                                if (slice) setSelectedLocality({ id: Number(slice.id), name: slice.label });
                                            }}
                                            sx={{ width: '100%', maxWidth: 330 }}
                                        />
                                        <p className={messageClass}>Haz clic en una localidad para ver todas sus obras.</p>
                                        <ul className="grid w-full max-w-xl grid-cols-2 gap-x-4 gap-y-2 sm:grid-cols-3">
                                            {data.map((locality) => (
                                                <li key={locality.id} className="min-w-0">
                                                    <button
                                                    type="button"
                                                    onClick={() => setSelectedLocality({ id: Number(locality.id), name: locality.label })}
                                                    title={`Ver todas las obras de ${locality.label}`}
                                                    className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-md px-1 hover:bg-[var(--app-icon-hover-color)]"
                                                    >
                                                    <span className="flex min-w-0 items-center gap-2">
                                                        <span
                                                            aria-hidden="true"
                                                            className="h-3 w-3 shrink-0 rounded-sm"
                                                            style={{ backgroundColor: locality.color }}
                                                        />
                                                        <span className="truncate font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                                                            {locality.label}
                                                        </span>
                                                    </span>
                                                    <span className="shrink-0 font-space-mono text-[length:var(--app-font-size-fifth)] font-bold text-[var(--app-font-color-primary)]">
                                                        {locality.value}
                                                    </span>
                                                    </button>
                                                </li>
                                            ))}
                                        </ul>
                                    </>
                                )}
                            </div>
                        </section>
                            <div className="flex flex-[1] justify-center flex-col gap-3">
                                {[
                                    { label: STATUS_LABELS[status], value: statusTotal, ...STATUS_METRIC_STYLE[status] },
                                    { label: "Total sin finalizar", value: totalUnfinished, color: "text-[var(--app-accent-neutral)]", background: "bg-[var(--app-accent-neutral-soft)]" },
                                ].map((metric) => (
                                    <div
                                        key={metric.label}
                                        className={`flex w-full items-center justify-between gap-3 rounded-xl border border-[var(--app-border-color)] p-4 ${metric.background}`}
                                    >
                                        <span className="font-space-mono font-bold text-[length:var(--app-font-size-third)] text-[var(--app-font-color-secondary)]">
                                            {metric.label}
                                        </span>
                                        <span className={`font-space-mono text-xl font-bold ${metric.color}`}>
                                            {chartData === null ? "—" : metric.value}
                                        </span>
                                    </div>
                                ))}
                                <Cards id={200} title="Agregar obras" description="Agrega una nueva obra en la página" onSelect={()=>navigate("/new-work")} />
                                <Cards id={201} title="Buscar obras" description="Busca, edita y elimina obras en la página" onSelect={()=>navigate("/works")} />
                            </div>
                        </div>
                        </CustomTabPanel>
                    );
                })}
                </Box>
            </div>
            <LocalitySitesDialog
            key={selectedLocality?.id ?? "none"}
            locality={selectedLocality}
            initialStatus={ACTIVE_STATUSES[value]}
            onClose={() => setSelectedLocality(null)}
            />
        </section>
    );
}
