/** Modales informativos y de navegación (sin lógica de negocio). */
import { ArrowRight, CalendarDays, Check, Info, TriangleAlert } from "lucide-react";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { quantity } from "@/domain/format";
import { useChangeRole } from "@/hooks/useChangeRole";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { ROLES } from "@/store/roles";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

export function AlertsModal() {
  const { state } = useApp();
  const { closeModal } = useUi();
  const { navigate } = useNavigation();
  const { alerts } = useMetrics();
  return (
    <Modal title="Alertas de inventario" onClose={closeModal}>
      <div className="modal-body">
        {alerts.length ? (
          alerts.map((i) => (
            <div className="notification-alert" key={i.id}>
              <TriangleAlert size={20} />
              <div>
                <b>
                  {i.name}: {quantity(i.stock)} {i.unit}
                </b>
                <p>
                  Mínimo: {quantity(i.min)} {i.unit}. Revisa la compra antes del próximo turno.
                </p>
              </div>
            </div>
          ))
        ) : (
          <EmptyState text="No hay insumos por debajo del mínimo." />
        )}
        {canAccess("inventario", state.role) && (
          <button
            className="btn primary full"
            onClick={() => {
              navigate("inventario");
              closeModal();
            }}
          >
            Ir a inventario
            <ArrowRight size={16} />
          </button>
        )}
      </div>
    </Modal>
  );
}

export function PeriodModal() {
  const { closeModal } = useUi();
  return (
    <Modal title="Jornada del prototipo" onClose={closeModal}>
      <div className="modal-body">
        <p className="muted">
          Esta versión muestra solo los pedidos de la sesión actual. El historial por fechas estará
          disponible cuando se conecte el backend.
        </p>
        <button className="btn primary full" onClick={closeModal}>
          <CalendarDays size={16} />
          Ver jornada actual
        </button>
      </div>
    </Modal>
  );
}

export function RoleModal() {
  const { state } = useApp();
  const { closeModal } = useUi();
  const changeRole = useChangeRole();
  return (
    <Modal title="Explorar otro perfil" onClose={closeModal}>
      <div className="modal-body role-options">
        {ROLES.map((r) => (
          <button
            className="btn secondary full"
            key={r}
            onClick={() => {
              changeRole(r);
              closeModal();
            }}
          >
            {r}
            {r === state.role && <Check size={17} />}
          </button>
        ))}
        <p className="fine-print">
          Selector de vistas simulado. No constituye un sistema de seguridad.
        </p>
      </div>
    </Modal>
  );
}

export function HelpModal() {
  const { closeModal } = useUi();
  return (
    <Modal title="Bienvenido a El Valle" onClose={closeModal}>
      <div className="modal-body help-content">
        <p>Una operación conectada, desde el primer pedido.</p>
        <ol>
          <li>
            <b>Registra un pedido.</b> En Punto de venta elige productos, modalidad y mesa. Al
            confirmar se descuentan recetas y envases y se crean comandas para Cocina y Barra.
          </li>
          <li>
            <b>Prepara las comandas.</b> En Cocina y Barra cada comanda avanza: Pendiente → En
            preparación → Listo. Una comanda lista queda completada.
          </li>
          <li>
            <b>Controla costos.</b> En Proveedores actualiza precios de compra; Menú y recetas
            muestra el nuevo costo sin cambiar el precio de venta.
          </li>
          <li>
            <b>Reproduce la demo.</b> “Ver demo guiada” reinicia la sesión y ejecuta el guion paso a
            paso.
          </li>
        </ol>
        <div className="inline-notice">
          <Info size={22} />
          <span>
            Prototipo sin backend: los datos son simulados y se reinician al recargar. Los insumos
            complementarios y proveedores son ejemplos.
          </span>
        </div>
      </div>
    </Modal>
  );
}
