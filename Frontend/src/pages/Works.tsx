import SearchBar from "../components/SearchBar";
import WorkIcon from "../assets/engineer.svg";
import Lists from "../components/Lists";
import type { SiteFilters, SiteListItem } from "../types/api.types";
import { STATUS_LABELS } from "../utils/labels";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getSiteListView, getSiteStatusCounts } from "../services/sitesServices";
import type { SiteStatusCounts } from "../services/sitesServices";
import StatCard from "../components/StatCard";
import Pagination from "@mui/material/Pagination";
import { usePageTitle } from "../hooks/usePageTitle";


export default function Works() {
    usePageTitle("Obras");
    const PAGE_SIZE = 20;
    const navigate = useNavigate();
    const [works, setWorks] = useState<SiteListItem[]>([]);
    // const [favorites, setFavorites] = useState<SiteListItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [count, setCount] = useState(0);
    const [page, setPage] = useState(1);
    const [filters, setFilters] = useState<SiteFilters>({});

    // Al cambiar la búsqueda o un filtro se vuelve a la primera página
    const handleFiltersChange = (newFilters: SiteFilters) => {
        setFilters(newFilters);
        setPage(1);
    };

    useEffect(() => {
        let ignore = false;
        getSiteListView({ ...filters, page })
            .then((data) => { if (!ignore) {setWorks(data.results); setCount(data.count);} })
            .catch((error) => console.error("Error fetching works:", error))
            .finally(() => { if (!ignore) setLoading(false); });
        return () => { ignore = true; };
    }, [page, filters]);

    const [statusCounts, setStatusCounts] = useState<SiteStatusCounts | null>(null);

    useEffect(() => {
        let ignore = false;
        getSiteStatusCounts()
            .then((counts) => { if (!ignore) setStatusCounts(counts); })
            .catch((error) => console.error("Error fetching status counts:", error));
        return () => { ignore = true; };
    }, []);

    const totalPages = Math.ceil(count / PAGE_SIZE);

    const listItems = works.map((work) => ({
        id: work.id,
        title: work.name,
        primaryDescription: `${work.locality.name} · ${STATUS_LABELS[work.status]}`,
        secondaryDescription: `Avance: ${work.physical_progress}%`,
    }));

    return (
        // Orden en todas las pantallas: título, tres cuadros informativos, búsqueda, lista y paginación.
        // Móvil y tablet: todo apilado y la página hace scroll. Escritorio (lg): título y cuadros en una fila,
        // y la lista ocupa el alto restante con su propio scroll.
        <div className="flex h-full w-full flex-col gap-3 overflow-y-auto p-3 sm:p-6 lg:overflow-hidden">
            <section className="flex shrink-0 flex-col gap-3 lg:flex-row lg:items-stretch">
                <div className="flex min-w-0 flex-col justify-center gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] p-4 lg:flex-[4]">
                    <h1 className="font-space-mono text-[length:var(--app-font-size-second)] font-bold text-[var(--app-font-color-primary)]">
                        Obras activas
                    </h1>
                    <p className="font-space-mono text-[length:var(--app-font-size-fourth)] leading-relaxed text-[var(--app-font-color-secondary)]">
                        Explora y descubre información relevante sobre cada obra, incluyendo detalles técnicos, ubicación y estado actual.
                    </p>
                </div>
                <div className="grid min-w-0 grid-cols-3 gap-2 sm:gap-3 lg:flex-[3]">
                    <StatCard title={STATUS_LABELS.PLANNED} value={statusCounts?.PLANNED ?? null} accentColor="var(--app-accent-blue)" />
                    <StatCard title={STATUS_LABELS.IN_PROGRESS} value={statusCounts?.IN_PROGRESS ?? null} accentColor="var(--app-accent-green)" />
                    <StatCard title={STATUS_LABELS.SUSPENDED} value={statusCounts?.SUSPENDED ?? null} accentColor="var(--app-accent-amber)" />
                </div>
            </section>
            <div className="flex shrink-0 items-center justify-center">
                <SearchBar filters={filters} onFiltersChange={handleFiltersChange} />
            </div>
            {/* En móvil y tablet un alto mínimo para que la lista no quede aplastada; en lg llena el resto */}
            <div className="flex min-h-[24rem] shrink-0 overflow-hidden rounded-2xl border-[1.5px] border-[var(--app-border-color)] lg:min-h-0 lg:flex-1 lg:shrink">
                {loading
                    ? <p role="status" className="m-auto font-space-mono text-[var(--app-font-color-secondary)]">Cargando obras...</p>
                    : works.length === 0
                    ? <p className="m-auto font-space-mono text-[var(--app-font-color-secondary)]">No se encontraron obras con esos filtros.</p>
                    : <Lists values={listItems} onClick={(id) => navigate(`/works/${id}`, {state: id})}
                    icon={<img src={WorkIcon} alt="" style={{ width: '26px', height: '26px', filter: "var(--app-avatar-img-filter)" }} />} />}
            </div>
            <div className="flex shrink-0 items-center justify-center p-1 sm:justify-end">
                <Pagination page={page} count={totalPages} size="small" onChange={(_, value) => setPage(value)} />
            </div>
        </div>
    );
}
