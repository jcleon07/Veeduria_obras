export default function UsersDashboard() {
    return (
        <main className="flex flex-row h-full w-full p-6 box-border">
            <header className="ml-4 flex flex-col gap-1">
                <h2 className="font-space-mono text-[length:var(--app-font-size-third)] font-bold text-[var(--app-font-color-primary)]">
                    Seguimiento de usuarios
                </h2>
                <p className="font-space-mono text-[length:var(--app-font-size-fifth)] text-[var(--app-font-color-secondary)]">
                    Revisa la actividad de los usuarios y monitorea sus reportes en el sistema.
                </p>
            </header>
        </main>
    );
}