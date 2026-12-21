import CircularProgress from "@mui/material/CircularProgress";

// Se muestra mientras se consulta accounts/me/ y todavía no se sabe el rol
export default function RouteLoader() {
    return (
        <div role="status" aria-label="Cargando" className="flex h-full min-h-screen w-full items-center justify-center">
            <CircularProgress sx={{ color: "var(--app-icon-color)" }} />
        </div>
    );
}
