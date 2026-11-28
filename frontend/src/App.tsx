import { useEffect, useState } from "react";
import { Leaf, RotateCcw } from "lucide-react";
import { Sidebar } from "@/components/layout/Sidebar";
import { Topbar } from "@/components/layout/Topbar";
import { Toast } from "@/components/ui/Toast";
import { AnalysisPage } from "@/features/analysis/AnalysisPage";
import { ModalHost } from "@/modals/ModalHost";
import { HomePage } from "@/pages/HomePage";
import { InventoryPage } from "@/pages/InventoryPage";
import { MenuPage } from "@/pages/MenuPage";
import { PosPage } from "@/pages/PosPage";
import { ReportsPage } from "@/pages/ReportsPage";
import { StationPage } from "@/pages/StationPage";
import { SuppliersPage } from "@/pages/SuppliersPage";
import { NavigationProvider } from "@/router/NavigationContext";
import { canAccess, homeFor, type RouteId } from "@/router/routes";
import { useHashRoute } from "@/router/useHashRoute";
import { AppProvider, useApp } from "@/store/AppStore";
import { UiProvider } from "@/store/UiStore";

function Page({ route }: { route: RouteId }) {
  switch (route) {
    case "inicio":
      return <HomePage />;
    case "punto-de-venta":
      return <PosPage />;
    case "cocina":
      return <StationPage key="cocina" station="cocina" />;
    case "barra":
      return <StationPage key="barra" station="barra" />;
    case "inventario":
      return <InventoryPage />;
    case "menu":
      return <MenuPage />;
    case "proveedores":
      return <SuppliersPage />;
    case "analisis":
      return <AnalysisPage />;
    case "reportes":
      return <ReportsPage />;
  }
}

function Shell() {
  const { state, actions } = useApp();
  const nav = useHashRoute("inicio");
  const [menuOpen, setMenuOpen] = useState(false);
  const allowed = canAccess(nav.route, state.role);

  // Si el rol simulado no puede ver la ruta actual, se redirige a su inicio.
  useEffect(() => {
    if (!allowed) nav.navigate(homeFor(state.role), { replace: true });
  }, [allowed, state.role, nav]);

  return (
    <NavigationProvider value={nav}>
      <div className="app-shell">
        <Sidebar open={menuOpen} onNavigate={() => setMenuOpen(false)} />
        {menuOpen && (
          <div className="sidebar-scrim" onClick={() => setMenuOpen(false)} aria-hidden="true" />
        )}
        <div className="workspace">
          <Topbar onToggleMenu={() => setMenuOpen((v) => !v)} />
          <main>
            {state.status === "loading" && <p className="muted padded">Cargando datos…</p>}
            {state.status === "error" && (
              <div className="inline-notice large" role="alert">
                <span>No se pudieron cargar los datos: {state.error}</span>
                <button className="btn secondary small" onClick={() => void actions.reload()}>
                  <RotateCcw size={14} />
                  Reintentar
                </button>
              </div>
            )}
            {state.status === "ready" && allowed && <Page route={nav.route} />}
            <footer className="main-footer">
              <span>
                <Leaf size={13} />
                Hecho para el sabor de Cochabamba.
              </span>
              <span>
                EL VALLE <span className="footer-dot">·</span> Gestión Inteligente{" "}
                <span className="footer-dot">·</span> Prototipo con datos simulados
              </span>
            </footer>
          </main>
        </div>
        <Toast />
        {state.status === "ready" && <ModalHost />}
      </div>
    </NavigationProvider>
  );
}

export default function App() {
  return (
    <UiProvider>
      <AppProvider>
        <Shell />
      </AppProvider>
    </UiProvider>
  );
}
