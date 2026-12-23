// Formato de fechas para mostrar: "14 dic 2026".
//
// El backend manda dos tipos de fecha:
// - Fecha con hora (DateTimeField), p. ej. created_at o recorded_at: "2026-12-14T15:30:00-05:00".
//   new Date() la interpreta bien.
// - Solo fecha (DateField), p. ej. start_date o last_data_update: "2026-12-14".
//   new Date("2026-12-14") la toma como medianoche UTC y en Bogotá (UTC-5) mostraría el 13.
//   Por eso esas se arman con año, mes y día en la hora local.

const DATE_ONLY = /^(\d{4})-(\d{2})-(\d{2})$/;

const DATE_FORMAT: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" };

export function parseApiDate(value: string): Date {
    const match = DATE_ONLY.exec(value);
    if (match) {
        const [, year, month, day] = match.map(Number);
        return new Date(year, month - 1, day);
    }
    return new Date(value);
}

// Vacío o inválido -> `fallback` (p. ej. obras planeadas sin fecha de inicio)
export function formatDate(value: string | null | undefined, fallback = "—"): string {
    if (!value) return fallback;
    const date = parseApiDate(value);
    return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString("es-CO", DATE_FORMAT);
}

// Hoy en hora local como "YYYY-MM-DD" (el formato de los <input type="date"> y del backend)
export function todayIso(): string {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}
