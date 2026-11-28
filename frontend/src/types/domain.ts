/**
 * Modelos de dominio de EL VALLE.
 *
 * Estos tipos representan los contratos que el frontend espera de la futura
 * API REST (Java + Spring Boot). Mantenerlos alineados con los DTO del backend.
 */

export type Unit = "g" | "ml" | "unid";

/** Área de preparación que recibe la comanda. */
export type Station = "cocina" | "barra";

/** Categoría visible del producto; determina a qué estación se envía. */
export type ProductCategory = "Cocina" | "Barra";

/**
 * Estados de una comanda. El flujo es estrictamente hacia adelante:
 * pendiente → en_preparacion → listo. «listo» es el estado final (completado).
 */
export type TicketStatus = "pendiente" | "en_preparacion" | "listo";

export type OrderMode = "mesa" | "para_llevar";

export type Role = "Administrador" | "Mesero/Caja" | "Cocina/Barra";

export interface Supplier {
  id: string;
  name: string;
  /** Rubro principal del proveedor. */
  category: string;
}

export interface Ingredient {
  id: string;
  name: string;
  /** Existencia disponible, en `unit`. */
  stock: number;
  /** Stock mínimo antes de generar alerta, en `unit`. */
  min: number;
  unit: Unit;
  /** Costo de COMPRA por unidad (`unit`), en Bs. No es precio de venta. */
  cost: number;
  supplierId: string;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  /** Precio de VENTA al cliente, en Bs. Solo lo cambia el administrador. */
  price: number;
  /** Costo de receta con los precios de compra iniciales (referencia). */
  baseCost: number;
  /** Cantidad de cada insumo por unidad vendida: { ingredientId: cantidad }. */
  recipe: Record<string, number>;
  description: string;
}

export interface OrderLine {
  productId: string;
  quantity: number;
  /** Precio de venta unitario al momento de registrar el pedido. */
  unitPrice: number;
  /** Costo de receta unitario al momento de registrar el pedido. */
  unitCost: number;
}

export interface StationTicket {
  status: TicketStatus;
  /** ISO 8601 del último cambio de estado. */
  updatedAt: string;
}

export interface Order {
  id: number;
  mode: OrderMode;
  /** Mesa asignada; `null` cuando el pedido es para llevar. */
  table: string | null;
  lines: OrderLine[];
  /** ISO 8601. */
  createdAt: string;
  total: number;
  /** Costo de producción (recetas + envases) congelado al registrar. */
  cost: number;
  /** Solo existen las estaciones que tienen productos en el pedido. */
  tickets: Partial<Record<Station, StationTicket>>;
}

export type MovementType = "entrada" | "ajuste_salida" | "merma";

export interface StockMovement {
  id: string;
  ingredientId: string;
  type: MovementType;
  /** Positivo para entradas, negativo para salidas y mermas. */
  quantity: number;
  reason: string;
  user: Role;
  createdAt: string;
}

export interface SalePriceChange {
  productId: string;
  before: number;
  after: number;
  createdAt: string;
}

export interface PurchaseCostChange {
  ingredientId: string;
  before: number;
  after: number;
  createdAt: string;
}

/* ---------- Solicitudes (payloads de la API) ---------- */

export interface CreateOrderRequest {
  mode: OrderMode;
  table: string | null;
  items: Record<string, number>;
}

export interface StockMovementRequest {
  ingredientId: string;
  type: MovementType;
  /** Cantidad positiva; el signo lo determina `type`. */
  quantity: number;
  reason: string;
  user: Role;
}
