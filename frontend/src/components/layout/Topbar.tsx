import { Bell, ChevronDown, ChevronRight, Menu as MenuIcon } from "lucide-react";
import { useChangeRole } from "@/hooks/useChangeRole";
import { useNavigation } from "@/router/NavigationContext";
import { routeById } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";
import { ROLES } from "@/store/roles";
import type { Role } from "@/types/domain";

export function Topbar({ onToggleMenu }: { onToggleMenu: () => void }) {
  const { state } = useApp();
  const { route } = useNavigation();
  const { openModal } = useUi();
  const { alerts } = useMetrics();
  const changeRole = useChangeRole();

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
        <span className="live-status">
          <i />
          Operación en vivo <span className="demo-caption">· Datos simulados</span>
        </span>
        <div className="top-divider" />
        <label className="role-select">
          <span className="role-avatar">EV</span>
          <select
            aria-label="Seleccionar rol"
            value={state.role}
            onChange={(e) => changeRole(e.target.value as Role)}
          >
            {ROLES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <ChevronDown size={13} />
        </label>
        <button
          className="notification icon-btn"
          aria-label={`Ver alertas (${alerts.length})`}
          onClick={() => openModal({ name: "alerts" })}
        >
          <Bell size={19} />
          {alerts.length > 0 && <i />}
        </button>
      </div>
    </header>
  );
}
