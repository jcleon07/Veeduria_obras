import MainPage from "./pages/MainPage";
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
import {Route, createBrowserRouter, createRoutesFromElements, RouterProvider} from "react-router-dom";
import SingleWork from "./pages/SingleWork";
import Dashboard from "./pages/Dashboard";
import { useEffect } from "react";
import { apiBackend } from "./adapters/api";
import AddNewWork from "./pages/AddNewWork";

const router = createBrowserRouter(
  createRoutesFromElements(
    <Route errorElement={<RouteError />}>
      <Route path="/" element={<MainLayout />}>
      <Route index element={<MainPage />} />
        <Route path="profile" element={<Profile />} />
        <Route path="works" element={<Works />} />
        <Route path="works/:id" element={<SingleWork />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/new-work" element={<AddNewWork />} />
      </Route>
      <Route path="/" element={<AuthLayout />}>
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
