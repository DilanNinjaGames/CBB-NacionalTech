# EL VALLE · Frontend

Interfaz web de gestión para la silpanchería El Valle (Cochabamba). React 19 + TypeScript + Vite 8 + Tailwind CSS v4, generada a partir de Figma Make.

## Ejecutar

```bash
npm install
npm run dev        # http://localhost:8443 (o el puerto de $PORT)
npm run build      # compilación de producción en dist/
npm run preview    # sirve dist/
npx tsc --noEmit   # comprobación de tipos
```

Requiere Node.js 22 o superior.

## Estructura

```
src/
  App.tsx              Shell: providers, layout, rutas y control de acceso por rol
  types/domain.ts      Modelos y payloads (contrato esperado de la API)
  data/mockData.ts     Datos simulados del paquete oficial + guion de la demo
  domain/              Reglas de negocio puras (costos, consumo, estados de comandas, formato)
  services/
    api.ts             Único punto de acceso a datos (catalog, inventory, supplier, order)
    httpClient.ts      Cliente fetch para Spring Boot (se activa con VITE_API_BASE_URL)
    mock/mockDb.ts     Adaptador en memoria usado mientras no exista backend
  store/               Estado global (AppStore: negocio, UiStore: modales/avisos)
  router/              Enrutador por hash (#/cocina, #/inventario, ...)
  components/          UI reutilizable, layout y gráficos
  pages/               Una página por módulo (Cocina y Barra comparten StationPage)
  features/analysis/   Sección «Análisis e IA», aislada para su rediseño
  modals/              Modales (demo, receta, movimiento, precio de compra, ...)
  styles/app.css       Estilos añadidos sobre el CSS de Figma (src/index.css)
```

## Integración con el backend

1. Copiar `.env.example` a `.env` y definir `VITE_API_BASE_URL`.
2. Ajustar en `src/services/api.ts` las rutas a los endpoints reales (las actuales son una propuesta).
3. Los tipos de `src/types/domain.ts` describen los DTO esperados.

Las páginas y el store no necesitan cambios: consumen solo `services/api.ts`.

## Reglas clave

- Comandas: `pendiente → en_preparacion → listo`. «Listo» es final; no hay retroceso.
- Cambiar un costo de compra recalcula costos y márgenes, nunca el precio de venta.
- Los pedidos guardan precio y costo al momento de registro.
- Roles simulados (sin autenticación real).
