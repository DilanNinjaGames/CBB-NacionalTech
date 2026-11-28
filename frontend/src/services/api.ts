/**
 * Punto único de acceso a datos para toda la aplicación.
 *
 * Cada método usa el adaptador simulado mientras `USE_MOCK_API` sea `true`.
 * Para integrar el backend basta con definir `VITE_API_BASE_URL` y ajustar
 * aquí las rutas a los endpoints reales de Spring Boot; las páginas y el
 * store no necesitan cambios.
 *
 * Los endpoints indicados son una PROPUESTA de contrato, no una API existente.
 */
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
import { USE_MOCK_API, get, patch, post } from "./httpClient";
import { mockDb } from "./mock/mockDb";

export const catalogService = {
  /** GET /api/products */
  listProducts: (): Promise<Product[]> =>
    USE_MOCK_API ? mockDb.listProducts() : get("/api/products"),
  /** PATCH /api/products/{id}/price  { price } */
  updateSalePrice: (
    productId: string,
    price: number,
  ): Promise<{ product: Product; change: SalePriceChange }> =>
    USE_MOCK_API
      ? mockDb.updateSalePrice(productId, price)
      : patch(`/api/products/${productId}/price`, { price }),
  /** GET /api/products/price-history */
  listSalePriceHistory: (): Promise<SalePriceChange[]> =>
    USE_MOCK_API ? mockDb.listSalePriceHistory() : get("/api/products/price-history"),
};

export const inventoryService = {
  /** GET /api/ingredients */
  listIngredients: (): Promise<Ingredient[]> =>
    USE_MOCK_API ? mockDb.listIngredients() : get("/api/ingredients"),
  /** GET /api/inventory/movements */
  listMovements: (): Promise<StockMovement[]> =>
    USE_MOCK_API ? mockDb.listMovements() : get("/api/inventory/movements"),
  /** POST /api/inventory/movements */
  recordMovement: (
    req: StockMovementRequest,
  ): Promise<{ ingredient: Ingredient; movement: StockMovement }> =>
    USE_MOCK_API ? mockDb.recordMovement(req) : post("/api/inventory/movements", req),
};

export const supplierService = {
  /** GET /api/suppliers */
  listSuppliers: (): Promise<Supplier[]> =>
    USE_MOCK_API ? mockDb.listSuppliers() : get("/api/suppliers"),
  /** PATCH /api/ingredients/{id}/purchase-cost  { cost } */
  updatePurchaseCost: (
    ingredientId: string,
    cost: number,
  ): Promise<{ ingredient: Ingredient; change: PurchaseCostChange }> =>
    USE_MOCK_API
      ? mockDb.updatePurchaseCost(ingredientId, cost)
      : patch(`/api/ingredients/${ingredientId}/purchase-cost`, { cost }),
  /** GET /api/ingredients/purchase-history */
  listPurchaseHistory: (): Promise<PurchaseCostChange[]> =>
    USE_MOCK_API ? mockDb.listPurchaseHistory() : get("/api/ingredients/purchase-history"),
};

export const orderService = {
  /** GET /api/orders */
  listOrders: (): Promise<Order[]> => (USE_MOCK_API ? mockDb.listOrders() : get("/api/orders")),
  /** POST /api/orders — el backend descuenta inventario y crea las comandas. */
  createOrder: (req: CreateOrderRequest): Promise<Order> =>
    USE_MOCK_API ? mockDb.createOrder(req) : post("/api/orders", req),
  /** POST /api/orders/{id}/tickets/{station}/advance — solo avanza, nunca retrocede. */
  advanceTicket: (orderId: number, station: Station): Promise<Order> =>
    USE_MOCK_API
      ? mockDb.advanceTicket(orderId, station)
      : post(`/api/orders/${orderId}/tickets/${station}/advance`, {}),
};

/** Solo disponible con datos simulados: reinicia la sesión de demostración. */
export const demoService = {
  isAvailable: USE_MOCK_API,
  reset: () => (USE_MOCK_API ? mockDb.reset() : Promise.resolve()),
};

export { ApiError, USE_MOCK_API } from "./httpClient";
