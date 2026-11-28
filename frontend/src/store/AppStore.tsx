/**
 * Estado de negocio de la aplicación.
 *
 * Toda lectura/escritura pasa por `src/services/api.ts`; el reducer solo
 * refleja las respuestas. Así, reemplazar los datos simulados por la API real
 * no requiere cambios en las páginas.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  type ReactNode,
} from "react";
import {
  catalogService,
  demoService,
  inventoryService,
  orderService,
  supplierService,
} from "@/services/api";
import type {
  CreateOrderRequest,
  Ingredient,
  Order,
  Product,
  PurchaseCostChange,
  Role,
  SalePriceChange,
  Station,
  StockMovement,
  StockMovementRequest,
  Supplier,
} from "@/types/domain";
import { useUi } from "./UiStore";

export interface BusinessData {
  suppliers: Supplier[];
  ingredients: Ingredient[];
  products: Product[];
  orders: Order[];
  movements: StockMovement[];
  salePriceHistory: SalePriceChange[];
  purchaseHistory: PurchaseCostChange[];
}

export interface AppState extends BusinessData {
  status: "loading" | "ready" | "error";
  error: string | null;
  role: Role;
}

type Action =
  | { type: "loaded"; data: BusinessData }
  | { type: "loadFailed"; error: string }
  | { type: "roleChanged"; role: Role }
  | { type: "orderCreated"; order: Order; ingredients: Ingredient[] }
  | { type: "orderUpdated"; order: Order }
  | { type: "movementRecorded"; ingredient: Ingredient; movement: StockMovement }
  | { type: "salePriceChanged"; product: Product; change: SalePriceChange }
  | { type: "purchaseCostChanged"; ingredient: Ingredient; change: PurchaseCostChange };

const replaceById = <T extends { id: string | number }>(list: T[], item: T) =>
  list.map((x) => (x.id === item.id ? item : x));

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case "loaded":
      return { ...state, ...action.data, status: "ready", error: null };
    case "loadFailed":
      return { ...state, status: "error", error: action.error };
    case "roleChanged":
      return { ...state, role: action.role };
    case "orderCreated":
      return { ...state, orders: [...state.orders, action.order], ingredients: action.ingredients };
    case "orderUpdated":
      return { ...state, orders: replaceById(state.orders, action.order) };
    case "movementRecorded":
      return {
        ...state,
        ingredients: replaceById(state.ingredients, action.ingredient),
        movements: [action.movement, ...state.movements],
      };
    case "salePriceChanged":
      return {
        ...state,
        products: replaceById(state.products, action.product),
        salePriceHistory: [action.change, ...state.salePriceHistory],
      };
    case "purchaseCostChanged":
      return {
        ...state,
        ingredients: replaceById(state.ingredients, action.ingredient),
        purchaseHistory: [action.change, ...state.purchaseHistory],
      };
  }
}

const initialState: AppState = {
  status: "loading",
  error: null,
  role: "Administrador",
  suppliers: [],
  ingredients: [],
  products: [],
  orders: [],
  movements: [],
  salePriceHistory: [],
  purchaseHistory: [],
};

async function fetchAll(): Promise<BusinessData> {
  const [suppliers, ingredients, products, orders, movements, salePriceHistory, purchaseHistory] =
    await Promise.all([
      supplierService.listSuppliers(),
      inventoryService.listIngredients(),
      catalogService.listProducts(),
      orderService.listOrders(),
      inventoryService.listMovements(),
      catalogService.listSalePriceHistory(),
      supplierService.listPurchaseHistory(),
    ]);
  return { suppliers, ingredients, products, orders, movements, salePriceHistory, purchaseHistory };
}

interface AppActions {
  reload: () => Promise<void>;
  setRole: (role: Role) => void;
  createOrder: (req: CreateOrderRequest) => Promise<Order | null>;
  advanceTicket: (orderId: number, station: Station) => Promise<Order | null>;
  recordMovement: (req: StockMovementRequest) => Promise<boolean>;
  updateSalePrice: (productId: string, price: number) => Promise<boolean>;
  updatePurchaseCost: (ingredientId: string, cost: number) => Promise<boolean>;
  resetDemo: () => Promise<void>;
}

const AppContext = createContext<{ state: AppState; actions: AppActions } | null>(null);

const errorText = (e: unknown) => (e instanceof Error ? e.message : "Ocurrió un error inesperado.");

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, initialState);
  const { notify } = useUi();

  const reload = useCallback(async () => {
    try {
      dispatch({ type: "loaded", data: await fetchAll() });
    } catch (e) {
      dispatch({ type: "loadFailed", error: errorText(e) });
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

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
      setRole: (role) => dispatch({ type: "roleChanged", role }),
      createOrder: (req) =>
        attempt(async () => {
          const order = await orderService.createOrder(req);
          // El backend descuenta el inventario; se vuelve a consultar.
          const ingredients = await inventoryService.listIngredients();
          dispatch({ type: "orderCreated", order, ingredients });
          return order;
        }),
      advanceTicket: (orderId, station) =>
        attempt(async () => {
          const order = await orderService.advanceTicket(orderId, station);
          dispatch({ type: "orderUpdated", order });
          return order;
        }),
      recordMovement: async (req) =>
        !!(await attempt(async () => {
          const res = await inventoryService.recordMovement(req);
          dispatch({ type: "movementRecorded", ...res });
          return true;
        })),
      updateSalePrice: async (productId, price) =>
        !!(await attempt(async () => {
          const res = await catalogService.updateSalePrice(productId, price);
          dispatch({ type: "salePriceChanged", ...res });
          return true;
        })),
      updatePurchaseCost: async (ingredientId, cost) =>
        !!(await attempt(async () => {
          const res = await supplierService.updatePurchaseCost(ingredientId, cost);
          dispatch({ type: "purchaseCostChanged", ...res });
          return true;
        })),
      resetDemo: async () => {
        await demoService.reset();
        await reload();
      },
    };
  }, [reload, notify]);

  const value = useMemo(() => ({ state, actions }), [state, actions]);
  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp debe usarse dentro de <AppProvider>.");
  return ctx;
}
