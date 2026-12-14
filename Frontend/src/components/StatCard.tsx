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
            className="flex min-w-0 flex-1 flex-col justify-between gap-2 rounded-2xl border-[1.5px] border-[var(--app-border-color)] p-3"
        >
            <div className="flex min-w-0 items-center gap-2">
                <span
                    aria-hidden="true"
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: accentColor }}
                />
                <span className="truncate font-space-mono text-[length:var(--app-font-size-fourth)] text-[var(--app-font-color-secondary)]">
                    {title}
                </span>
            </div>
            <span className="font-space-mono text-[28px] font-bold leading-none text-[var(--app-font-color-primary)]">
                {value ?? "–"}
            </span>
        </div>
    );
}
