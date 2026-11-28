import { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { manualMovementTypes, movementTypeLabel } from "@/domain/labels";
import { quantity } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import { useCurrentUser } from "@/auth/AuthContext";
import type { ManualMovementType } from "@/types/domain";

export function MovementModal() {
  const { state, actions } = useApp();
  const user = useCurrentUser();
  const { closeModal, notify } = useUi();
  const [ingredientId, setIngredientId] = useState(state.ingredients[0]?.id ?? "");
  const [type, setType] = useState<ManualMovementType>("entrada");
  const [qty, setQty] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const ingredient = state.ingredients.find((i) => i.id === ingredientId);

  return (
    <Modal title="Registrar movimiento" onClose={closeModal}>
      <form
        className="modal-body form-stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setSaving(true);
          const ok = await actions.recordMovement({
            ingredientId,
            type,
            quantity: Number(qty),
            reason,
          });
          setSaving(false);
          if (ok) {
            closeModal();
            notify("Movimiento registrado e inventario actualizado.");
          }
        }}
      >
        <label>
          Insumo
          <select
            className="input"
            value={ingredientId}
            onChange={(e) => setIngredientId(e.target.value)}
          >
            {state.ingredients.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name} ({i.unit})
              </option>
            ))}
          </select>
        </label>
        <label>
          Tipo de movimiento
          <select
            className="input"
            value={type}
            onChange={(e) => setType(e.target.value as ManualMovementType)}
          >
            {manualMovementTypes.map((t) => (
              <option key={t} value={t}>
                {movementTypeLabel[t]}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cantidad en {ingredient?.unit}
          <input
            className="input"
            type="number"
            min="0.01"
            step="0.01"
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            required
          />
          {ingredient && (
            <small className="muted">
              Disponible: {quantity(ingredient.stock)} {ingredient.unit} · Mínimo:{" "}
              {quantity(ingredient.min)} {ingredient.unit}
            </small>
          )}
        </label>
        <label>
          Motivo
          <input
            className="input"
            placeholder="Ej. recepción de compra o producto dañado"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            maxLength={255}
            required
          />
          {type === "merma" && (
            <small className="muted">
              Las mermas también quedan registradas en la tabla de mermas.
            </small>
          )}
        </label>
        <p className="muted">
          Responsable: {user.name} · Fecha: {new Date().toLocaleDateString("es-BO")}
        </p>
        <button className="btn primary full" disabled={saving}>
          Confirmar movimiento
        </button>
      </form>
    </Modal>
  );
}
