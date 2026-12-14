import { useEffect, useState } from "react";
import type { Paginated } from "../types/api.types";

// Lista paginada del backend (20 por página) con "Ver más".
// fetchPage debe ser una función estable (p. ej. un servicio importado), porque se usa como dependencia.
// Con enabled = false no se pide nada (p. ej. un endpoint solo para ciudadanos).
export function usePaginatedList<T extends { id: number }>(
    fetchPage: (page: number) => Promise<Paginated<T>>,
    enabled: boolean,
) {
    const [items, setItems] = useState<T[]>([]);
    const [nextPage, setNextPage] = useState<number | null>(null);
    const [loadingMore, setLoadingMore] = useState(false);
    const [error, setError] = useState(false);

    useEffect(() => {
        if (!enabled) return;
        let ignore = false;
        fetchPage(1)
            .then((data) => {
                if (!ignore) {
                    setItems(data.results);
                    setNextPage(data.next ? 2 : null);
                    setError(false);
                }
            })
            .catch((err) => {
                if (!ignore) {
                    console.error("Error fetching paginated list:", err);
                    setError(true);
                }
            });
        return () => { ignore = true; };
    }, [fetchPage, enabled]);

    const loadMore = async () => {
        if (nextPage === null || loadingMore) return;
        setLoadingMore(true);
        try {
            const data = await fetchPage(nextPage);
            // Si la lista cambió entre páginas, los elementos se corren: se evita repetirlos por id
            setItems((prev) => {
                const shown = new Set(prev.map((item) => item.id));
                return [...prev, ...data.results.filter((item) => !shown.has(item.id))];
            });
            setNextPage(data.next ? nextPage + 1 : null);
        } catch (err) {
            console.error("Error fetching next page:", err);
        } finally {
            setLoadingMore(false);
        }
    };

    return { items, hasMore: nextPage !== null, loadMore, loadingMore, error };
}
