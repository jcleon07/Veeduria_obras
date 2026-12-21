import { useAuth } from "../hooks/useAuth";
import Dashboard from "../pages/Dashboard";
import MainPage from "../pages/MainPage";
import RouteLoader from "./RouteLoader";

// "/" es el inicio de todos: el administrador ve su panel de control y los demás la página principal
export default function HomeRoute() {
    const { user, loading } = useAuth();
    if (loading) return <RouteLoader />;
    return user?.role === "administrator" ? <Dashboard /> : <MainPage />;
}
