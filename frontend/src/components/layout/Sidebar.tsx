import { ArrowUpRight, ChevronDown, CircleHelp, Play, Settings2, Utensils } from "lucide-react";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess, routes, type RouteId } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { state } = useApp();
  const { route, navigate } = useNavigation();
  const { openModal } = useUi();
  const { activeKitchen, activeBar } = useMetrics();

  const go = (id: RouteId) => {
    navigate(id);
    onNavigate();
  };
  const counter = (id: RouteId) =>
    id === "cocina" ? activeKitchen : id === "barra" ? activeBar : 0;

  return (
    <aside className={`sidebar ${open ? "open" : ""}`}>
      <a
        className="brand"
        href="#/inicio"
        onClick={(e) => {
          e.preventDefault();
          if (canAccess("inicio", state.role)) go("inicio");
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
        {routes.map(({ id, title, icon: Icon }) => {
          const count = counter(id);
          return (
            <button
              key={id}
              className={`nav-item ${route === id ? "active" : ""}`}
              aria-current={route === id ? "page" : undefined}
              disabled={!canAccess(id, state.role)}
              onClick={() => go(id)}
            >
              <Icon size={19} strokeWidth={1.7} />
              <span>{title}</span>
              {count > 0 ? (
                <em aria-label={`${count} comandas activas`}>{count}</em>
              ) : id === "analisis" ? (
                <span className="new-tag">BETA</span>
              ) : null}
            </button>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        <div className="demo-card">
          <div className="demo-card-icon">
            <Play size={15} fill="currentColor" />
          </div>
          <b>Del pedido a la decisión.</b>
          <p>
            Descubre todo lo que conecta
            <br />
            tu negocio en 3 minutos.
          </p>
          <button onClick={() => openModal({ name: "demo" })}>
            Explorar demo <ArrowUpRight size={15} />
          </button>
        </div>
        <button className="help-link" onClick={() => openModal({ name: "help" })}>
          <CircleHelp size={18} />
          Ayuda y guía rápida
          <ArrowUpRight size={14} />
        </button>
        <div className="user-profile">
          <div className="avatar">EV</div>
          <div>
            <b>Equipo El Valle</b>
            <small>{state.role}</small>
          </div>
          <button
            aria-label="Cambiar rol"
            className="icon-btn"
            onClick={() => openModal({ name: "role" })}
          >
            <Settings2 size={17} />
          </button>
        </div>
      </div>
    </aside>
  );
}
