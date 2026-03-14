import React, { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { validateToken } from "@/API/auth.api";
import type { RootState } from "../store";

const ProtectedRoute: React.FC = () => {
  const location = useLocation();
  const dispatch = useDispatch();

  const { isAuthenticated, isLoading } = useSelector(
    (state: RootState) => state.auth
  );

  useEffect(() => {
    dispatch(validateToken());
  }, [location.pathname, dispatch]);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Check if user is authenticated
  const token = localStorage.getItem("token");
  const isAllowed = isAuthenticated && token;

  if (!isAllowed) {
    // Clear any residual data
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location,
          message: "Session expired. Please login again.",
        }}
      />
    );
  }

  return <Outlet />;
};

export default ProtectedRoute;
