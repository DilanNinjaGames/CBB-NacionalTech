import type { BadgeTone } from "@/components/ui/Badge";
import type { ReviewStatus, RiskCategory, RiskLevel } from "@/types/domain";

export const categoryLabel: Record<RiskCategory, string> = {
  AGOTAMIENTO: "Agotamiento de insumos",
  PRECIO_COMPRA: "Precios de compra",
  ANOMALIA_INVENTARIO: "Anomalías de inventario",
  DEMANDA: "Demanda",
};

export const categoryHint: Record<RiskCategory, string> = {
  AGOTAMIENTO: "Stock frente al mínimo y días de cobertura",
  PRECIO_COMPRA: "Variaciones y su efecto en márgenes",
  ANOMALIA_INVENTARIO: "Diferencias y salidas que no son ventas",
  DEMANDA: "Lo que se vende frente a lo que se puede preparar",
};

export const levelTone: Record<RiskLevel, BadgeTone> = {
  ALTO: "red",
  MEDIO: "amber",
  BAJO: "cream",
};
export const levelLabel: Record<RiskLevel, string> = { ALTO: "Alto", MEDIO: "Medio", BAJO: "Bajo" };

export const reviewLabel: Record<ReviewStatus, string> = {
  pendiente: "Pendiente",
  en_revision: "En revisión",
  atendido: "Atendido",
  descartado: "Descartado",
};

export const CATEGORIES = Object.keys(categoryLabel) as RiskCategory[];
export const LEVELS: RiskLevel[] = ["ALTO", "MEDIO", "BAJO"];
export const REVIEW_STATES = Object.keys(reviewLabel) as ReviewStatus[];
