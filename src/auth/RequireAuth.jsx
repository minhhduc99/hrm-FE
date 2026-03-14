import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "./AuthContext";

export default function RequireAuth({ children }) {
    const { user, loadingMe } = useAuth();
    const location = useLocation();

    if (loadingMe) return null; // hoặc spinner
    if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

    return children;
}