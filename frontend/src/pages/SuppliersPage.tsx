import { useState } from "react";
import { ArrowRight, ChevronRight, Info, Pencil, Phone, Plus, Truck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { dateTimeOf, formatPurchasePrice, percent } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

export function SuppliersPage() {
  const { state } = useApp();
  const { openModal } = useUi();
  const { suppliers, ingredients, products, purchaseHistory } = state;
  const [selectedId, setSelectedId] = useState(suppliers[0]?.id ?? "");
  const selected = suppliers.find((s) => s.id === selectedId) ?? suppliers[0];

  const heading = (
    <SectionHeading
      title="Buenos ingredientes, buenas cuentas."
      subtitle="Actualiza precios de compra y conoce el impacto antes de decidir."
      actions={
        <button
          className="btn primary"
          onClick={() => openModal({ name: "supplier", supplierId: null })}
        >
          <Plus size={17} />
          Nuevo proveedor
        </button>
      }
    />
  );
  if (!selected)
    return (
      <>
        {heading}
        <EmptyState text="Aún no hay proveedores registrados." />
      </>
    );

  const supplied = ingredients.filter((i) => i.supplierId === selected.id);
  const history = purchaseHistory.filter((h) => supplied.some((i) => i.id === h.ingredientId));
  const recipesUsing = (ingredientId: string) => products.filter((p) => p.recipe[ingredientId]);

  return (
    <>
      {heading}
      <div className="supplier-feature card">
        <div className="supplier-avatar">
          <Truck size={28} />
        </div>
        <div>
          <Badge tone={selected.active ? "cream" : "red"}>
            {selected.id} · {selected.active ? "Activo" : "Inactivo"}
          </Badge>
          <h2>{selected.name}</h2>
          <p>
            <Phone size={12} /> {selected.phone ?? "Sin teléfono registrado"} ·{" "}
            {supplied.map((i) => i.name).join(" · ") || "Sin insumos asignados"}
          </p>
        </div>
        <div className="supplier-prices">
          <small>INSUMOS QUE PROVEE</small>
          <div>
            <strong>{supplied.length}</strong>
          </div>
          <button
            className="btn secondary small"
            onClick={() => openModal({ name: "supplier", supplierId: selected.id })}
          >
            <Pencil size={13} />
            Editar
          </button>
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
                    <button
                      className="btn secondary small"
                      aria-label={`Actualizar precio de compra de ${i.name}`}
                      onClick={() => openModal({ name: "purchaseCost", ingredientId: i.id })}
                    >
                      <Pencil size={13} />
                      Actualizar
                    </button>
                  </span>
                </div>
              );
            })}
            {!supplied.length && (
              <p className="muted">Este proveedor no tiene insumos asignados.</p>
            )}
          </div>
          <p className="fine-print left">
            Los pedidos anteriores conservan el costo que tenían al momento de registro.
          </p>
        </section>
        <section className="card padded">
          <h2>Historial de compra · {selected.name}</h2>
          <div className="timeline">
            {history.map((h) => {
              const i = ingredients.find((x) => x.id === h.ingredientId)!;
              return (
                <div key={h.id}>
                  <span />
                  <div>
                    <b>
                      {i.name} · {h.createdAt ? dateTimeOf(h.createdAt) : h.date}
                    </b>
                    <p>
                      {h.before !== null && (
                        <>
                          {formatPurchasePrice(h.before, i.unit)} <ArrowRight size={12} />{" "}
                        </>
                      )}
                      {formatPurchasePrice(h.after, i.unit)}
                      {h.note && <> · {h.note}</>}
                    </p>
                    {h.before !== null && (
                      <Badge tone={h.after > h.before ? "amber" : "green"}>
                        {h.after > h.before ? "+" : ""}
                        {percent((h.after / h.before - 1) * 100)} en costo de compra
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
            <div>
              <span />
              <div>
                <b>Precios iniciales</b>
                <p>Costo inicial registrado de cada insumo.</p>
              </div>
            </div>
          </div>
          <div className="inline-notice">
            <Info size={19} />
            <span>El motor de recetas recalcula costos y márgenes de forma determinista.</span>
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
                <th>TELÉFONO</th>
                <th>INSUMOS</th>
                <th>ESTADO</th>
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
                  <td>{s.phone ?? "—"}</td>
                  <td>
                    {ingredients
                      .filter((i) => i.supplierId === s.id)
                      .map((i) => i.name)
                      .join(", ") || "—"}
                  </td>
                  <td>
                    <Badge tone={s.active ? "green" : "red"}>
                      {s.active ? "Activo" : "Inactivo"}
                    </Badge>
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
