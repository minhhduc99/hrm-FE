import React, { createContext, useContext, useEffect, useState } from "react";
import http, { setBasicToken } from "../api/http";

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export default function AuthProvider({ children }) {
    const [user, setUser] = useState(null);
    const [loadingMe, setLoadingMe] = useState(true);

    const fetchMe = async () => {
        try {
            const res = await http.get("/api/auth/me");
            const data = Array.isArray(res.data) ? res.data[0] : res.data;
            setUser(data);
            return data;
        } catch {
            setUser(null);
            return null;
        }
    };

    const refreshMe = async () => {
        return await fetchMe();
    };

    const login = async (username, password) => {
        await http.post("/api/auth/login", { username, password });
        const token = btoa(`${username}:${password}`);
        setBasicToken(token);
        return await fetchMe();
    };

    const logout = () => {
        setBasicToken(null);
        setUser(null);
    };

    useEffect(() => {
        const saved = localStorage.getItem("basicAuth"); // ✅ fix key
        if (!saved) { setLoadingMe(false); return; }
        fetchMe().finally(() => setLoadingMe(false));
    }, []);

    return (
        <AuthContext.Provider value={{ user, loadingMe, login, logout, refreshMe }}>
            {children}
        </AuthContext.Provider>
    );
}