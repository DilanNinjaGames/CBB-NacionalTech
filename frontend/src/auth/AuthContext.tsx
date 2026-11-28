/**
 * Sesión del usuario.
 *
 * El token se guarda en sessionStorage (se borra al cerrar la pestaña) y se
 * valida contra /api/auth/me al recargar. El frontend solo adapta la interfaz:
 * los permisos reales los aplica el backend en cada solicitud.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { authService } from "@/services/api";
import { ApiError, setAuthToken, setUnauthorizedHandler } from "@/services/httpClient";
import type { User } from "@/types/domain";

const STORAGE_KEY = "elvalle.session";

interface StoredSession {
  token: string;
  expiresAt: string;
}

type AuthStatus = "checking" | "anonymous" | "authenticated";

interface AuthContextValue {
  status: AuthStatus;
  user: User | null;
  /** Motivo por el que terminó la última sesión (vencida, desactivada…). */
  notice: string | null;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStored(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as StoredSession;
    return new Date(s.expiresAt).getTime() > Date.now() ? s : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [user, setUser] = useState<User | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const clear = useCallback((reason: string | null) => {
    sessionStorage.removeItem(STORAGE_KEY);
    setAuthToken(null);
    setUser(null);
    setStatus("anonymous");
    setNotice(reason);
  }, []);

  // El backend responde 401 si la sesión venció o la cuenta fue desactivada.
  useEffect(() => {
    setUnauthorizedHandler((error: ApiError) => clear(error.message));
    return () => setUnauthorizedHandler(null);
  }, [clear]);

  // Restaurar la sesión al recargar la página.
  useEffect(() => {
    const stored = readStored();
    if (!stored) {
      sessionStorage.removeItem(STORAGE_KEY);
      setStatus("anonymous");
      return;
    }
    setAuthToken(stored.token);
    authService
      .me()
      .then((me) => {
        setUser(me);
        setStatus("authenticated");
      })
      .catch((e: unknown) => clear(e instanceof ApiError && e.status === 401 ? e.message : null));
  }, [clear]);

  // Cerrar la sesión cuando vence el token, aunque no haya solicitudes.
  useEffect(() => {
    if (status !== "authenticated") return;
    const stored = readStored();
    if (!stored) return;
    const ms = new Date(stored.expiresAt).getTime() - Date.now();
    const timer = window.setTimeout(
      () => clear("Tu sesión venció. Vuelve a iniciar sesión."),
      Math.max(0, Math.min(ms, 2_147_000_000)),
    );
    return () => window.clearTimeout(timer);
  }, [status, clear]);

  const login = useCallback(async (username: string, password: string) => {
    const res = await authService.login(username, password);
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: res.token, expiresAt: res.expiresAt } satisfies StoredSession),
    );
    setAuthToken(res.token);
    setUser(res.user);
    setNotice(null);
    setStatus("authenticated");
  }, []);

  const logout = useCallback(() => clear(null), [clear]);

  const value = useMemo(
    () => ({ status, user, notice, login, logout }),
    [status, user, notice, login, logout],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth debe usarse dentro de <AuthProvider>.");
  return ctx;
}

/** Usuario autenticado (solo dentro de la aplicación ya iniciada). */
export function useCurrentUser(): User {
  const { user } = useAuth();
  if (!user) throw new Error("No hay una sesión activa.");
  return user;
}
