import { ChevronRight, History, Info } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { ProductImage } from "@/components/ui/ProductImage";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { marginTone } from "@/domain/calculations";
import { dateTimeOf, money, percent, round2 } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

export function MenuPage() {
  const { state } = useApp();
  const { openModal } = useUi();
  const { products, salePriceHistory } = state;
  const productName = (id: string) => products.find((p) => p.id === id)?.name ?? id;

  return (
    <>
      <SectionHeading
        title="La receta de tu rentabilidad."
        subtitle="Costos de compra y precios de venta: conectados, nunca confundidos."
        actions={<Badge tone="cream">{products.length} productos de la casa</Badge>}
      />
      <div className="inline-notice large">
        <Info size={20} />
        <span>
          El costo se calcula con los ingredientes y los precios de compra actuales. Un cambio de
          costo <b>no modifica el precio de venta</b>: solo el administrador puede cambiarlo.
        </span>
      </div>
      <section className="card">
        <div className="table-scroll">
          <table className="data-table menu-table">
            <thead>
              <tr>
                <th>PRODUCTO</th>
                <th>INGREDIENTES</th>
                <th>COSTO BASE</th>
                <th>COSTO ACTUAL</th>
                <th>PRECIO DE VENTA</th>
                <th>MARGEN BRUTO</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {products.map((p) => {
                const cost = p.currentCost;
                const diff = round2(cost - p.baseCost);
                const margin = p.margin;
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="product-cell">
                        <ProductImage product={p} />
                        <div>
                          <b>{p.name}</b>
                          <small className="cell-small">
                            {p.area === "cocina" ? "Cocina" : "Barra"}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>{Object.keys(p.recipe).length}</td>
                    <td>Bs {money(p.baseCost)}</td>
                    <td>
                      <b>Bs {money(cost)}</b>
                      {diff !== 0 && (
                        <small
                          className={`cell-small ${diff > 0 ? "danger-text" : "success-text"}`}
                        >
                          {diff > 0 ? "+" : "−"} Bs {money(Math.abs(diff))}
                        </small>
                      )}
                    </td>
                    <td className="strong">Bs {money(p.price)}</td>
                    <td>
                      <Badge tone={marginTone(margin)}>{percent(margin)}</Badge>
                    </td>
                    <td>
                      <button
                        className="btn secondary small"
                        onClick={() => openModal({ name: "recipe", productId: p.id })}
                      >
                        Ver receta
                        <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card movement-history">
        <div className="card-heading">
          <div>
            <h2>Historial de precios de venta</h2>
            <p>Decisiones del administrador, independientes de los proveedores.</p>
          </div>
          <History size={18} />
        </div>
        {salePriceHistory.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>ANTERIOR</th>
                  <th>NUEVO</th>
                  <th>VARIACIÓN</th>
                  <th>RESPONSABLE / HORA</th>
                </tr>
              </thead>
              <tbody>
                {salePriceHistory.map((h, idx) => (
                  <tr key={`${h.productId}-${h.createdAt}-${idx}`}>
                    <td>{productName(h.productId)}</td>
                    <td>Bs {money(h.before)}</td>
                    <td>Bs {money(h.after)}</td>
                    <td>{percent((h.after / h.before - 1) * 100)}</td>
                    <td>
                      {h.user ?? "—"} · {dateTimeOf(h.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="muted padded">
            Los precios de venta originales se mantienen. Aún no hay cambios manuales.
          </p>
        )}
      </section>
    </>
  );
}
