import { useState } from "react";
import { ArrowRight, ChevronRight, Info, Pencil, Truck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { formatPurchasePrice, percent, timeOf } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

export function SuppliersPage() {
  const { state } = useApp();
  const { openModal } = useUi();
  const { suppliers, ingredients, products, purchaseHistory, role } = state;
  const admin = role === "Administrador";
  const [selectedId, setSelectedId] = useState(suppliers[0]?.id ?? "");
  const selected = suppliers.find((s) => s.id === selectedId) ?? suppliers[0];
  if (!selected) return null;

  const supplied = ingredients.filter((i) => i.supplierId === selected.id);
  const history = purchaseHistory.filter((h) => supplied.some((i) => i.id === h.ingredientId));
  const recipesUsing = (ingredientId: string) => products.filter((p) => p.recipe[ingredientId]);

  return (
    <>
      <SectionHeading
        title="Buenos ingredientes, buenas cuentas."
        subtitle="Actualiza precios de compra y conoce el impacto antes de decidir."
      />
      <div className="supplier-feature card">
        <div className="supplier-avatar">
          <Truck size={28} />
        </div>
        <div>
          <Badge tone="cream">
            {selected.id} · {selected.category}
          </Badge>
          <h2>{selected.name}</h2>
          <p>
            {supplied.map((i) => i.name).join(" · ") || "Sin insumos asignados"} · Datos de
            proveedor de ejemplo
          </p>
        </div>
        <div className="supplier-prices">
          <small>INSUMOS QUE PROVEE</small>
          <div>
            <strong>{supplied.length}</strong>
          </div>
        </div>
      </div>

      <div className="two-columns">
        <section className="card padded">
          <h2>Precios de compra</h2>
          <p className="muted">
            Costo al que compras cada insumo. Cambiarlo recalcula el costo de las recetas, nunca el
            precio de venta.
          </p>
          <div className="impact-list">
            {supplied.map((i) => {
              const recipes = recipesUsing(i.id);
              return (
                <div key={i.id}>
                  <b>
                    {i.name}
                    <small className="cell-small">
                      {recipes.length
                        ? `Usado en ${recipes.map((p) => p.name).join(", ")}`
                        : "Insumo sin receta asociada"}
                    </small>
                  </b>
                  <span>
                    <strong>{formatPurchasePrice(i.cost, i.unit)}</strong>
                    {admin && (
                      <button
                        className="btn secondary small"
                        aria-label={`Actualizar precio de compra de ${i.name}`}
                        onClick={() => openModal({ name: "purchaseCost", ingredientId: i.id })}
                      >
                        <Pencil size={13} />
                        Actualizar
                      </button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="fine-print left">
            Los pedidos anteriores conservan el costo que tenían al momento de registro.
          </p>
        </section>
        <section className="card padded">
          <h2>Historial de compra · {selected.name}</h2>
          <div className="timeline">
            {history.map((h, idx) => {
              const i = ingredients.find((x) => x.id === h.ingredientId)!;
              return (
                <div key={`${h.ingredientId}-${h.createdAt}-${idx}`}>
                  <span />
                  <div>
                    <b>
                      {i.name} · {timeOf(h.createdAt)}
                    </b>
                    <p>
                      {formatPurchasePrice(h.before, i.unit)} <ArrowRight size={12} />{" "}
                      {formatPurchasePrice(h.after, i.unit)}
                    </p>
                    <Badge tone={h.after > h.before ? "amber" : "green"}>
                      {h.after > h.before ? "+" : ""}
                      {percent((h.after / h.before - 1) * 100)} en costo de compra
                    </Badge>
                  </div>
                </div>
              );
            })}
            <div>
              <span />
              <div>
                <b>Precios base · Datos iniciales</b>
                <p>Valores del paquete de datos de la demo.</p>
              </div>
            </div>
          </div>
          <div className="inline-notice">
            <Info size={19} />
            <span>
              El motor de recetas recalcula costos y márgenes de forma determinista, sin IA.
            </span>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-heading">
          <div>
            <h2>Todos los proveedores</h2>
            <p>Selecciona un proveedor para ver sus insumos y precios.</p>
          </div>
        </div>
        <div className="table-scroll">
          <table className="data-table">
            <thead>
              <tr>
                <th>PROVEEDOR</th>
                <th>RUBRO</th>
                <th>INSUMOS</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {suppliers.map((s) => (
                <tr key={s.id} className={s.id === selected.id ? "selected-row" : ""}>
                  <td>
                    <b>{s.name}</b>
                    <small className="cell-small">{s.id}</small>
                  </td>
                  <td>{s.category}</td>
                  <td>
                    {ingredients
                      .filter((i) => i.supplierId === s.id)
                      .map((i) => i.name)
                      .join(", ")}
                  </td>
                  <td>
                    <button
                      className="btn secondary small"
                      aria-pressed={s.id === selected.id}
                      onClick={() => {
                        setSelectedId(s.id);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      Ver detalle
                      <ChevronRight size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
