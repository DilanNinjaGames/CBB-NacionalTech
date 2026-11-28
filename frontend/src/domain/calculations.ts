/**
 * Reglas de negocio puras para vistas previas y validación inmediata en la UI.
 * El backend aplica las mismas reglas de forma autoritativa al registrar.
 */
import type { Ingredient, Order, OrderMode, Product, StockLevel } from "@/types/domain";
import { round2 } from "./format";

type HasStock = Pick<StockLevel, "id" | "name" | "stock">;

/** Costo de receta por unidad con los precios de compra indicados. */
export const costOf = (product: Product, ingredients: Pick<Ingredient, "id" | "cost">[]) =>
  round2(
    Object.entries(product.recipe).reduce(
      (sum, [id, qty]) => sum + (ingredients.find((i) => i.id === id)?.cost ?? 0) * qty,
      0,
    ),
  );

/** Margen bruto en porcentaje: (precio − costo) / precio. */
export const marginOf = (price: number, cost: number) =>
  price > 0 ? ((price - cost) / price) * 100 : 0;

export const marginTone = (margin: number) =>
  margin >= 50 ? "green" : margin >= 30 ? "amber" : "red";

/** Id del insumo de envases (marcado por el backend). */
export const packagingIdOf = (items: { id: string; packaging: boolean }[]) =>
  items.find((i) => i.packaging)?.id ?? null;

/**
 * Insumos consumidos por un conjunto de productos. Los platos para llevar
 * descuentan además un envase por unidad (las bebidas no).
 */
export function consumption(
  items: Record<string, number>,
  mode: OrderMode,
  products: Product[],
  packagingId: string | null,
) {
  const used: Record<string, number> = {};
  for (const p of products) {
    const qty = items[p.id] || 0;
    if (!qty) continue;
    for (const [id, amount] of Object.entries(p.recipe)) used[id] = (used[id] || 0) + amount * qty;
    if (packagingId && mode === "para_llevar" && p.category === "platos")
      used[packagingId] = (used[packagingId] || 0) + qty;
  }
  return used;
}

/** Primer insumo sin stock suficiente para el pedido, si existe. */
export function findShortage(
  items: Record<string, number>,
  mode: OrderMode,
  products: Product[],
  stock: HasStock[],
  packagingId: string | null,
) {
  const used = consumption(items, mode, products, packagingId);
  return stock.find((i) => round2(used[i.id] || 0) > i.stock);
}

/** ¿Se puede sumar una unidad más del producto al carrito sin agotar insumos? */
export const canAddOne = (
  cart: Record<string, number>,
  productId: string,
  mode: OrderMode,
  products: Product[],
  stock: HasStock[],
  packagingId: string | null,
) =>
  !findShortage(
    { ...cart, [productId]: (cart[productId] || 0) + 1 },
    mode,
    products,
    stock,
    packagingId,
  );

export const cartTotal = (cart: Record<string, number>, products: Product[]) =>
  round2(products.reduce((s, p) => s + p.price * (cart[p.id] || 0), 0));

export const cartUnits = (cart: Record<string, number>) =>
  Object.values(cart).reduce((a, b) => a + b, 0);

export const orderQty = (order: Order, productId: string) =>
  order.lines.find((l) => l.productId === productId)?.quantity ?? 0;

export const orderUnits = (order: Order) => order.lines.reduce((s, l) => s + l.quantity, 0);

export const isLowStock = (i: Pick<Ingredient, "stock" | "min">) => i.stock < i.min;

export const stockLevel = (i: Pick<Ingredient, "stock" | "min">) =>
  i.stock < i.min ? "bajo" : i.stock < i.min * 1.2 ? "cerca" : "ok";
