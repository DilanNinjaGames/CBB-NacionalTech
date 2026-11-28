/**
 * Adaptador de datos simulados en memoria.
 *
 * Emula las respuestas de la API para que la interfaz funcione sin backend.
 * NO es un backend ni persiste datos: todo se reinicia al recargar la página.
 * Cada función devuelve copias para que la UI nunca mute este estado.
 */
import * as seed from "@/data/mockData";
import { consumption, costOf, findShortage, stationOf } from "@/domain/calculations";
import { nowIso, round2 } from "@/domain/format";
import { nextTicketStatus } from "@/domain/orderStatus";
import type {
  CreateOrderRequest,
  Ingredient,
  Order,
  Product,
  PurchaseCostChange,
  SalePriceChange,
  Station,
  StockMovement,
  StockMovementRequest,
  Supplier,
} from "@/types/domain";
import { ApiError } from "../httpClient";

interface Db {
  suppliers: Supplier[];
  ingredients: Ingredient[];
  products: Product[];
  orders: Order[];
  movements: StockMovement[];
  salePriceHistory: SalePriceChange[];
  purchaseHistory: PurchaseCostChange[];
}

const fresh = (): Db => ({
  suppliers: structuredClone(seed.suppliers),
  ingredients: structuredClone(seed.ingredients),
  products: structuredClone(seed.products),
  orders: [],
  movements: [],
  salePriceHistory: [],
  purchaseHistory: [],
});

let db = fresh();

/** Simula la latencia asíncrona de una API y aísla los datos devueltos. */
const respond = <T>(value: T): Promise<T> => Promise.resolve(structuredClone(value));
const fail = (message: string, status = 400): Promise<never> =>
  Promise.reject(new ApiError(message, status));

export const mockDb = {
  reset() {
    db = fresh();
    return respond(undefined);
  },

  listSuppliers: () => respond(db.suppliers),
  listIngredients: () => respond(db.ingredients),
  listProducts: () => respond(db.products),
  listOrders: () => respond(db.orders),
  listMovements: () => respond(db.movements),
  listSalePriceHistory: () => respond(db.salePriceHistory),
  listPurchaseHistory: () => respond(db.purchaseHistory),

  createOrder(req: CreateOrderRequest) {
    const items = Object.fromEntries(Object.entries(req.items).filter(([, q]) => q > 0));
    const lines = db.products
      .filter((p) => items[p.id])
      .map((p) => ({
        productId: p.id,
        quantity: items[p.id],
        unitPrice: p.price,
        unitCost: costOf(p, db.ingredients),
      }));
    if (!lines.length) return fail("Agrega al menos un producto.");
    if (req.mode === "mesa" && !req.table) return fail("Selecciona una mesa.");
    const shortage = findShortage(items, req.mode, db.products, db.ingredients);
    if (shortage) return fail(`Stock insuficiente: ${shortage.name}. Revisa las cantidades.`, 409);

    const used = consumption(items, req.mode, db.products);
    const packaging = db.ingredients.find((i) => i.id === seed.PACKAGING_ID);
    const createdAt = nowIso();
    const stations = new Set(
      lines.map((l) => stationOf(db.products.find((p) => p.id === l.productId)!.category)),
    );
    const order: Order = {
      id: Math.max(100, ...db.orders.map((o) => o.id)) + 1,
      mode: req.mode,
      table: req.mode === "mesa" ? req.table : null,
      lines,
      createdAt,
      total: round2(lines.reduce((s, l) => s + l.unitPrice * l.quantity, 0)),
      cost: round2(
        lines.reduce((s, l) => s + l.unitCost * l.quantity, 0) +
          (used[seed.PACKAGING_ID] || 0) * (packaging?.cost ?? 0),
      ),
      tickets: Object.fromEntries(
        [...stations].map((s) => [s, { status: "pendiente" as const, updatedAt: createdAt }]),
      ),
    };
    db.orders.push(order);
    db.ingredients = db.ingredients.map((i) => ({
      ...i,
      stock: round2(i.stock - (used[i.id] || 0)),
    }));
    return respond(order);
  },

  advanceTicket(orderId: number, station: Station) {
    const order = db.orders.find((o) => o.id === orderId);
    const ticket = order?.tickets[station];
    if (!order || !ticket) return fail("Comanda no encontrada.", 404);
    const next = nextTicketStatus(ticket.status);
    if (!next) return fail("La comanda ya está completada.", 409);
    order.tickets[station] = { status: next, updatedAt: nowIso() };
    return respond(order);
  },

  recordMovement(req: StockMovementRequest) {
    const ingredient = db.ingredients.find((i) => i.id === req.ingredientId);
    if (!ingredient) return fail("Insumo no encontrado.", 404);
    if (!(req.quantity > 0)) return fail("La cantidad debe ser mayor a cero.");
    if (!req.reason.trim()) return fail("Indica el motivo del movimiento.");
    const change = req.type === "entrada" ? req.quantity : -req.quantity;
    if (ingredient.stock + change < 0) return fail("Stock insuficiente para esa salida.", 409);
    ingredient.stock = round2(ingredient.stock + change);
    const movement: StockMovement = {
      id: `MOV-${db.movements.length + 1}`,
      ingredientId: req.ingredientId,
      type: req.type,
      quantity: change,
      reason: req.reason.trim(),
      user: req.user,
      createdAt: nowIso(),
    };
    db.movements.unshift(movement);
    return respond({ ingredient, movement });
  },

  /** Cambia el precio de VENTA. No toca costos de compra. */
  updateSalePrice(productId: string, price: number) {
    const product = db.products.find((p) => p.id === productId);
    if (!product) return fail("Producto no encontrado.", 404);
    if (!(price > 0)) return fail("El precio debe ser mayor a cero.");
    const change: SalePriceChange = {
      productId,
      before: product.price,
      after: price,
      createdAt: nowIso(),
    };
    product.price = price;
    db.salePriceHistory.unshift(change);
    return respond({ product, change });
  },

  /** Cambia el costo de COMPRA de un insumo. Nunca modifica precios de venta. */
  updatePurchaseCost(ingredientId: string, cost: number) {
    const ingredient = db.ingredients.find((i) => i.id === ingredientId);
    if (!ingredient) return fail("Insumo no encontrado.", 404);
    if (!(cost > 0)) return fail("El costo debe ser mayor a cero.");
    const change: PurchaseCostChange = {
      ingredientId,
      before: ingredient.cost,
      after: cost,
      createdAt: nowIso(),
    };
    ingredient.cost = cost;
    db.purchaseHistory.unshift(change);
    return respond({ ingredient, change });
  },
};
