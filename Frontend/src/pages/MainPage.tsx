import { useEffect, useState } from "react";
import SearchBar from "../components/SearchBar";
import LeafMap from "../components/LeafMap";
import { getSitesMap } from "../services/sitesServices";
import type { SiteFilters, SiteMapItem } from "../types/api.types";

export default function MainPage() {
    /** Página de inicio: la barra de búsqueda filtra las obras del mapa. */
    const [filters, setFilters] = useState<SiteFilters>({});
    const [sites, setSites] = useState<SiteMapItem[]>([]);

    useEffect(() => {
        let ignore = false;
        getSitesMap(filters)
            .then((data) => { if (!ignore) setSites(data); })
            .catch((error) => console.error("Error fetching map sites:", error));
        return () => { ignore = true; };
    }, [filters]);

    return (
        <main className="flex h-full w-full flex-col overflow-hidden p-1">
            <div className="shrink-0 p-2">
                <SearchBar filters={filters} onFiltersChange={setFilters} />
            </div>
            <div className="min-h-0 flex-1 p-2">
                <LeafMap sites={sites} />
            </div>
        </main>
    );
}