import { useState } from "react";
import { BookOpen } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { costOf, marginOf } from "@/domain/calculations";
import { money, percent, quantity } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

export function RecipeModal({ productId }: { productId: string }) {
  const { state, actions } = useApp();
  const { closeModal, notify } = useUi();
  const product = state.products.find((p) => p.id === productId);
  const [newPrice, setNewPrice] = useState(String(product?.price ?? ""));
  const [saving, setSaving] = useState(false);
  if (!product) return null;

  const cost = costOf(product, state.ingredients);
  const price = Number(newPrice);
  const valid = Number.isFinite(price) && price > 0;
  const admin = state.role === "Administrador";

  return (
    <Modal title={product.name} onClose={closeModal} wide>
      <div className="modal-body">
        <div className="eyebrow">
          <BookOpen size={16} />
          RECETA ESTÁNDAR · CANTIDADES DE EJEMPLO
        </div>
        <div className="recipe-scroll">
          <table>
            <thead>
              <tr>
                <th>INGREDIENTE</th>
                <th>CANTIDAD</th>
                <th>COSTO ACTUAL</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(product.recipe).map(([id, qty]) => {
                const i = state.ingredients.find((x) => x.id === id);
                if (!i) return null;
                return (
                  <tr key={id}>
                    <td>{i.name}</td>
                    <td>
                      {quantity(qty)} {i.unit}
                    </td>
                    <td>Bs {money(qty * i.cost)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="recipe-summary">
          <span>
            Costo actual <b>Bs {money(cost)}</b>
          </span>
          <span>
            Venta actual <b>Bs {money(product.price)}</b>
          </span>
          <span>
            Margen <b>{percent(marginOf(product.price, cost))}</b>
          </span>
        </div>
        {admin && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!valid || price === product.price) return;
              setSaving(true);
              const ok = await actions.updateSalePrice(product.id, price);
              setSaving(false);
              if (ok) notify("Precio de venta actualizado. Cambio registrado en el historial.");
            }}
          >
            <label className="field-label" htmlFor="new-price">
              Nuevo precio de venta (Bs)
            </label>
            <div className="price-form">
              <input
                id="new-price"
                className="input"
                type="number"
                min="0.01"
                step="0.01"
                value={newPrice}
                onChange={(e) => setNewPrice(e.target.value)}
                required
              />
              <button
                className="btn primary"
                disabled={!valid || price === product.price || saving}
              >
                Guardar precio
              </button>
            </div>
            <div className="price-projection">
              Margen proyectado: <b>{valid ? percent(marginOf(price, cost)) : "—"}</b> · Variación:{" "}
              {valid ? percent((price / product.price - 1) * 100) : "—"}
            </div>
          </form>
        )}
        <p className="fine-print left">
          Los envases se incluyen en el costo del pedido para llevar, no en el costo de la receta.
          Cantidades sin redondear en el motor de cálculo.
        </p>
      </div>
    </Modal>
  );
}
