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
    const [count, setCount] = useState<number | null>(null);   // total del backend
    const [version, setVersion] = useState(0);                  // cambia con reload()

    useEffect(() => {
        if (!enabled) return;
        let ignore = false;
        fetchPage(1)
            .then((data) => {
                if (!ignore) {
                    setItems(data.results);
                    setCount(data.count);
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
    }, [fetchPage, enabled, version]);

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
            setCount(data.count);
            setNextPage(data.next ? nextPage + 1 : null);
        } catch (err) {
            console.error("Error fetching next page:", err);
        } finally {
            setLoadingMore(false);
        }
    };

    // Quita de la lista los elementos que cumplan la condición (p. ej. después de borrarlos en el backend)
    const removeWhere = (predicate: (item: T) => boolean) => {
        const removed = items.filter(predicate).length;
        setItems((prev) => prev.filter((item) => !predicate(item)));
        if (removed > 0) setCount((current) => (current === null ? current : Math.max(0, current - removed)));
    };

    // Vuelve a pedir la primera página
    const reload = () => setVersion((current) => current + 1);

    return { items, count, hasMore: nextPage !== null, loadMore, loadingMore, error, removeWhere, reload };
}
