import { useMemo } from "react";
import { isLowStock, orderQty, orderUnits } from "@/domain/calculations";
import { round2 } from "@/domain/format";
import { isOrderActive, isStationActive } from "@/domain/orderStatus";
import { useApp } from "./AppStore";

/** Indicadores derivados que comparten varias páginas. */
export function useMetrics() {
  const { state } = useApp();
  const { orders, ingredients, products } = state;
  return useMemo(() => {
    const sales = round2(orders.reduce((s, o) => s + o.total, 0));
    const costs = round2(orders.reduce((s, o) => s + o.cost, 0));
    const profit = round2(sales - costs);
    const popular = products
      .map((p) => {
        const qty = orders.reduce((s, o) => s + orderQty(o, p.id), 0);
        const revenue = round2(
          orders.reduce(
            (s, o) =>
              s +
              o.lines
                .filter((l) => l.productId === p.id)
                .reduce((a, l) => a + l.unitPrice * l.quantity, 0),
            0,
          ),
        );
        const cost = round2(
          orders.reduce(
            (s, o) =>
              s +
              o.lines
                .filter((l) => l.productId === p.id)
                .reduce((a, l) => a + l.unitCost * l.quantity, 0),
            0,
          ),
        );
        return { product: p, qty, revenue, cost };
      })
      .sort((a, b) => b.qty - a.qty);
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
      activeKitchen: orders.filter((o) => isStationActive(o, "cocina")).length,
      activeBar: orders.filter((o) => isStationActive(o, "barra")).length,
      alerts: ingredients.filter(isLowStock),
      popular,
    };
  }, [orders, ingredients, products]);
}

export const useIngredient = (id: string) => useApp().state.ingredients.find((i) => i.id === id);
