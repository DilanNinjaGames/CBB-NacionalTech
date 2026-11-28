/**
 * Indicadores deterministas (reglas fijas, sin IA) que alimentan la sección
 * de Análisis mientras se rediseña. Son cálculos verificables, no predicciones.
 *
 * Cuando exista el servicio de IA, sus resultados deberían llegar por
 * `src/services/api.ts` con su explicación y fuente de datos.
 */
import { costOf, isLowStock, marginOf } from "@/domain/calculations";
import { round2 } from "@/domain/format";
import type { Ingredient, Product } from "@/types/domain";

export interface StockGap {
  ingredient: Ingredient;
  /** Cantidad necesaria para volver al mínimo. */
  toMinimum: number;
  /** Costo de compra de esa cantidad con el precio actual. */
  cost: number;
}

/** Regla: si stock < mínimo, la brecha es (mínimo − stock). */
export const stockGaps = (ingredients: Ingredient[]): StockGap[] =>
  ingredients.filter(isLowStock).map((i) => {
    const toMinimum = round2(i.min - i.stock);
    return { ingredient: i, toMinimum, cost: round2(toMinimum * i.cost) };
  });

export interface MarginShift {
  product: Product;
  baseMargin: number;
  currentMargin: number;
}

/** Variación de margen bruto por cambios en costos de compra. */
export const marginShifts = (products: Product[], ingredients: Ingredient[]): MarginShift[] =>
  products.map((p) => ({
    product: p,
    baseMargin: marginOf(p.price, p.baseCost),
    currentMargin: marginOf(p.price, costOf(p, ingredients)),
  }));
