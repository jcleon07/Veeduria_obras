import {
  isRouteErrorResponse,
  useNavigate,
  useRouteError,
} from "react-router-dom";
import Buttons from "../components/Buttons";
import { usePageTitle } from "../hooks/usePageTitle";

export default function RouteError() {
    usePageTitle("Error");
  const error = useRouteError();
  const navigate = useNavigate();

  if (isRouteErrorResponse(error)) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
        <h1 className="font-space-mono text-[var(--app-font-color-primary)] text-[18px] font-bold mt-4">Error {error.status}</h1>
        <p className="text-[var(--app-font-color-primary)] font-space-mono text-[15px]">{error.statusText}</p>

        <Buttons text="Volver al inicio" onClick={() => navigate("/")} />
      </main>
    );
  }

  if (import.meta.env.DEV) {
    console.error(error);
  }

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-space-mono text-[18px] font-bold mt-4">Ocurrió un error inesperado</h1>
      <p className="text black font-space-mono text-[15px]">No pudimos cargar esta página.</p>
      <Buttons text="Volver al inicio" onClick={() => navigate("/")} />
    </main>
  );
}