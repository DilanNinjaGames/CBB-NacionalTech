import { Bell, ChevronRight, LogOut, Menu as MenuIcon } from "lucide-react";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { useNavigation } from "@/router/NavigationContext";
import { roleLabel, routeById } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

export function Topbar({ onToggleMenu }: { onToggleMenu: () => void }) {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const { state } = useApp();
  const { route } = useNavigation();
  const { openModal } = useUi();
  const { alerts } = useMetrics();
  const admin = user.role === "ADMIN";

  return (
    <header className="topbar">
      <div className="breadcrumb">
        <button
          className="mobile-menu icon-btn"
          aria-label="Abrir navegación"
          onClick={onToggleMenu}
        >
          <MenuIcon size={20} />
        </button>
        <span>Mi restaurante</span>
        <ChevronRight size={13} />
        <b>{routeById(route).title}</b>
      </div>
      <div className="topbar-right">
        <span className={`live-status ${state.online ? "" : "offline"}`} role="status">
          <i />
          {state.online ? "Operación en vivo" : "Sin conexión con el servidor"}
        </span>
        <div className="top-divider" />
        <span className="session-chip" title={user.email}>
          <span className="role-avatar">{user.name.charAt(0).toUpperCase()}</span>
          <span>
            <b>{user.name}</b>
            <small>{roleLabel[user.role]}</small>
          </span>
        </span>
        {admin && (
          <button
            className="notification icon-btn"
            aria-label={`Ver alertas (${alerts.length})`}
            onClick={() => openModal({ name: "alerts" })}
          >
            <Bell size={19} />
            {alerts.length > 0 && <i />}
          </button>
        )}
        <button className="btn secondary small" onClick={logout}>
          <LogOut size={14} />
          Salir
        </button>
      </div>
    </header>
  );
}
