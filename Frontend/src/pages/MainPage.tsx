import { useEffect, useState } from "react";
import SearchBar from "../components/SearchBar";
import LeafMap from "../components/LeafMap";
import { getSitesMap } from "../services/sitesServices";
import type { SiteFilters, SiteMapItem } from "../types/api.types";
import { usePageTitle } from "../hooks/usePageTitle";

// El orden no cuenta: el mapa no lo usa
const hasActiveFilters = (filters: SiteFilters) =>
    [filters.search, filters.status, filters.type, filters.locality].some((value) => value !== undefined);

export default function MainPage() {
    usePageTitle("Mapa de obras");
    /** Página de inicio: la barra de búsqueda y el menú de filtros eligen las obras que se ven en el mapa. */
    const [filters, setFilters] = useState<SiteFilters>({});
    // Respuesta junto con los filtros que la pidieron: mientras no coincidan con los actuales, se está cargando.
    // Así el mapa conserva las obras anteriores y solo se acerca cuando llegan los nuevos resultados.
    const [result, setResult] = useState<{ filters: SiteFilters | null; sites: SiteMapItem[]; error: boolean }>(
        { filters: null, sites: [], error: false },
    );

    useEffect(() => {
        let ignore = false;
        getSitesMap(filters)
            .then((data) => { if (!ignore) setResult({ filters, sites: data, error: false }); })
            .catch((error) => {
                console.error("Error fetching map sites:", error);
                if (!ignore) setResult({ filters, sites: [], error: true });
            });
        return () => { ignore = true; };
    }, [filters]);

    const { sites, error } = result;
    const loading = result.filters !== filters;
    const filtered = result.filters !== null && hasActiveFilters(result.filters);

    const statusText = loading
        ? "Cargando obras..."
        : error
        ? "No se pudieron cargar las obras. Intenta de nuevo más tarde."
        : sites.length === 0
        ? (filtered ? "No se encontraron obras con esos filtros." : "No hay obras activas para mostrar.")
        : `${sites.length} ${sites.length === 1 ? "obra" : "obras"} en el mapa`;

    // Sin resultados o con error el aviso se pone sobre el mapa para que se vea
    const showOverlay = !loading && (error || sites.length === 0);

    return (
        <div className="flex h-full w-full flex-col overflow-hidden p-1">
            <h1 className="sr-only">Mapa de obras</h1>
            <div className="flex shrink-0 flex-col gap-1 p-2">
                <SearchBar filters={filters} onFiltersChange={setFilters} showOrdering={false} />
                <p
                    role="status"
                    className="px-2 font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]"
                >
                    {statusText}
                </p>
            </div>
            <div className="relative min-h-0 flex-1 p-2">
                <LeafMap sites={sites} fitToSites={filtered} />
                {showOverlay && (
                    <div className="pointer-events-none absolute inset-x-0 top-6 z-[1000] flex justify-center px-4">
                        <p
                            aria-hidden="true" // ya lo anuncia el texto de estado de arriba
                            className="rounded-xl border-[1.5px] border-[var(--app-border-color)] bg-[var(--app-background-color)] px-4 py-2 text-center font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-primary)] shadow"
                        >
                            {statusText}
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
}
