import { useEffect } from "react";

const EnsureHistory = () => {
  useEffect(() => {
    window.history.replaceState({}, "", window.location.pathname);
  }, []);

  return null;
};

export default EnsureHistory;
