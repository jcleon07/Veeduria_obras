type StatCardProps = {
    title: string;
    value: number | null;   // null mientras carga
    accentColor: string;    // color del indicador de estado
};

export default function StatCard({ title, value, accentColor }: StatCardProps) {
    return (
        <div
            role="group"
            aria-label={`${title}: ${value ?? "cargando"}`}
            className="flex min-w-0 flex-col justify-between gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] p-2 sm:p-3"
        >
            <div className="flex min-w-0 items-start gap-1.5 sm:items-center sm:gap-2">
                <span
                    aria-hidden="true"
                    className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full sm:mt-0"
                    style={{ backgroundColor: accentColor }}
                />
                {/* En móvil el título puede pasar a dos líneas en vez de cortarse */}
                <span className="min-w-0 break-words font-space-mono text-[length:var(--app-font-size-fifth)] leading-tight text-[var(--app-font-color-secondary)] sm:truncate sm:text-[length:var(--app-font-size-fourth)]">
                    {title}
                </span>
            </div>
            <span className="font-space-mono text-[length:calc(22px*var(--app-font-scale))] font-bold leading-none text-[var(--app-font-color-primary)] sm:text-[length:calc(28px*var(--app-font-scale))]">
                {value ?? "–"}
            </span>
        </div>
    );
}
