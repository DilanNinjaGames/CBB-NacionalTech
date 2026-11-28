/**
 * Enrutador mínimo basado en el hash de la URL (#/cocina, #/inventario...).
 * Evita agregar dependencias y funciona en cualquier hosting estático,
 * incluido el despliegue de Figma Make. Soporta los botones atrás/adelante.
 */
import { useCallback, useEffect, useState } from "react";
import { routes, type RouteId } from "./routes";

const parse = (): RouteId | null => {
  const id = window.location.hash.replace(/^#\/?/, "").split(/[?/]/)[0];
  return routes.some((r) => r.id === id) ? (id as RouteId) : null;
};

export function useHashRoute(fallback: RouteId) {
  const [route, setRoute] = useState<RouteId>(() => parse() ?? fallback);

  useEffect(() => {
    const onChange = () => setRoute(parse() ?? fallback);
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, [fallback]);

  const navigate = useCallback((id: RouteId, { replace = false } = {}) => {
    const hash = `#/${id}`;
    if (replace) window.history.replaceState(null, "", hash);
    else if (window.location.hash !== hash) window.location.hash = hash;
    setRoute(id);
    window.scrollTo({ top: 0 });
  }, []);

  return { route, navigate };
}
