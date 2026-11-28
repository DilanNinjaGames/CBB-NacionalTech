-- =====================================================================
-- EL VALLE · Datos iniciales del catálogo (paquete oficial del proyecto)
--
-- IDEMPOTENTE: ON CONFLICT DO NOTHING nunca sobrescribe filas existentes,
-- así que no revierte precios, stock ni recetas modificados después.
-- No crea usuarios: el primer administrador se inicializa con variables de
-- entorno (ver backend/README.md).
--
-- Insumos principales oficiales: carne, naranja, soda y envases.
-- Los insumos complementarios, proveedores y cantidades de receta son
-- valores de ejemplo coherentes con los costos base del paquete.
-- =====================================================================

INSERT INTO proveedores (proveedor_id, nombre, telefono, activo) VALUES
    ('PROV-01', 'Frigorífico del Valle', NULL, TRUE),
    ('PROV-02', 'Frutas del mercado', NULL, TRUE),
    ('PROV-03', 'Distribuidora Central', NULL, TRUE),
    ('PROV-04', 'Envapack', NULL, TRUE),
    ('PROV-05', 'Abarrotes La Cancha', NULL, TRUE),
    ('PROV-06', 'Panadería del barrio', NULL, TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO insumo (insumo_id, nombre, unidad_medicion, costo_inicial_unitario, stock_inicial,
                    stock_minimo, proveedor_id, stock_actual, costo_unitario_actual) VALUES
    ('INS-01', 'Carne de res', 'G', 0.0480, 2500, 1500, 'PROV-01', 2500, 0.0480),
    ('INS-02', 'Naranja', 'G', 0.0060, 3500, 2000, 'PROV-02', 3500, 0.0060),
    ('INS-03', 'Soda personal', 'UNID', 4.5000, 48, 20, 'PROV-03', 48, 4.5000),
    ('INS-04', 'Envases desechables', 'UNID', 1.0000, 100, 30, 'PROV-04', 100, 1.0000),
    ('INS-05', 'Arroz', 'G', 0.0080, 10000, 3000, 'PROV-05', 10000, 0.0080),
    ('INS-06', 'Papa', 'G', 0.0050, 15000, 4000, 'PROV-02', 15000, 0.0050),
    ('INS-07', 'Huevo', 'UNID', 0.8000, 90, 30, 'PROV-05', 90, 0.8000),
    ('INS-08', 'Pan molido', 'G', 0.0150, 4000, 1000, 'PROV-05', 4000, 0.0150),
    ('INS-09', 'Tomate', 'G', 0.0080, 5000, 1000, 'PROV-02', 5000, 0.0080),
    ('INS-10', 'Cebolla', 'G', 0.0060, 4000, 1000, 'PROV-02', 4000, 0.0060),
    ('INS-11', 'Aceite', 'ML', 0.0150, 5000, 1500, 'PROV-05', 5000, 0.0150),
    ('INS-12', 'Pan', 'UNID', 1.3000, 60, 15, 'PROV-06', 60, 1.3000),
    ('INS-13', 'Azúcar', 'G', 0.0050, 5000, 1000, 'PROV-05', 5000, 0.0050)
ON CONFLICT DO NOTHING;

-- costo_base = costo de receta con los precios de compra vigentes.
-- margen_bruto = (precio_venta - costo_base) / precio_venta * 100.
-- El backend los recalcula cuando cambia un precio de compra o de venta.
INSERT INTO productos (producto_id, nombre, categoria, area, precio_venta, costo_base, margen_bruto) VALUES
    ('PROD-01', 'Silpancho Clásico', 'PLATOS', 'COCINA', 28.00, 11.40, 59.29),
    ('PROD-02', 'Silpancho Especial', 'PLATOS', 'COCINA', 35.00, 15.40, 56.00),
    ('PROD-03', 'Trancapecho', 'PLATOS', 'COCINA', 22.00, 9.55, 56.59),
    ('PROD-04', 'Jugo de Naranja', 'BEBIDAS', 'BARRA', 10.00, 3.60, 64.00),
    ('PROD-05', 'Soda Personal', 'BEBIDAS', 'BARRA', 8.00, 4.50, 43.75)
ON CONFLICT DO NOTHING;

INSERT INTO recetas (producto_id, insumo_id, cantidad) VALUES
    ('PROD-01', 'INS-01', 140), ('PROD-01', 'INS-05', 100), ('PROD-01', 'INS-06', 200),
    ('PROD-01', 'INS-07', 1), ('PROD-01', 'INS-08', 40), ('PROD-01', 'INS-09', 40),
    ('PROD-01', 'INS-10', 30), ('PROD-01', 'INS-11', 65.33),
    ('PROD-02', 'INS-01', 200), ('PROD-02', 'INS-05', 150), ('PROD-02', 'INS-06', 250),
    ('PROD-02', 'INS-07', 2), ('PROD-02', 'INS-08', 50), ('PROD-02', 'INS-09', 50),
    ('PROD-02', 'INS-10', 50), ('PROD-02', 'INS-11', 20),
    ('PROD-03', 'INS-01', 110), ('PROD-03', 'INS-05', 60), ('PROD-03', 'INS-06', 100),
    ('PROD-03', 'INS-07', 1), ('PROD-03', 'INS-08', 20), ('PROD-03', 'INS-09', 25),
    ('PROD-03', 'INS-10', 20), ('PROD-03', 'INS-11', 38), ('PROD-03', 'INS-12', 1),
    ('PROD-04', 'INS-02', 500), ('PROD-04', 'INS-13', 120),
    ('PROD-05', 'INS-03', 1)
ON CONFLICT DO NOTHING;
