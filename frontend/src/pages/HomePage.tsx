import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  CircleCheck,
  Clock3,
  History,
  Leaf,
  Package,
  Play,
  Plus,
  ReceiptText,
  Sparkles,
  TrendingUp,
  TriangleAlert,
  Wallet,
  Wheat,
} from "lucide-react";
import { SalesChart } from "@/components/charts/SalesChart";
import { MetricCard } from "@/components/ui/MetricCard";
import { asset, ProductImage } from "@/components/ui/ProductImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatPurchasePrice, money, percent, quantity } from "@/domain/format";
import { useNavigation } from "@/router/NavigationContext";
import { canAccess } from "@/router/routes";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";

type ChartView = "Ventas" | "Rentabilidad";

export function HomePage() {
  const { state } = useApp();
  const { navigate } = useNavigation();
  const { openModal } = useUi();
  const m = useMetrics();
  const [view, setView] = useState<ChartView>("Ventas");
  const { orders, ingredients, products, purchaseHistory, role } = state;
  const admin = role === "Administrador";

  const lastCostChange = purchaseHistory[0];
  const changedIngredient =
    lastCostChange && ingredients.find((i) => i.id === lastCostChange.ingredientId);
  const affectedRecipes = changedIngredient
    ? products.filter((p) => p.recipe[changedIngredient.id]).length
    : 0;
  const topQty = Math.max(1, ...m.popular.map((p) => p.qty));

  return (
    <>
      <SectionHeading
        title="El sabor de un negocio bien llevado."
        subtitle="Cada pedido cuenta. Cada decisión también."
        actions={
          <>
            <button className="btn secondary" onClick={() => openModal({ name: "demo" })}>
              <Play size={15} />
              Ver demo guiada
            </button>
            <button
              className="btn primary"
              disabled={!canAccess("punto-de-venta", role)}
              onClick={() => navigate("punto-de-venta")}
            >
              <Plus size={17} />
              Nuevo pedido
            </button>
          </>
        }
      />
      <div className="welcome-banner">
        <img className="welcome-food" src={asset("images/silpancho.png")} alt="" />
        <div className="welcome-art">
          <Wheat size={35} strokeWidth={1.2} />
          <span />
        </div>
        <div>
          <b>Todo conectado, de la cocina a tus decisiones.</b>
          <p>Ventas, inventario y costos trabajando juntos. Tú pones la sazón.</p>
        </div>
      </div>

      <div className="overview-heading">
        <h3>
          Tu negocio hoy <span>RESUMEN DEL DÍA</span>
        </h3>
        <button className="date-filter" onClick={() => openModal({ name: "period" })}>
          <CalendarDays size={15} />
          Hoy · jornada de demo
          <ChevronDown size={13} />
        </button>
      </div>
      <div className="metrics-grid">
        <MetricCard
          title="Ventas del día"
          value={`Bs ${money(m.sales)}`}
          icon={<Wallet size={19} />}
          foot={`${orders.length} pedidos registrados`}
          color="terracotta"
          detail="Ventas confirmadas"
        />
        <MetricCard
          title="Pedidos activos"
          value={String(m.activeOrders).padStart(2, "0")}
          icon={<ReceiptText size={19} />}
          foot={`${m.inPreparation} en preparación`}
          color="mustard"
          detail="Cocina y barra"
        />
        <MetricCard
          title="Ganancia bruta"
          value={`Bs ${money(m.profit)}`}
          icon={<TrendingUp size={19} />}
          foot={`Margen bruto de ${percent(m.marginPct)}`}
          color="olive"
          detail="Ventas − costo de recetas y envases"
        />
        <MetricCard
          title="Alertas de inventario"
          value={String(m.alerts.length).padStart(2, "0")}
          icon={<TriangleAlert size={19} />}
          foot={
            m.alerts.length
              ? `${m.alerts.map((i) => i.name.toLowerCase()).join(", ")} bajo el mínimo`
              : "Todos los insumos disponibles"
          }
          color="rust"
          detail="Requieren tu atención"
        />
      </div>

      <div className="middle-grid">
        <section className="card sales-card">
          <div className="card-heading">
            <div>
              <h2>Así se mueve tu día</h2>
              <p>Ventas de los pedidos de esta jornada</p>
            </div>
            <div className="chart-tabs" role="tablist">
              {(["Ventas", "Rentabilidad"] as const).map((t) => (
                <button
                  key={t}
                  role="tab"
                  aria-selected={view === t}
                  className={view === t ? "selected" : ""}
                  onClick={() => setView(t)}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
          <div className="chart-summary">
            <strong>Bs {money(view === "Rentabilidad" ? m.profit : m.sales)}</strong>
            <span>
              <span className="legend-dot" />
              {view === "Rentabilidad"
                ? "Resultado bruto de la jornada"
                : `${m.units} productos vendidos`}
            </span>
            <span className="chart-key">
              ● {view === "Rentabilidad" ? "Ventas y costos conectados" : "Ventas por pedido"}
            </span>
          </div>
          {view === "Rentabilidad" ? (
            <div className="profit-chart">
              {[
                { n: "Ventas", v: m.sales, c: "#a9442d" },
                { n: "Costo de producción", v: m.costs, c: "#d99a3d" },
                { n: "Ganancia bruta", v: m.profit, c: "#344b38" },
              ].map((x) => (
                <div key={x.n}>
                  <label>
                    {x.n}
                    <b>Bs {money(x.v)}</b>
                  </label>
                  <div>
                    <span
                      style={{ width: `${m.sales ? (x.v / m.sales) * 100 : 0}%`, background: x.c }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <SalesChart orders={orders} />
          )}
          <div className="chart-foot">
            <Clock3 size={13} />
            Datos locales · actualización al registrar cada pedido
            {admin && (
              <button onClick={() => navigate("reportes")}>
                Ver reporte
                <ArrowRight size={13} />
              </button>
            )}
          </div>
        </section>

        {/* Acceso al módulo de IA. Solo muestra alertas calculadas, no resultados de IA. */}
        <section className="intelligence-card">
          <div className="intelligence-heading">
            <span>
              <Sparkles size={17} />
              EL VALLE INTELLIGENCE
            </span>
            <span className="ai-label">BETA</span>
          </div>
          <div className="intelligence-orb">
            <Sparkles size={24} />
          </div>
          <h2>
            Anticípate.
            <br />
            No te quedes sin sabor.
          </h2>
          <p>
            {m.alerts.length ? (
              <>
                <strong>{m.alerts.map((i) => i.name.toLowerCase()).join(", ")}</strong>{" "}
                {m.alerts.length === 1 ? "está" : "están"} por debajo del mínimo. Revisa tu próxima
                compra antes del siguiente turno.
              </>
            ) : (
              "Todos los insumos están sobre su mínimo. Revisa la demanda de la jornada antes de planificar compras."
            )}
          </p>
          <div className="ai-insight">
            <TrendingUp size={17} />
            <span>
              Alertas calculadas con reglas,
              <br />
              <b>no con suposiciones.</b>
            </span>
          </div>
          <button disabled={!admin} onClick={() => navigate("analisis")}>
            Ver análisis
            <ArrowUpRight size={16} />
          </button>
          <small>Módulo de IA en rediseño. Tú decides.</small>
        </section>
      </div>

      <div className="bottom-grid">
        <section className="card popular-card">
          <div className="card-heading">
            <div>
              <h2>Los favoritos de la casa</h2>
              <p>Lo que más disfrutan tus clientes hoy</p>
            </div>
            {admin && (
              <button className="text-btn" onClick={() => navigate("menu")}>
                Ver menú
                <ArrowRight size={14} />
              </button>
            )}
          </div>
          <table>
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>VENDIDOS</th>
                <th>VENTAS</th>
                <th>POPULARIDAD</th>
              </tr>
            </thead>
            <tbody>
              {m.popular.slice(0, 3).map((p, idx) => (
                <tr key={p.product.id}>
                  <td>
                    <div className="product-cell">
                      <span className="rank">{idx + 1}</span>
                      <ProductImage product={p.product} />
                      <b>{p.product.name}</b>
                    </div>
                  </td>
                  <td>
                    {p.qty}
                    <small> unid.</small>
                  </td>
                  <td className="strong">Bs {money(p.revenue)}</td>
                  <td>
                    <div className="mini-bar">
                      <span style={{ width: `${(p.qty / topQty) * 100}%` }} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <section className="card alerts-card">
          <div className="card-heading">
            <div>
              <h2>
                Un ojo en tu inventario <span className="count-badge">{m.alerts.length}</span>
              </h2>
              <p>Pequeñas alertas, grandes decisiones</p>
            </div>
            {admin && (
              <button
                className="icon-btn"
                aria-label="Ver inventario"
                onClick={() => navigate("inventario")}
              >
                <ArrowUpRight size={18} />
              </button>
            )}
          </div>
          {m.alerts.length ? (
            m.alerts.slice(0, 3).map((i) => (
              <div className="alert-line" key={i.id}>
                <span className={`ingredient-icon ${i.id === "INS-02" ? "orange" : ""}`}>
                  {i.id === "INS-02" ? <Leaf size={20} /> : <Package size={20} />}
                </span>
                <div>
                  <b>{i.name}</b>
                  <p>
                    Mínimo: {quantity(i.min)} {i.unit}
                  </p>
                </div>
                <div className="stock-remaining">
                  <b>
                    {quantity(i.stock)} {i.unit}
                  </b>
                  <small>
                    <span />
                    Stock bajo
                  </small>
                </div>
              </div>
            ))
          ) : (
            <div className="all-good">
              <CircleCheck size={24} />
              Todos los insumos sobre el mínimo
            </div>
          )}
          {admin && (
            <button className="inventory-link" onClick={() => navigate("inventario")}>
              Revisar inventario
              <ArrowRight size={14} />
            </button>
          )}
        </section>
      </div>

      <div className="cost-note">
        <span className="note-icon">
          <History size={17} />
        </span>
        <div>
          <b>Los costos cambian. Tu control, no.</b>
          <span>
            {changedIngredient
              ? `${changedIngredient.name}: ${formatPurchasePrice(lastCostChange.before, changedIngredient.unit)} → ${formatPurchasePrice(lastCostChange.after, changedIngredient.unit)}. Costo de ${affectedRecipes} ${affectedRecipes === 1 ? "receta recalculado" : "recetas recalculados"}.`
              : "Sin cambios de precio de compra en esta jornada."}{" "}
            Los precios de venta se mantienen.
          </span>
        </div>
        {admin && (
          <button onClick={() => navigate("proveedores")}>
            {changedIngredient ? "Ver cambio" : "Ver proveedores"}
            <ArrowRight size={14} />
          </button>
        )}
      </div>
    </>
  );
}
