import { GlassWater } from "lucide-react";
import { productLook } from "@/config/presentation";
import type { Product } from "@/types/domain";

/** Respeta la `base` de Vite (p. ej. al publicar en una subruta). */
export const asset = (path: string) => `${import.meta.env.BASE_URL}${path.replace(/^\//, "")}`;

export function ProductImage({ product, large = false }: { product: Product; large?: boolean }) {
  const look = productLook(product);
  if (product.category === "platos")
    return (
      <img
        className={`food-image ${look.slug} ${large ? "large" : ""}`}
        src={asset("images/silpancho.png")}
        alt={large ? "Silpancho de la casa · fotografía ilustrativa para platos" : ""}
      />
    );
  return (
    <div className={`drink-image ${look.slug} ${large ? "large" : ""}`}>
      <GlassWater size={large ? 68 : 22} strokeWidth={large ? 1 : 1.5} />
      {large && look.drinkLabel && <span>{look.drinkLabel}</span>}
    </div>
  );
}
