import { useEffect } from "react";

const APP_NAME = "DistriMaps";

// WCAG 2.4.2: cada página con su propio título en la pestaña, p. ej. "Obras · DistriMaps".
// Los lectores de pantalla lo anuncian al cambiar de página. Sin título (o vacío) queda solo "DistriMaps".
export function usePageTitle(title?: string | null) {
    useEffect(() => {
        document.title = title ? `${title} · ${APP_NAME}` : APP_NAME;
    }, [title]);
}
