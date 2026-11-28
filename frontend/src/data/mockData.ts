/**
 * Datos simulados basados en el paquete oficial del proyecto.
 *
 * Solo se consumen a través de `src/services/mock/mockDb.ts`. Cuando exista el
 * backend, estos valores vendrán de la API y este archivo podrá eliminarse.
 *
 * Insumos principales (paquete oficial): carne, naranja, soda y envases.
 * Los insumos complementarios, proveedores y cantidades de receta son ejemplos.
 */
import type { CreateOrderRequest, Ingredient, Product, Supplier } from "@/types/domain";

export const suppliers: Supplier[] = [
  { id: "PROV-01", name: "Frigorífico del Valle", category: "Carnes" },
  { id: "PROV-02", name: "Frutas del mercado", category: "Frutas y verduras" },
  { id: "PROV-03", name: "Distribuidora Central", category: "Bebidas" },
  { id: "PROV-04", name: "Envapack", category: "Envases" },
  { id: "PROV-05", name: "Abarrotes La Cancha", category: "Abarrotes" },
  { id: "PROV-06", name: "Panadería del barrio", category: "Panadería" },
];

export const ingredients: Ingredient[] = [
  // Insumos principales del paquete oficial
  {
    id: "INS-01",
    name: "Carne de res",
    stock: 2500,
    min: 1500,
    unit: "g",
    cost: 0.048,
    supplierId: "PROV-01",
  },
  {
    id: "INS-02",
    name: "Naranja",
    stock: 3500,
    min: 2000,
    unit: "g",
    cost: 0.006,
    supplierId: "PROV-02",
  },
  {
    id: "INS-03",
    name: "Soda personal",
    stock: 48,
    min: 20,
    unit: "unid",
    cost: 4.5,
    supplierId: "PROV-03",
  },
  {
    id: "INS-04",
    name: "Envases desechables",
    stock: 100,
    min: 30,
    unit: "unid",
    cost: 1,
    supplierId: "PROV-04",
  },
  // Insumos complementarios de ejemplo
  {
    id: "INS-05",
    name: "Arroz",
    stock: 10000,
    min: 3000,
    unit: "g",
    cost: 0.008,
    supplierId: "PROV-05",
  },
  {
    id: "INS-06",
    name: "Papa",
    stock: 15000,
    min: 4000,
    unit: "g",
    cost: 0.005,
    supplierId: "PROV-02",
  },
  {
    id: "INS-07",
    name: "Huevo",
    stock: 90,
    min: 30,
    unit: "unid",
    cost: 0.8,
    supplierId: "PROV-05",
  },
  {
    id: "INS-08",
    name: "Pan molido",
    stock: 4000,
    min: 1000,
    unit: "g",
    cost: 0.015,
    supplierId: "PROV-05",
  },
  {
    id: "INS-09",
    name: "Tomate",
    stock: 5000,
    min: 1000,
    unit: "g",
    cost: 0.008,
    supplierId: "PROV-02",
  },
  {
    id: "INS-10",
    name: "Cebolla",
    stock: 4000,
    min: 1000,
    unit: "g",
    cost: 0.006,
    supplierId: "PROV-02",
  },
  {
    id: "INS-11",
    name: "Aceite",
    stock: 5000,
    min: 1500,
    unit: "ml",
    cost: 0.015,
    supplierId: "PROV-05",
  },
  { id: "INS-12", name: "Pan", stock: 60, min: 15, unit: "unid", cost: 1.3, supplierId: "PROV-06" },
  {
    id: "INS-13",
    name: "Azúcar",
    stock: 5000,
    min: 1000,
    unit: "g",
    cost: 0.005,
    supplierId: "PROV-05",
  },
];

/** Id del insumo que se descuenta por cada plato para llevar. */
export const PACKAGING_ID = "INS-04";

export const products: Product[] = [
  {
    id: "classic",
    name: "Silpancho Clásico",
    category: "Cocina",
    price: 28,
    baseCost: 11.4,
    description: "El sabor de siempre, hecho en casa.",
    recipe: {
      "INS-01": 140,
      "INS-05": 100,
      "INS-06": 200,
      "INS-07": 1,
      "INS-08": 40,
      "INS-09": 40,
      "INS-10": 30,
      "INS-11": 65.33333333333333,
    },
  },
  {
    id: "special",
    name: "Silpancho Especial",
    category: "Cocina",
    price: 35,
    baseCost: 15.4,
    description: "Una porción especial de tradición.",
    recipe: {
      "INS-01": 200,
      "INS-05": 150,
      "INS-06": 250,
      "INS-07": 2,
      "INS-08": 50,
      "INS-09": 50,
      "INS-10": 50,
      "INS-11": 20,
    },
  },
  {
    id: "tranca",
    name: "Trancapecho",
    category: "Cocina",
    price: 22,
    baseCost: 9.55,
    description: "Nuestro clásico, entre dos panes.",
    recipe: {
      "INS-01": 110,
      "INS-05": 60,
      "INS-06": 100,
      "INS-07": 1,
      "INS-08": 20,
      "INS-09": 25,
      "INS-10": 20,
      "INS-11": 38,
      "INS-12": 1,
    },
  },
  {
    id: "juice",
    name: "Jugo de Naranja",
    category: "Barra",
    price: 10,
    baseCost: 3.6,
    description: "Natural y recién exprimido.",
    recipe: { "INS-02": 500, "INS-13": 120 },
  },
  {
    id: "soda",
    name: "Soda Personal",
    category: "Barra",
    price: 8,
    baseCost: 4.5,
    description: "Bien fría, para acompañar.",
    recipe: { "INS-03": 1 },
  },
];

export const tables = ["Mesa 1", "Mesa 2", "Mesa 3", "Mesa 4", "Mesa 5", "Mesa 6"];

/** Guion de la demo guiada (paquete oficial). */
export const demoScript = {
  purchaseChange: { ingredientId: "INS-01", newCost: 0.056 },
  orders: [
    { mode: "mesa", table: "Mesa 3", items: { classic: 6, juice: 4 } },
    { mode: "para_llevar", table: null, items: { classic: 4, tranca: 4, soda: 2 } },
    { mode: "mesa", table: "Mesa 1", items: { tranca: 2, juice: 2, soda: 2 } },
  ] satisfies CreateOrderRequest[] as CreateOrderRequest[],
  /** Saldos esperados al terminar el guion, para verificar el cálculo. */
  expectedStock: [
    { ingredientId: "INS-01", expected: 440 },
    { ingredientId: "INS-02", expected: 500 },
    { ingredientId: "INS-03", expected: 44 },
    { ingredientId: "INS-04", expected: 92 },
  ],
};
