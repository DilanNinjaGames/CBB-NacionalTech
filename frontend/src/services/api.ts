/**
 * Punto único de acceso a datos. Cada método corresponde a un endpoint del
 * backend (backend/README.md documenta permisos y formatos). Las páginas y el
 * store nunca llaman a fetch directamente.
 */
import type {
  CreateOrderRequest,
  CreateUserRequest,
  Ingredient,
  LoginResponse,
  Order,
  OrderReceipt,
  Product,
  PurchaseCostChange,
  ReportSummary,
  ReviewStatus,
  Risk,
  RiskReport,
  SalePriceChange,
  Station,
  StockAlert,
  StockLevel,
  StockMovement,
  StockMovementRequest,
  Supplier,
  SupplierRequest,
  Ticket,
  UpdateUserRequest,
  User,
} from "@/types/domain";
import { get, patch, post, put } from "./httpClient";

export const authService = {
  /** POST /api/auth/login (público) */
  login: (username: string, password: string) =>
    post<LoginResponse>("/api/auth/login", { username, password }),
  /** GET /api/auth/me */
  me: () => get<User>("/api/auth/me"),
};

export const userService = {
  /** GET /api/users · ADMIN */
  list: () => get<User[]>("/api/users"),
  /** POST /api/users · ADMIN */
  create: (req: CreateUserRequest) => post<User>("/api/users", req),
  /** PATCH /api/users/{id} · ADMIN */
  update: (id: number, req: UpdateUserRequest) => patch<User>(`/api/users/${id}`, req),
  /** PATCH /api/users/{id}/status · ADMIN */
  setActive: (id: number, active: boolean) => patch<User>(`/api/users/${id}/status`, { active }),
  /** PUT /api/users/{id}/password · ADMIN */
  resetPassword: (id: number, password: string) =>
    put<void>(`/api/users/${id}/password`, { password }),
};

export const catalogService = {
  /** GET /api/products · todos los roles */
  listProducts: () => get<Product[]>("/api/products"),
  /** PATCH /api/products/{id}/price · ADMIN */
  updateSalePrice: (productId: string, price: number) =>
    patch<{ product: Product; change: SalePriceChange }>(`/api/products/${productId}/price`, {
      price,
    }),
  /** GET /api/products/price-history · ADMIN */
  listSalePriceHistory: () => get<SalePriceChange[]>("/api/products/price-history"),
};

export const inventoryService = {
  /** GET /api/ingredients · ADMIN */
  listIngredients: () => get<Ingredient[]>("/api/ingredients"),
  /** GET /api/inventory/stock · ADMIN, CAJERO */
  listStock: () => get<StockLevel[]>("/api/inventory/stock"),
  /** GET /api/inventory/movements · ADMIN (movimientos manuales y mermas) */
  listMovements: () => get<StockMovement[]>("/api/inventory/movements"),
  /** POST /api/inventory/movements · ADMIN */
  recordMovement: (req: StockMovementRequest) =>
    post<{ ingredient: Ingredient; movement: StockMovement }>("/api/inventory/movements", req),
  /** GET /api/alerts · ADMIN (alertas_stock activas) */
  listAlerts: () => get<StockAlert[]>("/api/alerts"),
};

export const supplierService = {
  /** GET /api/suppliers · ADMIN */
  listSuppliers: () => get<Supplier[]>("/api/suppliers"),
  /** POST /api/suppliers · ADMIN */
  create: (req: SupplierRequest) => post<Supplier>("/api/suppliers", req),
  /** PATCH /api/suppliers/{id} · ADMIN */
  update: (id: string, req: SupplierRequest) => patch<Supplier>(`/api/suppliers/${id}`, req),
  /** PATCH /api/ingredients/{id}/purchase-cost · ADMIN */
  updatePurchaseCost: (ingredientId: string, cost: number, note?: string) =>
    patch<{ ingredient: Ingredient; change: PurchaseCostChange }>(
      `/api/ingredients/${ingredientId}/purchase-cost`,
      { cost, note },
    ),
  /** GET /api/ingredients/purchase-history · ADMIN (precios_historicos) */
  listPurchaseHistory: () => get<PurchaseCostChange[]>("/api/ingredients/purchase-history"),
};

export const orderService = {
  /** GET /api/orders · ADMIN (pedidos de hoy) */
  listOrders: () => get<Order[]>("/api/orders"),
  /** POST /api/orders · ADMIN, CAJERO — descuenta inventario y crea las comandas. */
  createOrder: (req: CreateOrderRequest) => post<OrderReceipt>("/api/orders", req),
  /** GET /api/tickets?area= · ADMIN, COCINA (cocina), BARRA (barra) */
  listTickets: (area: Station) => get<Ticket[]>(`/api/tickets?area=${area}`),
  /** POST /api/tickets/{id}/{area}/advance — solo avanza, nunca retrocede. */
  advanceTicket: (orderId: string, area: Station) =>
    post<Ticket>(`/api/tickets/${encodeURIComponent(orderId)}/${area}/advance`),
};

export const reportService = {
  /** GET /api/reports/summary · ADMIN (jornada de hoy) */
  summary: () => get<ReportSummary>("/api/reports/summary"),
};

export const analysisService = {
  /** GET /api/analysis/risks · ADMIN */
  risks: () => get<RiskReport>("/api/analysis/risks"),
  /** PUT /api/analysis/risks/{key}/review · ADMIN */
  review: (key: string, status: ReviewStatus) =>
    put<Risk["review"]>(`/api/analysis/risks/${encodeURIComponent(key)}/review`, { status }),
};

export { ApiError } from "./httpClient";
