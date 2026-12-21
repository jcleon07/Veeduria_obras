import type { AccountProfile } from "../types/api.types";

// Rol con el que se protegen las rutas: los de la cuenta más "guest" (sin sesión)
export type AppRole = AccountProfile["role"] | "guest";

export const roleOf = (user: AccountProfile | null): AppRole => user?.role ?? "guest";

// Página de inicio de cada rol: a dónde se manda a alguien que entra a una ruta que no le corresponde
export const HOME_BY_ROLE: Record<AppRole, string> = {
    guest: "/",
    citizen: "/",
    administrator: "/", // en "/" el administrador ve el panel de control (HomeRoute)
};
