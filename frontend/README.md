# EL VALLE · Frontend

Interfaz web de gestión para la silpanchería El Valle (Cochabamba). React 19 + TypeScript + Vite 8 + Tailwind CSS v4, generada a partir de Figma Make. Consume la API REST de `../backend`.

## Ejecutar

1. Iniciar el backend (ver `../backend/README.md`). Por defecto escucha en `http://localhost:8080`.
2. En esta carpeta:

```bash
npm install
npm run dev        # http://localhost:8443 (o el puerto de $PORT)
npm run build      # compilación de producción en dist/
npm run preview    # sirve dist/
npx tsc --noEmit   # comprobación de tipos
```

Si el backend está en otra URL, copia `.env.example` a `.env` y ajusta `VITE_API_BASE_URL`. El origen del frontend debe estar en `CORS_ALLOWED_ORIGINS` del backend (por defecto `http://localhost:8443` y `http://localhost:5173`).

Requiere Node.js 22 o superior.

## Sesión y permisos

- Pantalla de inicio de sesión; no hay registro público. Las cuentas las crea el administrador en **Usuarios**.
- El token se guarda en `sessionStorage` y se valida con `/api/auth/me` al recargar. Si el backend responde 401 (sesión vencida o cuenta desactivada), se cierra la sesión con el motivo.
- Cada cargo ve solo sus módulos:

| Cargo | Módulos |
| --- | --- |
| ADMIN | Todos, incluidos Usuarios e IA |
| CAJERO | Punto de venta |
| COCINA | Cocina |
| BARRA | Barra |

Ocultar módulos es solo la adaptación visual: el backend valida cada operación.

## Estructura

```
src/
  App.tsx              Providers, login, layout, rutas y guarda por cargo
  auth/                Sesión (AuthContext) y pantalla de inicio de sesión
  types/domain.ts      Modelos y payloads (espejo de los DTO del backend)
  services/
    api.ts             Único punto de acceso a datos (un método por endpoint)
    httpClient.ts      fetch con token, errores normalizados y cierre de sesión ante 401
  store/               AppStore (datos por cargo + actualización en vivo), UiStore (modales/avisos)
  domain/              Reglas puras para vistas previas (costos, consumo, estados de comandas)
  config/presentation.ts  Mesas e imágenes/textos de productos (solo presentación)
  router/              Enrutador por hash (#/cocina, #/usuarios, ...)
  components/          UI reutilizable, layout y gráficos
  pages/               Una página por módulo (Cocina y Barra comparten StationPage)
  features/analysis/   Módulo IA: indicadores de riesgo, explicabilidad y AssistantSlot
  modals/              Modales (receta, movimiento, precio de compra, proveedor, ...)
  styles/              app.css y modules.css sobre el CSS de Figma (src/index.css)
```

## Módulo IA

- Toda la identificación de IA está solo en este módulo; el resto de la aplicación no muestra etiquetas de IA.
- Los indicadores vienen de `GET /api/analysis/risks`. Son reglas deterministas con sus datos, su regla y sus fuentes visibles. El frontend no genera ni simula resultados.
- **Chatbot:** lo desarrolla otro integrante. `features/analysis/AssistantSlot.tsx` reserva su lugar y define el contexto que recibirá (`AssistantContext`: indicadores vigentes y el seleccionado). Para integrarlo, reemplaza el contenido de ese componente por el chatbot, sin tocar el resto de la página.

## Reglas clave

- Comandas: `pendiente → en_preparacion → listo`. «Listo» es final; no hay retroceso.
- Cambiar un costo de compra recalcula costos y márgenes, nunca el precio de venta.
- Los pedidos guardan precio y costo al momento de registro.
- Los envases se descuentan solo por los platos de pedidos para llevar.
