// Pesos colombianos sin centavos: 1500000000 -> "$ 1.500.000.000"
const COP = new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });

// Vacío -> `fallback` (el presupuesto es opcional al crear una obra)
export function formatCurrency(value: number | null | undefined, fallback = "—"): string {
    if (value === null || value === undefined || Number.isNaN(value)) return fallback;
    return COP.format(value);
}
