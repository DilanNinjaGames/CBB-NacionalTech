import { Download, Package, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { consumedBy, orderQty } from "@/domain/calculations";
import { destinationLabel, money, quantity, round2, timeOf } from "@/domain/format";
import { ticketStatusLabel } from "@/domain/orderStatus";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";
import type { Order, Station } from "@/types/domain";
import { downloadCsv } from "@/utils/csv";

const KEY_INGREDIENTS = ["INS-01", "INS-02", "INS-03", "INS-04"];

const stationState = (o: Order, s: Station) => {
  const t = o.tickets[s];
  return t ? ticketStatusLabel[t.status] : "—";
};

export function ReportsPage() {
  const { state } = useApp();
  const { notify } = useUi();
  const m = useMetrics();
  const { orders, products, ingredients } = state;

  function exportReport() {
    downloadCsv("el-valle-ventas.csv", [
      [
        "Pedido",
        "Destino",
        "Hora",
        "Detalle",
        "Venta Bs",
        "Costo Bs",
        "Resultado bruto Bs",
        "Cocina",
        "Barra",
      ],
      ...orders.map((o) => [
        o.id,
        destinationLabel(o.mode, o.table),
        timeOf(o.createdAt),
        products
          .filter((p) => orderQty(o, p.id))
          .map((p) => `${orderQty(o, p.id)}x ${p.name}`)
          .join(" | "),
        o.total,
        o.cost,
        round2(o.total - o.cost),
        stationState(o, "cocina"),
        stationState(o, "barra"),
      ]),
    ]);
    notify("Reporte CSV descargado.");
  }

  return (
    <>
      <SectionHeading
        title="Tus números, sin letra pequeña."
        subtitle="Trazabilidad de ventas, costos de registro y consumo por receta."
        actions={
          <button className="btn secondary" disabled={!orders.length} onClick={exportReport}>
            <Download size={17} />
            Exportar CSV
          </button>
        }
      />
      <div className="metrics-grid report-metrics">
        <MetricCard
          title="Ventas de la sesión"
          value={`Bs ${money(m.sales)}`}
          icon={<Wallet size={19} />}
          foot={`${orders.length} pedidos`}
          color="terracotta"
          detail="Importes registrados"
        />
        <MetricCard
          title="Costo de producción"
          value={`Bs ${money(m.costs)}`}
          icon={<Package size={19} />}
          foot="Incluye envases de platos para llevar"
          color="mustard"
          detail="Costo al registrar cada pedido"
        />
        <MetricCard
          title="Resultado bruto"
          value={`Bs ${money(m.profit)}`}
          icon={<TrendingUp size={19} />}
          foot="Sin costos fijos ni impuestos"
          color="olive"
          detail="Ventas menos producción"
        />
      </div>

      <section className="card">
        <div className="card-heading">
          <div>
            <h2>Registro de pedidos</h2>
            <p>Los cambios posteriores de costos o precios no alteran estos importes.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PEDIDO</th>
                <th>DESTINO</th>
                <th>DETALLE</th>
                <th>ESTADO</th>
                <th>VENTAS</th>
                <th>COSTO</th>
                <th>GANANCIA BRUTA</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <b>#{o.id}</b>
                    <small className="cell-small">{timeOf(o.createdAt)}</small>
                  </td>
                  <td>{destinationLabel(o.mode, o.table)}</td>
                  <td>
                    {products
                      .filter((p) => orderQty(o, p.id))
                      .map((p) => (
                        <small className="cell-small" key={p.id}>
                          {orderQty(o, p.id)}× {p.name}
                        </small>
                      ))}
                  </td>
                  <td>
                    {(["cocina", "barra"] as const)
                      .filter((s) => o.tickets[s])
                      .map((s) => (
                        <small className="cell-small" key={s}>
                          {s === "cocina" ? "Cocina" : "Barra"}:{" "}
                          <Badge tone={o.tickets[s]!.status === "listo" ? "green" : "amber"}>
                            {stationState(o, s)}
                          </Badge>
                        </small>
                      ))}
                  </td>
                  <td>Bs {money(o.total)}</td>
                  <td>Bs {money(o.cost)}</td>
                  <td>
                    <b>Bs {money(o.total - o.cost)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!orders.length && <EmptyState text="Registra un pedido para ver su trazabilidad." />}
      </section>

      <section className="card movement-history">
        <div className="card-heading">
          <div>
            <h2>Ventas por producto</h2>
            <p>Unidades, ingresos y costo de producción registrados.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>UNIDADES</th>
                <th>VENTAS</th>
                <th>COSTO</th>
                <th>GANANCIA BRUTA</th>
              </tr>
            </thead>
            <tbody>
              {m.popular.map((p) => (
                <tr key={p.product.id}>
                  <td>
                    <b>{p.product.name}</b>
                  </td>
                  <td>{p.qty}</td>
                  <td>Bs {money(p.revenue)}</td>
                  <td>Bs {money(p.cost)}</td>
                  <td>
                    <b>Bs {money(p.revenue - p.cost)}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card movement-history">
        <div className="card-heading">
          <div>
            <h2>Consumo de inventario por pedidos</h2>
            <p>Cantidades verificables a partir de las recetas.</p>
          </div>
        </div>
        <div className="consumption-grid">
          {ingredients
            .filter((i) => KEY_INGREDIENTS.includes(i.id))
            .map((i) => (
              <div key={i.id}>
                <span>{i.name}</span>
                <strong>
                  {quantity(consumedBy(orders, i.id, products))} <small>{i.unit}</small>
                </strong>
                <p>
                  Disponible: {quantity(i.stock)} {i.unit}
                </p>
              </div>
            ))}
        </div>
      </section>
    </>
  );
}
