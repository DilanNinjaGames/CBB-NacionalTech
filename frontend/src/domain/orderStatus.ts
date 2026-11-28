/**
 * Flujo de estados de comandas (Cocina y Barra).
 *
 *   pendiente → en_preparacion → listo
 *
 * «listo» es terminal: la comanda se considera completada y no existe
 * ninguna transición de retroceso.
 */
import type { Order, Station, TicketStatus } from "@/types/domain";

export const TICKET_FLOW: TicketStatus[] = ["pendiente", "en_preparacion", "listo"];

export const ticketStatusLabel: Record<TicketStatus, string> = {
  pendiente: "Pendiente",
  en_preparacion: "En preparación",
  listo: "Listo",
};

/** Siguiente estado permitido, o `null` si la comanda ya está completada. */
export function nextTicketStatus(status: TicketStatus): TicketStatus | null {
  const idx = TICKET_FLOW.indexOf(status);
  return idx >= 0 && idx < TICKET_FLOW.length - 1 ? TICKET_FLOW[idx + 1] : null;
}

export const isCompleted = (status: TicketStatus) => status === "listo";

/** Texto de la acción que lleva al siguiente estado. */
export const advanceActionLabel: Partial<Record<TicketStatus, string>> = {
  pendiente: "Iniciar preparación",
  en_preparacion: "Marcar como listo",
};

/** Un pedido está activo mientras alguna de sus comandas no esté lista. */
export const isOrderActive = (order: Order) =>
  Object.values(order.tickets).some((t) => t && !isCompleted(t.status));

export const isStationActive = (order: Order, station: Station) => {
  const t = order.tickets[station];
  return !!t && !isCompleted(t.status);
};
