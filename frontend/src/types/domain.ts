/**
 * Modelos de dominio de EL VALLE.
 *
 * Reflejan los DTO de la API REST (backend/ · Java + Spring Boot). Si cambia un
 * DTO en el backend, actualiza aquí el tipo correspondiente.
 */

export type Unit = "g" | "ml" | "unid";

/** Área de preparación que recibe la comanda (productos.area). */
export type Station = "cocina" | "barra";

/** Categoría del producto (productos.categoria). Los envases se descuentan solo para platos. */
export type ProductCategory = "platos" | "bebidas";

/**
 * Estados de una comanda. El flujo es estrictamente hacia adelante:
 * pendiente → en_preparacion → listo. «listo» es el estado final (completado).
 */
export type TicketStatus = "pendiente" | "en_preparacion" | "listo";

export type OrderMode = "mesa" | "para_llevar";

export type OrderStatus = "pendiente" | "en_preparacion" | "listo" | "entregado" | "cancelado";

/** Cargos con acceso a la aplicación (usuarios.rol). */
export type Role = "ADMIN" | "CAJERO" | "COCINA" | "BARRA";

/* ---------- Usuarios y sesión ---------- */

export interface User {
  id: number;
  name: string;
  username: string;
  email: string;
  role: Role;
  active: boolean;
}

export interface LoginResponse {
  token: string;
  /** ISO 8601. */
  expiresAt: string;
  user: User;
}

/* ---------- Catálogo e inventario ---------- */

export interface Supplier {
  id: string;
  name: string;
  phone: string | null;
  active: boolean;
}

export interface Ingredient {
  id: string;
  name: string;
  /** Existencia disponible, en `unit`. */
  stock: number;
  /** Stock mínimo antes de generar alerta, en `unit`. */
  min: number;
  unit: Unit;
  /** Costo de COMPRA vigente por unidad (`unit`), en Bs. No es precio de venta. */
  cost: number;
  initialCost: number;
  initialStock: number;
  supplierId: string;
  /** Insumo que se descuenta por cada plato para llevar. */
  packaging: boolean;
}

/** Existencias sin costos (lo que necesita el punto de venta). */
export interface StockLevel {
  id: string;
  name: string;
  unit: Unit;
  stock: number;
  min: number;
  packaging: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  area: Station;
  /** Precio de VENTA al cliente, en Bs. Solo lo cambia el administrador. */
  price: number;
  /** Costo de receta con los precios de compra iniciales (referencia). */
  baseCost: number;
  /** Costo de receta con los precios de compra vigentes. */
  currentCost: number;
  /** Margen bruto vigente, en %. */
  margin: number;
  /** Cantidad de cada insumo por unidad vendida: { ingredientId: cantidad }. */
  recipe: Record<string, number>;
}

/* ---------- Pedidos y comandas ---------- */

export interface OrderLine {
  productId: string;
  productName: string;
  quantity: number;
  /** Precio de venta unitario al momento de registrar el pedido. */
  unitPrice: number;
  /** Costo de receta unitario al momento de registrar el pedido. */
  unitCost: number;
  subtotal: number;
}

export interface StationTicket {
  status: TicketStatus;
  /** ISO 8601 del último cambio de estado. */
  updatedAt: string;
}

/** Pedido completo (solo ADMIN). */
export interface Order {
  id: string;
  mode: OrderMode;
  /** Mesa asignada; `null` cuando el pedido es para llevar. */
  table: string | null;
  customerName: string;
  customerNit: number;
  lines: OrderLine[];
  /** ISO 8601. */
  createdAt: string;
  total: number;
  /** Costo de producción (recetas + envases) congelado al registrar. */
  cost: number;
  packagingUnits: number;
  status: OrderStatus;
  /** Solo existen las estaciones que tienen productos en el pedido. */
  tickets: Partial<Record<Station, StationTicket>>;
  registeredBy: string | null;
}

