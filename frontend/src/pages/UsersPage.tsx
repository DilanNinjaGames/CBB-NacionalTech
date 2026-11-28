import { useCallback, useEffect, useState, type FormEvent } from "react";
import { KeyRound, Pencil, Plus, Power, RotateCcw, ShieldCheck, UserPlus } from "lucide-react";
import { useCurrentUser } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { roleLabel } from "@/router/routes";
import { ApiError, userService } from "@/services/api";
import { useUi } from "@/store/UiStore";
import type { Role, User } from "@/types/domain";

const ROLES: Role[] = ["ADMIN", "CAJERO", "COCINA", "BARRA"];

const roleScope: Record<Role, string> = {
  ADMIN: "Acceso completo: usuarios, inventario, proveedores, costos, reportes e IA.",
  CAJERO: "Punto de venta y registro de pedidos.",
  COCINA: "Comandas de cocina y actualización de sus estados.",
  BARRA: "Comandas de bebidas y actualización de sus estados.",
};

type Dialog = { kind: "create" } | { kind: "edit"; user: User } | { kind: "password"; user: User };

/** Gestión de usuarios. Solo ADMIN; el backend valida cada operación. */
export function UsersPage() {
  const me = useCurrentUser();
  const { notify } = useUi();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setUsers(await userService.list());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar la lista de usuarios.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const upsert = (u: User) =>
    setUsers((list) =>
      list?.some((x) => x.id === u.id)
        ? list.map((x) => (x.id === u.id ? u : x))
        : [...(list ?? []), u],
    );

  async function toggle(u: User) {
    if (u.active && !window.confirm(`¿Desactivar a ${u.name}? No podrá iniciar sesión.`)) return;
    setBusy(u.id);
    try {
      const saved = await userService.setActive(u.id, !u.active);
      upsert(saved);
      notify(
        saved.active
          ? `${saved.name} puede volver a iniciar sesión.`
          : `${saved.name} fue desactivado.`,
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : "No se pudo cambiar el estado.", "error");
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <SectionHeading
        title="Tu equipo, con el acceso justo."
        subtitle="Crea cuentas para el personal y asigna su cargo. No existe registro público."
        actions={
          <>
            <button className="btn secondary" onClick={() => void load()}>
              <RotateCcw size={16} />
              Actualizar
            </button>
            <button className="btn primary" onClick={() => setDialog({ kind: "create" })}>
              <UserPlus size={17} />
              Nuevo usuario
            </button>
          </>
        }
      />
      <div className="role-grid">
        {ROLES.map((r) => (
          <div key={r}>
            <ShieldCheck size={18} />
            <span>
              <b>{roleLabel[r]}</b>
              {roleScope[r]}
            </span>
          </div>
        ))}
      </div>

      {error && (
        <div className="inline-notice large" role="alert">
          <span>{error}</span>
        </div>
      )}
      {!users && !error && <p className="muted padded">Cargando usuarios…</p>}
      {users && (
        <section className="card">
          <div className="table-scroll">
            <table className="data-table">
              <thead>
                <tr>
                  <th>NOMBRE</th>
                  <th>USUARIO</th>
                  <th>EMAIL</th>
                  <th>CARGO</th>
                  <th>ESTADO</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className={u.active ? "" : "inactive-row"}>
                    <td>
                      <b>{u.name}</b>
                      {u.id === me.id && <small className="cell-small">Tu cuenta</small>}
                    </td>
                    <td>{u.username}</td>
                    <td>{u.email}</td>
                    <td>
                      <Badge tone={u.role === "ADMIN" ? "amber" : "cream"}>
                        {roleLabel[u.role]}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={u.active ? "green" : "red"}>
                        {u.active ? "Activo" : "Inactivo"}
                      </Badge>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="btn secondary small"
                          onClick={() => setDialog({ kind: "edit", user: u })}
                        >
                          <Pencil size={13} />
                          Editar
                        </button>
                        <button
                          className="btn secondary small"
                          onClick={() => setDialog({ kind: "password", user: u })}
                        >
                          <KeyRound size={13} />
                          Contraseña
                        </button>
                        <button
                          className="btn secondary small"
                          disabled={busy === u.id || u.id === me.id}
                          title={
                            u.id === me.id ? "No puedes desactivar tu propia cuenta" : undefined
                          }
                          onClick={() => void toggle(u)}
                        >
                          <Power size={13} />
                          {u.active ? "Desactivar" : "Activar"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!users.length && <EmptyState text="Aún no hay usuarios registrados." />}
        </section>
      )}

      {dialog?.kind === "create" && (
        <UserForm
          onClose={() => setDialog(null)}
          onSaved={(u) => {
            upsert(u);
            notify(`Usuario ${u.username} creado. Ya puede iniciar sesión.`);
          }}
        />
      )}
      {dialog?.kind === "edit" && (
        <UserForm
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSaved={(u) => {
            upsert(u);
            notify(`Datos de ${u.name} actualizados.`);
          }}
        />
      )}
      {dialog?.kind === "password" && (
        <PasswordForm
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSaved={() => notify(`Contraseña de ${dialog.user.username} restablecida.`)}
        />
      )}
    </>
  );
}

function FieldError({ text }: { text?: string }) {
  return text ? <small className="field-error">{text}</small> : null;
}

function UserForm({
  user,
  onClose,
  onSaved,
}: {
  user?: User;
  onClose: () => void;
  onSaved: (u: User) => void;
}) {
  const [name, setName] = useState(user?.name ?? "");
  const [username, setUsername] = useState(user?.username ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<Role>(user?.role ?? "CAJERO");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setMessage(null);
    try {
      const saved = user
        ? await userService.update(user.id, { name, email, role })
        : await userService.create({ name, username, email, password, role });
      onSaved(saved);
      onClose();
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fields ?? {});
        setMessage(err.message);
      } else setMessage("No se pudo guardar.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={user ? `Editar · ${user.username}` : "Nuevo usuario"} onClose={onClose}>
      <form className="modal-body form-stack" onSubmit={submit}>
        {message && (
          <div className="login-alert" role="alert">
            <span>{message}</span>
          </div>
        )}
        <label>
          Nombre completo
          <input
            className="input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={120}
            required
          />
          <FieldError text={errors.name} />
        </label>
        {!user && (
          <label>
            Usuario (para iniciar sesión)
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="ej. ana.rojas"
              pattern="[A-Za-z0-9._\-]{3,60}"
              autoComplete="off"
              required
            />
            <small className="muted">3 a 60 caracteres: letras, números, punto o guion.</small>
            <FieldError text={errors.username} />
          </label>
        )}
        <label>
          Email
          <input
            className="input"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <FieldError text={errors.email} />
        </label>
        {!user && (
          <label>
            Contraseña inicial
            <input
              className="input"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              required
            />
            <small className="muted">Mínimo 8 caracteres. Se guarda cifrada (hash bcrypt).</small>
            <FieldError text={errors.password} />
          </label>
        )}
        <label>
          Cargo
          <select className="input" value={role} onChange={(e) => setRole(e.target.value as Role)}>
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {roleLabel[r]}
              </option>
            ))}
          </select>
          <small className="muted">{roleScope[role]}</small>
        </label>
        <button className="btn primary full" disabled={saving}>
          {user ? <Pencil size={15} /> : <Plus size={15} />}
          {saving ? "Guardando…" : user ? "Guardar cambios" : "Crear usuario"}
        </button>
      </form>
    </Modal>
  );
}

function PasswordForm({
  user,
  onClose,
  onSaved,
}: {
  user: User;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await userService.resetPassword(user.id, password);
      onSaved();
      onClose();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "No se pudo restablecer la contraseña.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal title={`Restablecer contraseña · ${user.username}`} onClose={onClose}>
      <form className="modal-body form-stack" onSubmit={submit}>
        {message && (
          <div className="login-alert" role="alert">
            <span>{message}</span>
          </div>
        )}
        <label>
          Nueva contraseña
          <input
            className="input"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            required
            autoFocus
          />
          <small className="muted">Comunícala al usuario por un canal seguro.</small>
        </label>
        <button className="btn primary full" disabled={saving || password.length < 8}>
          <KeyRound size={15} />
          {saving ? "Guardando…" : "Restablecer contraseña"}
        </button>
      </form>
    </Modal>
  );
}
