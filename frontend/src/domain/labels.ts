import type { ManualMovementType, MovementType } from "@/types/domain";

export const movementTypeLabel: Record<MovementType, string> = {
  venta: "Venta",
  entrada: "Entrada",
  ajuste_salida: "Ajuste de salida",
  merma: "Merma",
};

export const manualMovementTypes: ManualMovementType[] = ["entrada", "ajuste_salida", "merma"];
