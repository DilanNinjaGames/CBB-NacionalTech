import {
  BookOpen,
  ChartNoAxesCombined,
  ChefHat,
  GlassWater,
  LayoutDashboard,
  Package,
  ShoppingBag,
  Sparkles,
  Truck,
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
  | "reportes";

export interface RouteDef {
  id: RouteId;
  title: string;
  icon: LucideIcon;
  /** Roles simulados que pueden abrir la ruta (sin autenticación real). */
  roles: Role[];
}

const ALL: Role[] = ["Administrador", "Mesero/Caja", "Cocina/Barra"];

export const routes: RouteDef[] = [
  { id: "inicio", title: "Inicio", icon: LayoutDashboard, roles: ["Administrador", "Mesero/Caja"] },
  {
    id: "punto-de-venta",
    title: "Punto de venta",
    icon: ShoppingBag,
    roles: ["Administrador", "Mesero/Caja"],
  },
  { id: "cocina", title: "Cocina", icon: ChefHat, roles: ALL },
  { id: "barra", title: "Barra", icon: GlassWater, roles: ALL },
  { id: "inventario", title: "Inventario", icon: Package, roles: ["Administrador"] },
  { id: "menu", title: "Menú y recetas", icon: BookOpen, roles: ["Administrador"] },
  { id: "proveedores", title: "Proveedores", icon: Truck, roles: ["Administrador"] },
  { id: "analisis", title: "Análisis e IA", icon: Sparkles, roles: ["Administrador"] },
  { id: "reportes", title: "Reportes", icon: ChartNoAxesCombined, roles: ["Administrador"] },
];

export const routeById = (id: RouteId) => routes.find((r) => r.id === id)!;

export const canAccess = (id: RouteId, role: Role) => routeById(id).roles.includes(role);

export const homeFor = (role: Role): RouteId =>
  role === "Cocina/Barra" ? "cocina" : role === "Mesero/Caja" ? "punto-de-venta" : "inicio";
