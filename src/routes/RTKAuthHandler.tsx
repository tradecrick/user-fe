// components/RTKAuthHandler.tsx
import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useNavigate } from "react-router-dom";
import { hardLogout } from "@/API/axiosInstance";
import { logout } from "@/API/auth.api";

const RTKAuthHandler = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  useEffect(() => {
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === "token" && !e.newValue) {
        dispatch(logout());
        navigate("/login", { replace: true });
      }
    };

    const handleLogoutEvent = () => {
      hardLogout();
    };

    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("force-logout", handleLogoutEvent);

    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("force-logout", handleLogoutEvent);
    };
  }, [dispatch, navigate]);

  return null;
};

export default RTKAuthHandler;
