import { ArrowUpRight, ChevronDown, CircleHelp, LogOut, Utensils } from "lucide-react";
import { useAuth, useCurrentUser } from "@/auth/AuthContext";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess, homeFor, roleLabel, routes, type RouteId } from "@/router/routes";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("") || "EV";

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const user = useCurrentUser();
  const { logout } = useAuth();
  const { route, navigate } = useNavigation();
  const { openModal } = useUi();
  const { activeKitchen, activeBar } = useMetrics();

  const go = (id: RouteId) => {
    navigate(id);
    onNavigate();
  };
  const counter = (id: RouteId) =>
    id === "cocina" ? activeKitchen : id === "barra" ? activeBar : 0;
  // Solo se muestran los módulos permitidos para el cargo.
  const visible = routes.filter((r) => canAccess(r.id, user.role));

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <a
        className="brand"
        href={`#/${homeFor(user.role)}`}
        onClick={(e) => {
          e.preventDefault();
          go(homeFor(user.role));
        }}
      >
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
      </a>
      <div className="location">
        <span className="location-icon">
          <Utensils size={16} />
        </span>
        <div>
          <b>Silpanchería El Valle</b>
          <small>Cochabamba, Bolivia</small>
        </div>
        <ChevronDown size={14} />
      </div>
      <div className="nav-label">ESPACIO DE TRABAJO</div>
      <nav aria-label="Módulos">
        {visible.map(({ id, title, icon: Icon }) => {
          const count = counter(id);
          return (
            <button
              key={id}
              className={`nav-item ${route === id ? "active" : ""}`}
              aria-current={route === id ? "page" : undefined}
              onClick={() => go(id)}
            >
              <Icon size={19} strokeWidth={1.7} />
              <span>{title}</span>
              {count > 0 && <em aria-label={`${count} comandas activas`}>{count}</em>}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <button className="help-link" onClick={() => openModal({ name: "help" })}>
          <CircleHelp size={18} />
          Ayuda y guía rápida
          <ArrowUpRight size={14} />
        </button>
        <div className="user-profile">
          <div className="avatar">{initials(user.name)}</div>
          <div>
            <b>{user.name}</b>
            <small>
              {roleLabel[user.role]} · {user.username}
            </small>
          </div>
          <button
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
            className="icon-btn"
            onClick={logout}
          >
            <LogOut size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