/** Comprobante que devuelve el registro de un pedido (sin costos). */
export interface OrderReceipt {
  id: string;
  mode: OrderMode;
  table: string | null;
  customerName: string;
  total: number;
  areas: Station[];
  createdAt: string;
}

/** Comanda de un área, sin importes. */
export interface Ticket {
  orderId: string;
  area: Station;
  status: TicketStatus;
  updatedAt: string;
  createdAt: string;
  mode: OrderMode;
  table: string | null;
  customerName: string;
  lines: { productId: string; productName: string; quantity: number }[];
  packagingUnits: number;
}

/* ---------- Movimientos, historiales y alertas ---------- */

export type MovementType = "venta" | "entrada" | "ajuste_salida" | "merma";
export type ManualMovementType = Exclude<MovementType, "venta">;

export interface StockMovement {
  id: number;
  ingredientId: string;
  type: MovementType;
  /** Positivo para entradas, negativo para salidas y mermas. */
  quantity: number;
  stockAfter: number;
  reason: string;
  user: string | null;
  orderId: string | null;
  createdAt: string;
}

export interface SalePriceChange {
  productId: string;
  before: number;
  after: number;
  createdAt: string;
  user: string | null;
}

export interface PurchaseCostChange {
  id: string;
  ingredientId: string;
  /** `null` si el registro se cargó fuera del sistema sin precio anterior. */
  before: number | null;
  after: number;
  date: string;
  createdAt: string | null;
  note: string | null;
}

export interface StockAlert {
  id: number;
  ingredientId: string;
  ingredientName: string;
  unit: Unit;
  stockAtAlert: number;
  currentStock: number;
  min: number;
  status: "activa" | "resuelta";
  createdAt: string;
}

/* ---------- Reportes ---------- */

export interface ReportSummary {
  date: string;
  orders: number;
  units: number;
  sales: number;
  costs: number;
  profit: number;
  marginPct: number;
  packagingUnits: number;
  products: {
    productId: string;
    name: string;
    units: number;
    revenue: number;
    cost: number;
    profit: number;
  }[];
  consumption: {
    ingredientId: string;
    name: string;
    unit: Unit;
    consumed: number;
    stock: number;
  }[];
}

/* ---------- Módulo IA: indicadores de riesgo ---------- */

export type RiskCategory = "AGOTAMIENTO" | "PRECIO_COMPRA" | "ANOMALIA_INVENTARIO" | "DEMANDA";
export type RiskLevel = "ALTO" | "MEDIO" | "BAJO";
export type ReviewStatus = "pendiente" | "en_revision" | "atendido" | "descartado";

export interface Risk {
  key: string;
  category: RiskCategory;
  title: string;
  target: { type: "insumo" | "producto"; id: string; name: string };
  level: RiskLevel;
  /** Datos que justifican el indicador. */
  evidence: { label: string; value: string }[];
  explanation: string;
  recommendation: string;
  /** Regla determinista aplicada. */
  rule: string;
  /** Tablas y columnas consultadas. */
  sources: string[];
  review: { status: ReviewStatus; reviewedBy: string | null; reviewedAt: string | null };
}

export interface RiskReport {
  generatedAt: string;
  windowDays: number;
  salesDays: number;
  risks: Risk[];
}

/* ---------- Solicitudes (payloads de la API) ---------- */

export interface CreateOrderRequest {
  mode: OrderMode;
  table: string | null;
  customerName?: string;
  customerNit?: number | null;
  items: Record<string, number>;
}

export interface StockMovementRequest {
  ingredientId: string;
  type: ManualMovementType;
  /** Cantidad positiva; el signo lo determina `type`. */
  quantity: number;
  reason: string;
}

export interface CreateUserRequest {
  name: string;
  username: string;
  email: string;
  password: string;
  role: Role;
}

export interface UpdateUserRequest {
  name: string;
  email: string;
  role: Role;
}

export interface SupplierRequest {
  name: string;
  phone: string | null;
  active?: boolean;
}
