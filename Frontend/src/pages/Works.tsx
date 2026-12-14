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


export default function Works() {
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
        <main className="flex flex-col h-screen w-full overflow-hidden gap-2 p-6">
            <div className="flex min-h-0 flex-[3] flex-row items-center gap-4">
                <div className="flex flex-[4] flex-col min-w-0 h-full flex-1 justify-center items-start border-box border-[1.5px] border-[var(--app-border-color)] rounded-2xl g-2 p-4">
                    <div className="flex flex-[1]">
                    <h1 className="h-1/3 font-space-mono text-[length:var(--app-font-size-second)] font-bold text-[var(--app-font-color-primary)]">
                        Obras activas
                    </h1>
                    </div>
                    <div className="flex flex-[2]">
                    <p className="h-2/3 font-space-mono text-[length:var(--app-font-size-fourth)] leading-relaxed text-[var(--app-font-color-secondary)]">
                       Explora y descubre información relevante sobre cada obra, incluyendo detalles técnicos, ubicación y estado actual.  
                    </p>
                    </div>
                </div>
                <div className="flex flex-[3] h-full flex-row gap-3 sm:ml-auto sm:justify-end">
                    <StatCard title={STATUS_LABELS.PLANNED} value={statusCounts?.PLANNED ?? null} accentColor="var(--app-accent-blue)" />
                    <StatCard title={STATUS_LABELS.IN_PROGRESS} value={statusCounts?.IN_PROGRESS ?? null} accentColor="var(--app-accent-green)" />
                    <StatCard title={STATUS_LABELS.SUSPENDED} value={statusCounts?.SUSPENDED ?? null} accentColor="var(--app-accent-amber)" />
                </div>
            </div>
            <div className="flex flex-[2] shrink-0 p-1 items-center justify-center">
                <SearchBar filters={filters} onFiltersChange={handleFiltersChange} />
            </div>
            <div className="flex min-h-0 flex-[10] border-box border-[1.5px] border-[var(--app-border-color)] rounded-2xl overflow-hidden">
                {loading
                    ? <p className="m-auto font-space-mono text-[var(--app-font-color-secondary)]">Cargando obras...</p>
                    : works.length === 0
                    ? <p className="m-auto font-space-mono text-[var(--app-font-color-secondary)]">No se encontraron obras con esos filtros.</p>
                    : <Lists values={listItems} onClick={(id) => navigate(`/works/${id}`, {state: id})}
                    icon={<img src={WorkIcon} alt="Obras" style={{ width: '26px', height: '26px', filter: "brightness(0) invert(1)" }} />} />}
            </div>
            <div className="flex flex-[1] shrink-0 p-1 items-center justify-end">
                <Pagination page={page} count={totalPages} size="small" onChange={(_, value) => setPage(value)} />
            </div>
        </main>
    );
}
