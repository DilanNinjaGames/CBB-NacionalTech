import { useState } from "react";
import { ArrowRight, Info } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { costOf, marginOf } from "@/domain/calculations";
import {
  formatPurchasePrice,
  fromPurchasePrice,
  money,
  percent,
  purchaseUnit,
  toPurchasePrice,
} from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

/**
 * Actualiza el costo de COMPRA de un insumo con vista previa del impacto.
 * Nunca modifica precios de venta.
 */
export function PurchaseCostModal({ ingredientId }: { ingredientId: string }) {
  const { state, actions } = useApp();
  const { closeModal, notify } = useUi();
  const ingredient = state.ingredients.find((i) => i.id === ingredientId);
  const [value, setValue] = useState(
    ingredient ? String(toPurchasePrice(ingredient.cost, ingredient.unit)) : "",
  );
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  if (!ingredient) return null;

  const unitLabel = purchaseUnit(ingredient.unit);
  const typed = Number(value);
  const valid = Number.isFinite(typed) && typed > 0;
  const newCost = valid ? fromPurchasePrice(typed, ingredient.unit) : ingredient.cost;
  const changed = valid && Math.abs(newCost - ingredient.cost) > 1e-9;
  const preview = state.ingredients.map((i) =>
    i.id === ingredient.id ? { ...i, cost: newCost } : i,
  );
  const affected = state.products.filter((p) => p.recipe[ingredient.id]);

  return (
    <Modal title={`Precio de compra · ${ingredient.name}`} onClose={closeModal}>
      <form
        className="modal-body form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!changed) return;
          setSaving(true);
          const ok = await actions.updatePurchaseCost(
            ingredient.id,
            newCost,
            note.trim() || undefined,
          );
          setSaving(false);
          if (ok) {
            closeModal();
            notify(
              `${ingredient.name}: ${formatPurchasePrice(newCost, ingredient.unit)}. Costos recalculados; precios de venta sin cambios.`,
            );
          }
        }}
      >
        <label>
          Nuevo precio de compra (Bs/{unitLabel})
          <input
            className="input"
            type="number"
            min="0.01"
            step="0.01"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            required
            autoFocus
          />
          <small className="muted">
            Actual: {formatPurchasePrice(ingredient.cost, ingredient.unit)}
          </small>
        </label>
        <label>
          Observación (opcional)
          <input
            className="input"
            maxLength={255}
            placeholder="Ej. nueva cotización del proveedor"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
        {affected.length > 0 ? (
          <div className="impact-list">
            {affected.map((p) => {
              const before = costOf(p, state.ingredients);
              const after = costOf(p, preview);
              return (
                <div key={p.id}>
                  <b>
                    {p.name}
                    <small className="cell-small">
                      Venta Bs {money(p.price)} · margen {percent(marginOf(p.price, before))} →{" "}
                      {percent(marginOf(p.price, after))}
                    </small>
                  </b>
                  <span>
                    Bs {money(before)}
                    <ArrowRight size={14} />
                    <strong>Bs {money(after)}</strong>
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="muted">Este insumo no forma parte de ninguna receta.</p>
        )}
        <div className="inline-notice">
          <Info size={18} />
          <span>
            No modifica ningún precio de venta. Los pedidos anteriores conservan su costo.
          </span>
        </div>
        <button className="btn primary full" disabled={!changed || saving}>
          Aplicar nuevo precio de compra
        </button>
      </form>
    </Modal>
  );
}
