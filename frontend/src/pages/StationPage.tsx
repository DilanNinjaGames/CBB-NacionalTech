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
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { categoryOf, orderConsumption, orderQty } from "@/domain/calculations";
import { destinationLabel, timeOf } from "@/domain/format";
import {
  advanceActionLabel,
  isCompleted,
  nextTicketStatus,
  TICKET_FLOW,
  ticketStatusLabel,
} from "@/domain/orderStatus";
import { PACKAGING_ID } from "@/data/mockData";
import { useNavigation } from "@/router/NavigationContext";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { Order, Station, TicketStatus } from "@/types/domain";

const copy: Record<Station, { title: string; label: string; other: Station }> = {
  cocina: { title: "La tradición se prepara aquí.", label: "Cocina", other: "barra" },
  barra: { title: "Frescura para cada mesa.", label: "Barra", other: "cocina" },
};

/**
 * Tablero de comandas compartido por Cocina y Barra.
 * Flujo: Pendiente → En preparación → Listo (completado, sin retroceso).
 */
export function StationPage({ station }: { station: Station }) {
  const { state, actions } = useApp();
  const { navigate } = useNavigation();
  const { notify } = useUi();
  const [busy, setBusy] = useState<number | null>(null);
  const { label, title, other } = copy[station];
  const category = categoryOf(station);
  const stationProducts = state.products.filter((p) => p.category === category);

  const ticketsIn = (status: TicketStatus) => {
    const list = state.orders.filter((o) => o.tickets[station]?.status === status);
    // Completadas: las más recientes primero. Activas: por orden de llegada.
    return status === "listo"
      ? [...list].sort((a, b) =>
          b.tickets[station]!.updatedAt.localeCompare(a.tickets[station]!.updatedAt),
        )
      : list;
  };

  async function advance(order: Order) {
    const current = order.tickets[station]!.status;
    const next = nextTicketStatus(current);
    if (!next) return; // Las comandas listas no cambian de estado.
    setBusy(order.id);
    const updated = await actions.advanceTicket(order.id, station);
    setBusy(null);
    if (updated)
      notify(
        next === "listo"
          ? `Comanda #${order.id} completada · lista para entregar.`
          : `Comanda #${order.id}: ${ticketStatusLabel[next]}.`,
      );
  }

  return (
    <>
      <SectionHeading
        title={title}
        subtitle={`Comandas de ${label.toLowerCase()} · avanza cada comanda hasta dejarla lista.`}
        actions={
          <>
            <Badge tone="green">
              <i className="dot" />
              Actualización local en vivo
            </Badge>
            <button className="btn secondary" onClick={() => navigate(other)}>
              {station === "cocina" ? <GlassWater size={17} /> : <ChefHat size={17} />}
              Ver {copy[other].label}
            </button>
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
              {list.map((o) => {
                const ticket = o.tickets[station]!;
                const action = advanceActionLabel[status];
                return (
                  <article className={`kds-ticket ${done ? "completed" : ""}`} key={o.id}>
                    <div className="ticket-top">
                      <b>#{o.id}</b>
                      <Badge tone="cream">{destinationLabel(o.mode, o.table)}</Badge>
                    </div>
                    <div className="ticket-time">
                      <Clock3 size={14} />
                      Recibido {timeOf(o.createdAt)}
                      <span>{label}</span>
                    </div>
                    <div className="ticket-lines">
                      {stationProducts
                        .filter((p) => orderQty(o, p.id))
                        .map((p) => (
                          <div key={p.id}>
                            <span>{orderQty(o, p.id)}×</span>
                            <b>{p.name}</b>
                          </div>
                        ))}
                    </div>
                    {o.mode === "para_llevar" && station === "cocina" && (
                      <div className="ticket-note">
                        <Package size={14} />
                        {orderConsumption(o, state.products)[PACKAGING_ID] || 0} platos en envase
                      </div>
                    )}
                    {done ? (
                      <div className="ticket-done" role="status">
                        <CircleCheck size={16} />
                        Completado · {timeOf(ticket.updatedAt)}
                      </div>
                    ) : (
                      action && (
                        <button
                          className="btn primary full"
                          disabled={busy === o.id}
                          onClick={() => advance(o)}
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
                  <p>{done ? "Aún no hay comandas completadas" : "Sin comandas en este estado"}</p>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
