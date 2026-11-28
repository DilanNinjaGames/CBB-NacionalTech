import { createContext, useContext, type ReactNode } from "react";
import type { RouteId } from "./routes";

interface Navigation {
  route: RouteId;
  navigate: (id: RouteId, opts?: { replace?: boolean }) => void;
}

const NavigationContext = createContext<Navigation | null>(null);

export function NavigationProvider({
  value,
  children,
}: {
  value: Navigation;
  children: ReactNode;
}) {
  return <NavigationContext.Provider value={value}>{children}</NavigationContext.Provider>;
}

export function useNavigation() {
  const ctx = useContext(NavigationContext);
  if (!ctx) throw new Error("useNavigation debe usarse dentro de <NavigationProvider>.");
  return ctx;
}
