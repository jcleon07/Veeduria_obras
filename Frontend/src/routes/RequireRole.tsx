import { Navigate, Outlet, useLocation } from "react-router-dom";
import type { ReactNode } from "react";
import { useAuth } from "../hooks/useAuth";
import { HOME_BY_ROLE, roleOf, type AppRole } from "../utils/roles";
import RouteLoader from "./RouteLoader";

type RequireRoleProps = {
    allow: AppRole[];
    children?: ReactNode; // si no se pasa, muestra las rutas hijas (<Outlet />)
};

type FromState = { from?: string } | null;

// Solo deja pasar a los roles de `allow`. Es protección de interfaz: los permisos reales los valida el backend.
// - Sin sesión en una ruta privada: a /login, recordando a dónde iba para volver después de iniciar sesión.
// - Con sesión en una ruta que no es de su rol (o en login/registro): a donde iba o a su página de inicio.
export default function RequireRole({ allow, children }: RequireRoleProps) {
    const { user, loading } = useAuth();
    const location = useLocation();

    // Mientras se consulta accounts/me/ no se sabe el rol: redirigir ahora sacaría a alguien con sesión
    if (loading) return <RouteLoader />;

    const role = roleOf(user);
    if (allow.includes(role)) return children ?? <Outlet />;

    if (role === "guest") {
        return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
    }
    const from = (location.state as FromState)?.from;
    return <Navigate to={from ?? HOME_BY_ROLE[role]} replace />;
}
