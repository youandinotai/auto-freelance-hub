import { createContext, useContext, useEffect, useState } from "react";
import { auth } from "./api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem("acc_user");
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("acc_token");
    if (!token) {
      setLoading(false);
      return;
    }
    auth
      .me()
      .then((r) => {
        setUser(r.data);
        localStorage.setItem("acc_user", JSON.stringify(r.data));
      })
      .catch(() => {
        localStorage.removeItem("acc_token");
        localStorage.removeItem("acc_user");
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const login = async (email, password) => {
    const r = await auth.login(email, password);
    localStorage.setItem("acc_token", r.data.access_token);
    localStorage.setItem("acc_user", JSON.stringify(r.data.user));
    setUser(r.data.user);
    return r.data.user;
  };

  const register = async (email, password, name) => {
    const r = await auth.register(email, password, name);
    localStorage.setItem("acc_token", r.data.access_token);
    localStorage.setItem("acc_user", JSON.stringify(r.data.user));
    setUser(r.data.user);
    return r.data.user;
  };

  const logout = () => {
    localStorage.removeItem("acc_token");
    localStorage.removeItem("acc_user");
    setUser(null);
    window.location.href = "/";
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
