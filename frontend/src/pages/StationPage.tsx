import { useState } from "react";
import {
  Check,
  CheckCheck,
  ChefHat,
  CircleCheck,
  Clock3,
  Flame,
  GlassWater,
  Package,
  RotateCcw,
} from "lucide-react";
import { useCurrentUser } from "@/auth/AuthContext";
import { Badge } from "@/components/ui/Badge";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { destinationLabel, timeOf } from "@/domain/format";
import {
  advanceActionLabel,
  isCompleted,
  nextTicketStatus,
  TICKET_FLOW,
  ticketStatusLabel,
} from "@/domain/orderStatus";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { Station, Ticket, TicketStatus } from "@/types/domain";

const copy: Record<Station, { title: string; label: string; other: Station }> = {
  cocina: { title: "La tradición se prepara aquí.", label: "Cocina", other: "barra" },
  barra: { title: "Frescura para cada mesa.", label: "Barra", other: "cocina" },
};

/**
 * Tablero de comandas compartido por Cocina y Barra.
 * Flujo: Pendiente → En preparación → Listo (completado, sin retroceso).
 * Las comandas llegan desde el backend y se actualizan automáticamente.
 */
export function StationPage({ station }: { station: Station }) {
  const user = useCurrentUser();
  const { state, actions } = useApp();
  const { navigate } = useNavigation();
  const { notify } = useUi();
  const [busy, setBusy] = useState<string | null>(null);
  const { label, title, other } = copy[station];
  const tickets = state.tickets[station];

  const ticketsIn = (status: TicketStatus) => {
    const list = tickets.filter((t) => t.status === status);
    // Completadas: las más recientes primero. Activas: por orden de llegada.
    return status === "listo"
      ? [...list].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      : list;
  };

  async function advance(ticket: Ticket) {
    const next = nextTicketStatus(ticket.status);
    if (!next) return; // Las comandas listas no cambian de estado.
    setBusy(ticket.orderId);
    const updated = await actions.advanceTicket(ticket.orderId, station);
    setBusy(null);
    if (updated)
      notify(
        next === "listo"
          ? `Comanda #${ticket.orderId} completada · lista para entregar.`
          : `Comanda #${ticket.orderId}: ${ticketStatusLabel[next]}.`,
      );
  }

  return (
    <>
      <SectionHeading
        title={title}
        subtitle={`Comandas de ${label.toLowerCase()} · avanza cada comanda hasta dejarla lista.`}
        actions={
          <>
            <Badge tone={state.online ? "green" : "red"}>
              <i className="dot" />
              {state.online ? "Actualización automática" : "Sin conexión"}
            </Badge>
            <button className="btn secondary" onClick={() => void actions.refreshLive()}>
              <RotateCcw size={16} />
              Actualizar
            </button>
            {canAccess(other, user.role) && (
              <button className="btn secondary" onClick={() => navigate(other)}>
                {station === "cocina" ? <GlassWater size={17} /> : <ChefHat size={17} />}
                Ver {copy[other].label}
              </button>
            )}
          </>
        }
      />
      <ol className="ticket-flow" aria-label="Flujo de estados">
        {TICKET_FLOW.map((s, idx) => (
          <li key={s} className={`state-${idx}`}>
            <span className="status-dot" />
            {ticketStatusLabel[s]}
            {s === "listo" && <small>· completado</small>}
          </li>
        ))}
      </ol>
      <div className="kds-columns">
        {TICKET_FLOW.map((status, idx) => {
          const list = ticketsIn(status);
          const done = isCompleted(status);
          return (
            <section
              className={`kds-column state-${idx}`}
              key={status}
              aria-label={ticketStatusLabel[status]}
            >
              <h3>
                <span className="status-dot" />
                {done ? "Listo · Completado" : ticketStatusLabel[status]}
                <em>{list.length}</em>
              </h3>
              {list.map((t) => {
                const action = advanceActionLabel[status];
                return (
                  <article className={`kds-ticket ${done ? "completed" : ""}`} key={t.orderId}>
                    <div className="ticket-top">
                      <b>#{t.orderId}</b>
                      <Badge tone="cream">{destinationLabel(t.mode, t.table)}</Badge>
                    </div>
                    <div className="ticket-time">
                      <Clock3 size={14} />
                      Recibido {timeOf(t.createdAt)}
                      <span>{t.customerName !== "S/N" ? t.customerName : label}</span>
                    </div>
                    <div className="ticket-lines">
                      {t.lines.map((l) => (
                        <div key={l.productId}>
                          <span>{l.quantity}×</span>
                          <b>{l.productName}</b>
                        </div>
                      ))}
                    </div>
                    {t.packagingUnits > 0 && (
                      <div className="ticket-note">
                        <Package size={14} />
                        {t.packagingUnits} platos en envase
                      </div>
                    )}
                    {done ? (
                      <div className="ticket-done" role="status">
                        <CircleCheck size={16} />
                        Completado · {timeOf(t.updatedAt)}
                      </div>
                    ) : (
                      action && (
                        <button
                          className="btn primary full"
                          disabled={busy === t.orderId}
                          onClick={() => advance(t)}
                        >
                          {status === "pendiente" ? <Flame size={16} /> : <CheckCheck size={16} />}
                          {action}
                        </button>
                      )
                    )}
                  </article>
                );
              })}
              {!list.length && (
                <div className="kds-empty">
                  <Check size={23} />
                  <p>
                    {done ? "Aún no hay comandas completadas hoy" : "Sin comandas en este estado"}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
