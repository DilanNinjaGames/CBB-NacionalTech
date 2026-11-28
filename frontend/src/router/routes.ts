import {
  BookOpen,
  Bot,
  ChartNoAxesCombined,
  ChefHat,
  GlassWater,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Sparkles,
  Truck,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "@/types/domain";

export type RouteId =
  | "inicio"
  | "punto-de-venta"
  | "cocina"
  | "barra"
  | "inventario"
  | "menu"
  | "proveedores"
  | "analisis"
  | "prediccion"
  | "reportes"
  | "usuarios";

export interface RouteDef {
  id: RouteId;
  title: string;
  icon: LucideIcon;
  /**
   * Cargos que ven el módulo. Es solo la adaptación visual: el backend valida
   * cada operación con los mismos permisos.
   */
  roles: Role[];
}

export const routes: RouteDef[] = [
  { id: "inicio", title: "Inicio", icon: LayoutDashboard, roles: ["ADMIN"] },
  { id: "punto-de-venta", title: "Punto de venta", icon: ShoppingBag, roles: ["ADMIN", "CAJERO"] },
  { id: "cocina", title: "Cocina", icon: ChefHat, roles: ["ADMIN", "COCINA"] },
  { id: "barra", title: "Barra", icon: GlassWater, roles: ["ADMIN", "BARRA"] },
  { id: "inventario", title: "Inventario", icon: Package, roles: ["ADMIN"] },
  { id: "menu", title: "Menú y recetas", icon: BookOpen, roles: ["ADMIN"] },
  { id: "proveedores", title: "Proveedores", icon: Truck, roles: ["ADMIN"] },
  { id: "reportes", title: "Reportes", icon: ChartNoAxesCombined, roles: ["ADMIN"] },
  { id: "analisis", title: "IA", icon: Sparkles, roles: ["ADMIN"] },
  { id: "prediccion", title: "Predicción IA", icon: Bot, roles: ["ADMIN"] },
  { id: "usuarios", title: "Usuarios", icon: UsersRound, roles: ["ADMIN"] },
];

export const routeById = (id: RouteId) => routes.find((r) => r.id === id)!;

export const canAccess = (id: RouteId, role: Role) => routeById(id).roles.includes(role);

export const homeFor = (role: Role): RouteId =>
  role === "CAJERO"
    ? "punto-de-venta"
    : role === "COCINA"
      ? "cocina"
      : role === "BARRA"
        ? "barra"
        : "inicio";

export const roleLabel: Record<Role, string> = {
  ADMIN: "Administrador",
  CAJERO: "Cajero",
  COCINA: "Cocina",
  BARRA: "Barra",
};
