import { useState } from "react";
import { CheckCheck, Package, Plus, Search, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { PACKAGING_ID } from "@/data/mockData";
import { consumedBy, stockLevel } from "@/domain/calculations";
import { formatPurchasePrice, quantity, timeOf } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useMetrics } from "@/store/selectors";
import { useUi } from "@/store/UiStore";
import { movementTypeLabel } from "@/domain/labels";

const levelBadge = {
  bajo: { tone: "red", text: "Stock bajo" },
  cerca: { tone: "amber", text: "Cerca del mínimo" },
  ok: { tone: "green", text: "Disponible" },
} as const;

export function InventoryPage() {
  const { state } = useApp();
  const { openModal } = useUi();
  const { alerts } = useMetrics();
  const [search, setSearch] = useState("");
  const { ingredients, suppliers, movements, orders, products, role } = state;
  const admin = role === "Administrador";
  const q = search.trim().toLowerCase();
  const visible = ingredients.filter((i) => `${i.name} ${i.id}`.toLowerCase().includes(q));
  const supplierName = (id: string) => suppliers.find((s) => s.id === id)?.name ?? "—";
  const ingredientName = (id: string) => ingredients.find((i) => i.id === id)?.name ?? id;
  const unitOf = (id: string) => ingredients.find((i) => i.id === id)?.unit ?? "";

  return (
    <>
      <SectionHeading
        title="Todo en su punto."
        subtitle="Existencias conectadas a cada receta, pedido y decisión."
        actions={
          admin && (
            <button className="btn primary" onClick={() => openModal({ name: "movement" })}>
              <Plus size={17} />
              Registrar movimiento
            </button>
          )
        }
      />
      <div className="inventory-stats">
        <div>
          <Package size={23} />
          <span>
            <b>{ingredients.length}</b> insumos en inventario
          </span>
        </div>
        <div>
          <TriangleAlert size={23} />
          <span>
            <b>{alerts.length}</b> por debajo del mínimo
          </span>
        </div>
        <div>
          <CheckCheck size={23} />
          <span>
            <b>{consumedBy(orders, PACKAGING_ID, products)}</b> envases consumidos
          </span>
        </div>
      </div>
      <div className="card">
        <div className="table-toolbar">
          <div className="search">
            <Search size={17} />
            <input
              aria-label="Buscar insumo"
              placeholder="Buscar insumo o código..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <Badge tone="cream">Descuento automático por receta</Badge>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>INSUMO</th>
                <th>DISPONIBLE</th>
                <th>STOCK MÍNIMO</th>
                <th>UNIDAD</th>
                <th>COSTO DE COMPRA</th>
                <th>PROVEEDOR</th>
                <th>ESTADO</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((i) => {
                const level = stockLevel(i);
                return (
                  <tr key={i.id} className={level === "bajo" ? "low-stock-row" : ""}>
                    <td>
                      <b>{i.name}</b>
                      <small className="cell-small">{i.id}</small>
                    </td>
                    <td>
                      <b className={level === "bajo" ? "danger-text" : ""}>
                        {quantity(i.stock)} {i.unit}
                      </b>
                    </td>
                    <td>
                      {quantity(i.min)} {i.unit}
                    </td>
                    <td>{i.unit}</td>
                    <td>{formatPurchasePrice(i.cost, i.unit)}</td>
                    <td>{supplierName(i.supplierId)}</td>
                    <td>
                      <Badge tone={levelBadge[level].tone}>{levelBadge[level].text}</Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!visible.length && <EmptyState text="Ningún insumo coincide con la búsqueda." />}
      </div>
      <div className="card movement-history">
        <div className="card-heading">
          <div>
            <h2>Movimientos manuales y mermas</h2>
            <p>Las salidas por pedido se consultan en Reportes.</p>
          </div>
        </div>
        {!movements.length ? (
          <p className="muted padded">Sin movimientos manuales en esta sesión.</p>
        ) : (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>INSUMO</th>
                  <th>TIPO</th>
                  <th>CANTIDAD</th>
                  <th>MOTIVO</th>
                  <th>RESPONSABLE / HORA</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((m) => (
                  <tr key={m.id}>
                    <td>{ingredientName(m.ingredientId)}</td>
                    <td>{movementTypeLabel[m.type]}</td>
                    <td className={m.quantity < 0 ? "danger-text" : "success-text"}>
                      {m.quantity > 0 ? "+" : ""}
                      {quantity(m.quantity)} {unitOf(m.ingredientId)}
                    </td>
                    <td>{m.reason}</td>
                    <td>
                      {m.user} · {timeOf(m.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
