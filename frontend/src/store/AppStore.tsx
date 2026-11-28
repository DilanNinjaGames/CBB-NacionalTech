/**
 * Estado de negocio de la aplicación.
 *
 * Toda lectura/escritura pasa por `src/services/api.ts`. Cada cargo carga solo
 * lo que el backend le permite consultar, y los datos operativos (comandas,
 * existencias, pedidos y alertas) se refrescan periódicamente para reflejar lo
 * que registran otros puestos.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  type ReactNode,
} from "react";
import { useCurrentUser } from "@/auth/AuthContext";
import { catalogService, inventoryService, orderService, supplierService } from "@/services/api";
import type {
  CreateOrderRequest,
  Ingredient,
  Order,
  OrderReceipt,
  Product,
  PurchaseCostChange,
  Role,
  SalePriceChange,
  Station,
  StockAlert,
  StockLevel,
  StockMovement,
  StockMovementRequest,
  Supplier,
  SupplierRequest,
  Ticket,
} from "@/types/domain";
import { useUi } from "./UiStore";

const LIVE_REFRESH_MS = 8000;

export interface BusinessData {
  suppliers: Supplier[];
  ingredients: Ingredient[];
  stock: StockLevel[];
  products: Product[];
  orders: Order[];
  tickets: Record<Station, Ticket[]>;
  alerts: StockAlert[];
  movements: StockMovement[];
  salePriceHistory: SalePriceChange[];
  purchaseHistory: PurchaseCostChange[];
}

export interface AppState extends BusinessData {
  status: "loading" | "ready" | "error";
  error: string | null;
  /** false si falló la última actualización en vivo. */
  online: boolean;
  role: Role;
}

type Action =
  | { type: "loaded"; data: Partial<BusinessData> }
  | { type: "loadFailed"; error: string }
  | { type: "merge"; data: Partial<BusinessData> }
  | { type: "online"; online: boolean }
  | { type: "ticketUpdated"; ticket: Ticket };

const replaceById = <T extends { id: string | number }>(list: T[], item: T) =>
  list.map((x) => (x.id === item.id ? item : x));

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "loaded":
      return { ...state, ...action.data, status: "ready", error: null, online: true };
    case "loadFailed":
      return { ...state, status: "error", error: action.error };
    case "merge":
      return { ...state, ...action.data };
    case "online":
      return state.online === action.online ? state : { ...state, online: action.online };
    case "ticketUpdated": {
      const area = action.ticket.area;
      return {
        ...state,
        tickets: {
          ...state.tickets,
          [area]: state.tickets[area].map((t) =>
            t.orderId === action.ticket.orderId ? action.ticket : t,
          ),
        },
      };
    }
  }
}

const emptyData: BusinessData = {
  suppliers: [],
  ingredients: [],
  stock: [],
  products: [],
  orders: [],
  tickets: { cocina: [], barra: [] },
  alerts: [],
  movements: [],
  salePriceHistory: [],
  purchaseHistory: [],
};

/** Estaciones cuyas comandas puede ver cada cargo. */
export const stationsFor = (role: Role): Station[] =>
  role === "ADMIN"
    ? ["cocina", "barra"]
    : role === "COCINA"
      ? ["cocina"]
      : role === "BARRA"
        ? ["barra"]
        : [];

async function fetchTickets(role: Role) {
  const tickets: Record<Station, Ticket[]> = { cocina: [], barra: [] };
  await Promise.all(
    stationsFor(role).map(async (s) => {
      tickets[s] = await orderService.listTickets(s);
    }),
  );
  return tickets;
}

/** Carga inicial según el cargo. */
async function fetchAll(role: Role): Promise<Partial<BusinessData>> {
  const products = catalogService.listProducts();
  if (role === "CAJERO") {
    const [p, stock] = await Promise.all([products, inventoryService.listStock()]);
    return { products: p, stock };
  }
  if (role === "COCINA" || role === "BARRA") {
    const [p, tickets] = await Promise.all([products, fetchTickets(role)]);
    return { products: p, tickets };
  }
  const [
    p,
    suppliers,
    ingredients,
    stock,
    orders,
    tickets,
    alerts,
    movements,
    salePriceHistory,
    purchaseHistory,
  ] = await Promise.all([
    products,
    supplierService.listSuppliers(),
    inventoryService.listIngredients(),
    inventoryService.listStock(),
    orderService.listOrders(),
    fetchTickets(role),
    inventoryService.listAlerts(),
    inventoryService.listMovements(),
    catalogService.listSalePriceHistory(),
    supplierService.listPurchaseHistory(),
  ]);
  return {
    products: p,
    suppliers,
    ingredients,
    stock,
    orders,
    tickets,
    alerts,
    movements,
    salePriceHistory,
    purchaseHistory,
  };
}

