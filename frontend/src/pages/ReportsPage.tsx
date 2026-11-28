import { useCallback, useEffect, useState } from "react";
import { Download, Package, RotateCcw, TrendingUp, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { MetricCard } from "@/components/ui/MetricCard";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { destinationLabel, money, quantity, round2, timeOf } from "@/domain/format";
import { ticketStatusLabel } from "@/domain/orderStatus";
import { reportService } from "@/services/api";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { Order, ReportSummary, Station } from "@/types/domain";
import { downloadCsv } from "@/utils/csv";

const KEY_INGREDIENTS = ["INS-01", "INS-02", "INS-03", "INS-04"];

const stationState = (o: Order, s: Station) => {
  const t = o.tickets[s];
  return t ? ticketStatusLabel[t.status] : "—";
};

const detail = (o: Order) => o.lines.map((l) => `${l.quantity}x ${l.productName}`).join(" | ");

export function ReportsPage() {
  const { state } = useApp();
  const { notify } = useUi();
  const { orders } = state;
  const [summary, setSummary] = useState<ReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setSummary(await reportService.summary());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo cargar el reporte.");
    }
  }, []);

  // Se recalcula en el servidor cada vez que cambian los pedidos del día.
  useEffect(() => {
    void load();
  }, [load, orders]);

  function exportReport() {
    downloadCsv("el-valle-ventas.csv", [
      [
        "Pedido",
        "Destino",
        "Cliente",
        "Hora",
        "Detalle",
        "Venta Bs",
        "Costo Bs",
        "Resultado bruto Bs",
        "Cocina",
        "Barra",
        "Registrado por",
      ],
      ...orders.map((o) => [
        o.id,
        destinationLabel(o.mode, o.table),
        o.customerName,
        timeOf(o.createdAt),
        detail(o),
        o.total,
        o.cost,
        round2(o.total - o.cost),
        stationState(o, "cocina"),
        stationState(o, "barra"),
        o.registeredBy ?? "",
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
          <>
            <button className="btn secondary" onClick={() => void load()}>
              <RotateCcw size={16} />
              Actualizar
            </button>
            <button className="btn secondary" disabled={!orders.length} onClick={exportReport}>
              <Download size={17} />
              Exportar CSV
            </button>
          </>
        }
      />
      {error && (
        <div className="inline-notice large" role="alert">
          <span>{error}</span>
        </div>
      )}
      {!summary && !error && <p className="muted padded">Calculando el reporte…</p>}
      {summary && (
        <div className="metrics-grid report-metrics">
          <MetricCard
            title="Ventas del día"
            value={`Bs ${money(summary.sales)}`}
            icon={<Wallet size={19} />}
            foot={`${summary.orders} pedidos · ${summary.units} productos`}
            color="terracotta"
            detail="Importes registrados"
          />
          <MetricCard
            title="Costo de producción"
            value={`Bs ${money(summary.costs)}`}
            icon={<Package size={19} />}
            foot={`Incluye ${summary.packagingUnits} envases de platos para llevar`}
            color="mustard"
            detail="Costo al registrar cada pedido"
          />
          <MetricCard
            title="Resultado bruto"
            value={`Bs ${money(summary.profit)}`}
            icon={<TrendingUp size={19} />}
            foot={`Margen bruto ${String(summary.marginPct).replace(".", ",")}% · sin costos fijos ni impuestos`}
            color="olive"
            detail="Ventas menos producción"
          />
        </div>
      )}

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
                    <small className="cell-small">
                      {timeOf(o.createdAt)}
                      {o.registeredBy ? ` · ${o.registeredBy}` : ""}
                    </small>
                  </td>
                  <td>
                    {destinationLabel(o.mode, o.table)}
                    {o.customerName !== "S/N" && (
                      <small className="cell-small">{o.customerName}</small>
                    )}
                  </td>
                  <td>
                    {o.lines.map((l) => (
                      <small className="cell-small" key={l.productId}>
                        {l.quantity}× {l.productName}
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
        {!orders.length && <EmptyState text="Aún no hay pedidos registrados hoy." />}
      </section>

      {summary && (
        <>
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
                  {summary.products.map((p) => (
                    <tr key={p.productId}>
                      <td>
                        <b>{p.name}</b>
                      </td>
                      <td>{p.units}</td>
                      <td>Bs {money(p.revenue)}</td>
                      <td>Bs {money(p.cost)}</td>
                      <td>
                        <b>Bs {money(p.profit)}</b>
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
                <p>Salidas por venta registradas hoy, calculadas con las recetas.</p>
              </div>
            </div>
            <div className="consumption-grid">
              {summary.consumption
                .filter((i) => KEY_INGREDIENTS.includes(i.ingredientId))
                .map((i) => (
                  <div key={i.ingredientId}>
                    <span>{i.name}</span>
                    <strong>
                      {quantity(i.consumed)} <small>{i.unit}</small>
                    </strong>
                    <p>
                      Disponible: {quantity(i.stock)} {i.unit}
                    </p>
                  </div>
                ))}
            </div>
          </section>
        </>
      )}
    </>
  );
}
