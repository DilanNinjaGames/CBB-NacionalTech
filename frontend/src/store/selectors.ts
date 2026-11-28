import { useMemo } from "react";
import { orderUnits } from "@/domain/calculations";
import { round2 } from "@/domain/format";
import { isOrderActive, isCompleted } from "@/domain/orderStatus";
import type { Ingredient } from "@/types/domain";
import { useApp } from "./AppStore";

/** Indicadores derivados de los datos de la API que comparten varias páginas. */
export function useMetrics() {
  const { state } = useApp();
  const { orders, ingredients, products, alerts: activeAlerts, tickets } = state;
  return useMemo(() => {
    const sales = round2(orders.reduce((s, o) => s + o.total, 0));
    const costs = round2(orders.reduce((s, o) => s + o.cost, 0));
    const profit = round2(sales - costs);
    const popular = products
      .map((p) => {
        const lines = orders.flatMap((o) => o.lines.filter((l) => l.productId === p.id));
        return {
          product: p,
          qty: lines.reduce((s, l) => s + l.quantity, 0),
          revenue: round2(lines.reduce((s, l) => s + l.subtotal, 0)),
          cost: round2(lines.reduce((s, l) => s + l.unitCost * l.quantity, 0)),
        };
      })
      .sort((a, b) => b.qty - a.qty);
    // Alertas activas de alertas_stock, con la existencia vigente del insumo.
    const alerts = activeAlerts
      .map((a) => ingredients.find((i) => i.id === a.ingredientId))
      .filter((i): i is Ingredient => !!i);
    return {
      sales,
      costs,
      profit,
      marginPct: sales ? (profit / sales) * 100 : 0,
      units: orders.reduce((s, o) => s + orderUnits(o), 0),
      activeOrders: orders.filter(isOrderActive).length,
      inPreparation: orders.filter((o) =>
        Object.values(o.tickets).some((t) => t?.status === "en_preparacion"),
      ).length,
      activeKitchen: tickets.cocina.filter((t) => !isCompleted(t.status)).length,
      activeBar: tickets.barra.filter((t) => !isCompleted(t.status)).length,
      alerts,
      popular,
    };
  }, [orders, ingredients, products, activeAlerts, tickets]);
}
