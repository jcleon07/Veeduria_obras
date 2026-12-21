import SideBarNav from "../components/SideBar";
import { Outlet } from "react-router-dom";

export default function MainLayout() {

    return (
        // Móvil: barra superior y contenido en columna. Desde sm: barra lateral y contenido en fila.
        <div className="flex h-dvh flex-col bg-[var(--app-background-color)] sm:flex-row">
            <SideBarNav />
            <main className="min-h-0 min-w-0 flex-1" role="main">
            <Outlet />
            </main>
        </div>
    );
}