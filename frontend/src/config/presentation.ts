/**
 * Presentación visual (no son datos de negocio): mesas del salón y textos e
 * imágenes de cada producto. Los productos, precios y recetas vienen de la API.
 */
import type { Product } from "@/types/domain";

/** Mesas disponibles en el salón. */
export const TABLES = ["Mesa 1", "Mesa 2", "Mesa 3", "Mesa 4", "Mesa 5", "Mesa 6"];

interface ProductLook {
  /** Clase CSS del diseño de Figma (imagen y encuadre). */
  slug: string;
  description: string;
  drinkLabel?: string;
}

const looks: Record<string, ProductLook> = {
  "PROD-01": { slug: "classic", description: "El sabor de siempre, hecho en casa." },
  "PROD-02": { slug: "special", description: "Una porción especial de tradición." },
  "PROD-03": { slug: "tranca", description: "Nuestro clásico, entre dos panes." },
  "PROD-04": {
    slug: "juice",
    description: "Natural y recién exprimido.",
    drinkLabel: "100% natural",
  },
  "PROD-05": { slug: "soda", description: "Bien fría, para acompañar.", drinkLabel: "Bien fría" },
};

export function productLook(product: Product): ProductLook {
  return (
    looks[product.id] ?? {
      slug: "",
      description: product.category === "platos" ? "De nuestra cocina." : "De nuestra barra.",
    }
  );
}