/** Datos que cambian por la operación de otros puestos. */
async function fetchLive(role: Role): Promise<Partial<BusinessData>> {
  if (role === "CAJERO") return { stock: await inventoryService.listStock() };
  if (role === "COCINA" || role === "BARRA") return { tickets: await fetchTickets(role) };
  const [orders, tickets, stock, ingredients, alerts] = await Promise.all([
    orderService.listOrders(),
    fetchTickets(role),
    inventoryService.listStock(),
    inventoryService.listIngredients(),
    inventoryService.listAlerts(),
  ]);
  return { orders, tickets, stock, ingredients, alerts };
}

interface AppActions {
  reload: () => Promise<void>;
  refreshLive: () => Promise<void>;
  createOrder: (req: CreateOrderRequest) => Promise<OrderReceipt | null>;
  advanceTicket: (orderId: string, station: Station) => Promise<Ticket | null>;
  recordMovement: (req: StockMovementRequest) => Promise<boolean>;
  updateSalePrice: (productId: string, price: number) => Promise<boolean>;
  updatePurchaseCost: (ingredientId: string, cost: number, note?: string) => Promise<boolean>;
  saveSupplier: (id: string | null, req: SupplierRequest) => Promise<boolean>;
}

const AppContext = createContext<{ state: AppState; actions: AppActions } | null>(null);

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Ocurrió un error inesperado.");

export function AppProvider({ children }: { children: ReactNode }) {
  const { role } = useCurrentUser();
  const [state, dispatch] = useReducer(reducer, {
    ...emptyData,
    status: "loading",
    error: null,
    online: true,
    role,
  });
  const { notify } = useUi();
  const refreshing = useRef(false);

  const reload = useCallback(async () => {
    try {
      dispatch({ type: "loaded", data: await fetchAll(role) });
    } catch (e) {
      dispatch({ type: "loadFailed", error: errorText(e) });
    }
  }, [role]);

  const refreshLive = useCallback(async () => {
    if (refreshing.current) return;
    refreshing.current = true;
    try {
      dispatch({ type: "merge", data: await fetchLive(role) });
      dispatch({ type: "online", online: true });
    } catch {
      dispatch({ type: "online", online: false });
    } finally {
      refreshing.current = false;
    }
  }, [role]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    if (state.status !== "ready") return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void refreshLive();
    }, LIVE_REFRESH_MS);
    return () => window.clearInterval(timer);
  }, [state.status, refreshLive]);

  const actions = useMemo<AppActions>(() => {
    /** Ejecuta una operación y muestra el error al usuario si falla. */
    async function attempt<T>(fn: () => Promise<T>): Promise<T | null> {
      try {
        return await fn();
      } catch (e) {
        notify(errorText(e), "error");
        return null;
      }
    }
    return {
      reload,
      refreshLive,
      createOrder: (req) =>
        attempt(async () => {
          const receipt = await orderService.createOrder(req);
          // El backend descontó el inventario y creó las comandas: se vuelve a consultar.
          await refreshLive();
          return receipt;
        }),
      advanceTicket: (orderId, station) =>
        attempt(async () => {
          const ticket = await orderService.advanceTicket(orderId, station);
          dispatch({ type: "ticketUpdated", ticket });
          if (role === "ADMIN") void refreshLive();
          return ticket;
        }),
      recordMovement: async (req) =>
        !!(await attempt(async () => {
          const { ingredient, movement } = await inventoryService.recordMovement(req);
          dispatch({
            type: "merge",
            data: {
              ingredients: replaceById(state.ingredients, ingredient),
              movements: [movement, ...state.movements],
            },
          });
          await refreshLive();
          return true;
        })),
      updateSalePrice: async (productId, price) =>
        !!(await attempt(async () => {
          const { product, change } = await catalogService.updateSalePrice(productId, price);
          dispatch({
            type: "merge",
            data: {
              products: replaceById(state.products, product),
              salePriceHistory: [change, ...state.salePriceHistory],
            },
          });
          return true;
        })),
      updatePurchaseCost: async (ingredientId, cost, note) =>
        !!(await attempt(async () => {
          const { ingredient, change } = await supplierService.updatePurchaseCost(
            ingredientId,
            cost,
            note,
          );
          // El backend recalculó costos y márgenes de las recetas (no los precios de venta).
          const products = await catalogService.listProducts();
          dispatch({
            type: "merge",
            data: {
              ingredients: replaceById(state.ingredients, ingredient),
              purchaseHistory: [change, ...state.purchaseHistory],
              products,
            },
          });
          return true;
        })),
      saveSupplier: async (id, req) =>
        !!(await attempt(async () => {
          const saved = id
            ? await supplierService.update(id, req)
            : await supplierService.create(req);
          dispatch({
            type: "merge",
            data: {
              suppliers: id ? replaceById(state.suppliers, saved) : [...state.suppliers, saved],
            },
          });
          return true;
        })),
    };
  }, [
    reload,
    refreshLive,
    notify,
    role,
    state.ingredients,
    state.movements,
    state.products,
    state.salePriceHistory,
    state.purchaseHistory,
    state.suppliers,
  ]);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>.");
  return ctx;
}
