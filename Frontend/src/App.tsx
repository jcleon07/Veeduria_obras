import Profile from "./pages/Profile";
import Works from "./pages/Works";
import MainLayout from "./layout/MainLayout";
import AuthLayout from "./layout/AuthLayout";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Identify from "./pages/recover/Identify";
import VerifyCode from "./pages/recover/VerifyCode";
import NewPassword from "./pages/recover/NewPassword";
import NotFound from "./pages/NotFound";
import RouteError from "./pages/RouteError";
import {Navigate, Route, createBrowserRouter, createRoutesFromElements, RouterProvider} from "react-router-dom";
import SingleWork from "./pages/SingleWork";
import { useEffect } from "react";
import { apiBackend } from "./adapters/api";
import AddNewWork from "./pages/AddNewWork";
import RequireRole from "./routes/RequireRole";
import HomeRoute from "./routes/HomeRoute";

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route errorElement={<RouteError />}>
      <Route path="/" element={<MainLayout />}>
        {/* Públicas: cualquiera, con o sin sesión */}
        <Route path="works" element={<Works />} />
        <Route path="works/:id" element={<SingleWork />} />
        {/* Inicio: el administrador ve el panel de control; ciudadanos y visitantes, la página principal */}
        <Route index element={<HomeRoute />} />
        {/* Ruta vieja del panel: se manda a "/" por si alguien la tiene guardada */}
        <Route path="dashboard" element={<Navigate to="/" replace />} />
        {/* Con sesión */}
        <Route element={<RequireRole allow={["citizen", "administrator"]} />}>
          <Route path="profile" element={<Profile />} />
        </Route>
        {/* Solo administradores */}
        <Route element={<RequireRole allow={["administrator"]} />}>
          <Route path="new-work" element={<AddNewWork key="new" />} />
          {/* key distinta: al pasar de editar a crear el formulario empieza vacío */}
          <Route path="works/:id/edit" element={<AddNewWork key="edit" />} />
        </Route>
      </Route>
      {/* Solo sin sesión: con sesión no tiene sentido entrar a login, registro o recuperación */}
      <Route path="/" element={<RequireRole allow={["guest"]}><AuthLayout /></RequireRole>}>
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="recover/identify" element={<Identify />} />
        <Route path="recover/verify-code" element={<VerifyCode />} />
        <Route path="recover/new-password" element={<NewPassword />} />
      </Route>
      <Route path="*" element={<NotFound />} />
    </Route>

  )
)

export default function App() {

  useEffect(() => {
    apiBackend.get("accounts/csrf/");
  }, []);

  return (
    <RouterProvider router={router} />
  );
}
