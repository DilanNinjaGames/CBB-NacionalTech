import { useState, type FormEvent } from "react";
import {
  Eye,
  EyeOff,
  Leaf,
  LockKeyhole,
  LogIn,
  TriangleAlert,
  UserRound,
  Utensils,
} from "lucide-react";
import { asset } from "@/components/ui/ProductImage";
import { ApiError } from "@/services/httpClient";
import { useAuth } from "./AuthContext";

/** Inicio de sesión. No hay registro público: las cuentas las crea el administrador. */
export function LoginPage() {
  const { login, notice } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "No se pudo iniciar sesión.");
      setPassword("");
    } finally {
      setBusy(false);
    }
  }

  const message = error ?? notice;

  return (
    <div className="login-screen">
      <section className="login-brand" aria-hidden="true">
        <div className="login-brand-top">
          <div className="brand-mark">
            <Utensils size={22} />
            <span />
          </div>
          <div>
            <strong>
              EL VALLE<span>®</span>
            </strong>
            <small>GESTIÓN INTELIGENTE</small>
          </div>
        </div>
        <img className="login-food" src={asset("images/silpancho.png")} alt="" />
        <div className="login-brand-copy">
          <h1>El sabor de un negocio bien llevado.</h1>
          <p>Ventas, cocina, inventario y costos conectados, desde el primer pedido.</p>
        </div>
        <span className="login-origin">
          <Leaf size={13} />
          Silpanchería El Valle · Cochabamba, Bolivia
        </span>
      </section>

      <section className="login-panel">
        <form className="login-card" onSubmit={submit} noValidate>
          <div className="eyebrow">
            <LockKeyhole size={15} />
            ACCESO DEL PERSONAL
          </div>
          <h2>Bienvenido de nuevo</h2>
          <p className="muted">Ingresa con el usuario que te asignó el administrador.</p>

          {message && (
            <div className="login-alert" role="alert">
              <TriangleAlert size={17} />
              <span>{message}</span>
            </div>
          )}

          <label className="field-label" htmlFor="login-user">
            Usuario
          </label>
          <div className="login-input">
            <UserRound size={17} />
            <input
              id="login-user"
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ej. ana.rojas"
              required
            />
          </div>

          <label className="field-label" htmlFor="login-password">
            Contraseña
          </label>
          <div className="login-input">
            <LockKeyhole size={17} />
            <input
              id="login-password"
              type={show ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
              onClick={() => setShow((v) => !v)}
            >
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>

          <button
            className="btn primary full login-submit"
            disabled={busy || !username || !password}
          >
            <LogIn size={17} />
            {busy ? "Verificando…" : "Iniciar sesión"}
          </button>
          <p className="fine-print">
            ¿No tienes cuenta o la olvidaste? Pide al administrador que la cree o restablezca.
          </p>
        </form>
      </section>
    </div>
  );
}
