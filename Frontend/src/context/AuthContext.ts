import { createContext} from "react";
import type { AccountProfile, Login } from "../types/api.types";


export type AuthContextType = {
    user: AccountProfile | null;
    setUser: (u: AccountProfile | null) => void
    loading: boolean;
    login: (data: Login) => Promise<void>;
    logout: () => Promise<void>
};

export const AuthContext = createContext<AuthContextType | null>(null);