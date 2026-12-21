import { useSyncExternalStore } from "react";

// Las gráficas de @mui/x-charts necesitan colores ya resueltos (no siempre aceptan var(--...)).
// Este hook lee las variables de <html> y vuelve a leerlas cuando cambian el tema, el contraste
// o el tamaño de letra (themeSelector cambia la clase y el style de <html>).

const SEPARATOR = "|";

function subscribe(onChange: () => void) {
    const observer = new MutationObserver(onChange);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
    return () => observer.disconnect();
}

// `names` debe ser estable (una constante fuera del componente), p. ej. ["--app-chart-1", "--app-chart-2"]
export function useCssVariables(names: readonly string[]): string[] {
    // Se compara como texto para que useSyncExternalStore no vea un valor nuevo en cada render
    const snapshot = useSyncExternalStore(subscribe, () => {
        const style = getComputedStyle(document.documentElement);
        return names.map((name) => style.getPropertyValue(name).trim()).join(SEPARATOR);
    });
    return snapshot.split(SEPARATOR);
}
