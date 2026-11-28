/**
 * Reglas de negocio puras (sin estado ni efectos). Se usan tanto en la UI
 * (vistas previas, validación inmediata) como en el adaptador de datos simulados.
 * El backend deberá aplicar las mismas reglas de forma autoritativa.
 */
import { PACKAGING_ID } from "@/data/mockData";
import type {
  Ingredient,
  Order,
  OrderMode,
  Product,
  ProductCategory,
  Station,
} from "@/types/domain";
import { round2 } from "./format";

export const stationOf = (category: ProductCategory): Station =>
  category === "Cocina" ? "cocina" : "barra";

export const categoryOf = (station: Station): ProductCategory =>
  station === "cocina" ? "Cocina" : "Barra";

/** Costo de receta por unidad con los precios de compra actuales. */
export const costOf = (product: Product, ingredients: Ingredient[]) =>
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

/**
 * Insumos consumidos por un conjunto de productos. Los platos para llevar
 * descuentan además un envase por unidad (las bebidas no).
 */
export function consumption(items: Record<string, number>, mode: OrderMode, products: Product[]) {
  const used: Record<string, number> = {};
  for (const p of products) {
    const qty = items[p.id] || 0;
    if (!qty) continue;
    for (const [id, amount] of Object.entries(p.recipe)) used[id] = (used[id] || 0) + amount * qty;
    if (mode === "para_llevar" && p.category === "Cocina")
      used[PACKAGING_ID] = (used[PACKAGING_ID] || 0) + qty;
  }
  return used;
}

/** Primer insumo sin stock suficiente para el pedido, si existe. */
export function findShortage(
  items: Record<string, number>,
  mode: OrderMode,
  products: Product[],
  ingredients: Ingredient[],
) {
  const used = consumption(items, mode, products);
  return ingredients.find((i) => round2(used[i.id] || 0) > i.stock);
}

/** ¿Se puede sumar una unidad más del producto al carrito sin agotar insumos? */
export const canAddOne = (
  cart: Record<string, number>,
  productId: string,
  mode: OrderMode,
  products: Product[],
  ingredients: Ingredient[],
) =>
  !findShortage({ ...cart, [productId]: (cart[productId] || 0) + 1 }, mode, products, ingredients);

export const cartTotal = (cart: Record<string, number>, products: Product[]) =>
  round2(products.reduce((s, p) => s + p.price * (cart[p.id] || 0), 0));

export const cartUnits = (cart: Record<string, number>) =>
  Object.values(cart).reduce((a, b) => a + b, 0);

export const orderItems = (order: Order) =>
  Object.fromEntries(order.lines.map((l) => [l.productId, l.quantity])) as Record<string, number>;

export const orderQty = (order: Order, productId: string) =>
  order.lines.find((l) => l.productId === productId)?.quantity ?? 0;

export const orderUnits = (order: Order) => order.lines.reduce((s, l) => s + l.quantity, 0);

export const orderConsumption = (order: Order, products: Product[]) =>
  consumption(orderItems(order), order.mode, products);

/** Consumo total de un insumo en una lista de pedidos. */
export const consumedBy = (orders: Order[], ingredientId: string, products: Product[]) =>
  round2(orders.reduce((s, o) => s + (orderConsumption(o, products)[ingredientId] || 0), 0));

export const isLowStock = (i: Ingredient) => i.stock < i.min;

export const stockLevel = (i: Ingredient) =>
  i.stock < i.min ? "bajo" : i.stock < i.min * 1.2 ? "cerca" : "ok";
