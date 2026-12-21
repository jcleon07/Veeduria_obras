import { useEffect, useState } from "react";
import { AuthContext } from "./AuthContext";
import { apiBackend } from "../adapters/api";
import { loginUser, logoutUser } from "../services/accountsServices";
import type { ReactNode } from "react";
import type { AccountProfile, Login } from "../types/api.types";

export default function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AccountProfile | null>(null);
    const [loading, setLoading] = useState<boolean>(true);

    useEffect(() => {
        apiBackend.get("accounts/csrf/")
            .then(() => apiBackend.get<AccountProfile>("accounts/me/"))
            .then((res) => setUser(res.data))
            .catch(() => setUser(null))
            .finally(() => setLoading(false));
    }, []);

    const login = async (data: Login) => {
        setUser(await loginUser(data));
    };
    const logout = async () => {
        try {
            await logoutUser();
        } finally {
            setUser(null);
        }
    }

    return (
        <AuthContext.Provider value={{ user, setUser, loading, login, logout}}>
            {children}
        </AuthContext.Provider>
    );
}