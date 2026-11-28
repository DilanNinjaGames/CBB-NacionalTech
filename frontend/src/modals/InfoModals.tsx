/** Modales informativos y de navegación (sin lógica de negocio). */
import { ArrowRight, CalendarDays, Info, TriangleAlert } from "lucide-react";
import { useCurrentUser } from "@/auth/AuthContext";
import { EmptyState } from "@/components/ui/EmptyState";
import { Modal } from "@/components/ui/Modal";
import { quantity } from "@/domain/format";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess, roleLabel } from "@/router/routes";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

export function AlertsModal() {
  const user = useCurrentUser();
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
          <EmptyState text="No hay alertas de stock activas." />
        )}
        {canAccess("inventario", user.role) && (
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
    <Modal title="Jornada" onClose={closeModal}>
      <div className="modal-body">
        <p className="muted">
          El resumen muestra los pedidos registrados hoy (hora de Bolivia). El historial completo
          queda guardado en la base de datos.
        </p>
        <button className="btn primary full" onClick={closeModal}>
          <CalendarDays size={16} />
          Ver jornada actual
        </button>
      </div>
    </Modal>
  );
}

const helpByRole = {
  ADMIN: [
    ["Gestiona tu equipo.", "En Usuarios crea las cuentas del personal y asigna su cargo."],
    [
      "Controla costos.",
      "En Proveedores actualiza precios de compra; Menú y recetas muestra el nuevo costo sin cambiar el precio de venta.",
    ],
    [
      "Revisa los números.",
      "Reportes muestra ventas, costos y consumo de la jornada; IA explica los riesgos detectados.",
    ],
  ],
  CAJERO: [
    [
      "Registra un pedido.",
      "Elige productos, modalidad y mesa. Al confirmar se descuentan recetas y envases y se crean las comandas.",
    ],
  ],
  COCINA: [
    [
      "Prepara las comandas.",
      "Cada comanda avanza: Pendiente → En preparación → Listo. Una comanda lista queda completada.",
    ],
  ],
  BARRA: [
    [
      "Prepara las bebidas.",
      "Cada comanda avanza: Pendiente → En preparación → Listo. Una comanda lista queda completada.",
    ],
  ],
} as const;

export function HelpModal() {
  const user = useCurrentUser();
  const { closeModal } = useUi();
  return (
    <Modal title="Guía rápida" onClose={closeModal}>
      <div className="modal-body help-content">
        <p>
          Sesión de <b>{user.name}</b> · {roleLabel[user.role]}
        </p>
        <ol>
          {helpByRole[user.role].map(([title, text]) => (
            <li key={title}>
              <b>{title}</b> {text}
            </li>
          ))}
        </ol>
        <div className="inline-notice">
          <Info size={22} />
          <span>
            Solo ves los módulos de tu cargo. Si necesitas otro acceso, pídeselo al administrador.
          </span>
        </div>
      </div>
    </Modal>
  );
}
