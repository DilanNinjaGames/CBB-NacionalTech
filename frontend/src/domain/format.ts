import type { OrderMode, Unit } from "@/types/domain";

/** Redondeo a 2 decimales para evitar errores de coma flotante. */
export const round2 = (n: number) => Math.round(n * 100) / 100;

export const money = (n: number) =>
  n.toLocaleString("es-BO", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const quantity = (n: number) => round2(n).toLocaleString("es-BO");

export const percent = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;

export const timeOf = (iso: string) =>
  new Date(iso).toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" });

/** Fecha corta y hora: "28/11 14:05". */
export const dateTimeOf = (iso: string) =>
  new Date(iso).toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Unidad comercial en la que se suele expresar el precio de compra. */
export const purchaseUnit = (unit: Unit) => (unit === "g" ? "kg" : unit === "ml" ? "L" : "unid");
const purchaseFactor = (unit: Unit) => (unit === "unid" ? 1 : 1000);

/** Costo por unidad base (Bs/g) → costo por unidad comercial (Bs/kg). */
export const toPurchasePrice = (cost: number, unit: Unit) => round2(cost * purchaseFactor(unit));
/** Costo por unidad comercial (Bs/kg) → costo por unidad base (Bs/g). */
export const fromPurchasePrice = (price: number, unit: Unit) => price / purchaseFactor(unit);

export const formatPurchasePrice = (cost: number, unit: Unit) =>
  `Bs ${money(toPurchasePrice(cost, unit))}/${purchaseUnit(unit)}`;

export const destinationLabel = (mode: OrderMode, table: string | null) =>
  mode === "para_llevar" ? "Para llevar" : (table ?? "Mesa");
