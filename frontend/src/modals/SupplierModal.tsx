import { useState, type FormEvent } from "react";
import { Modal } from "@/components/ui/Modal";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

/** Alta y edición de proveedores. Un proveedor que ya no se usa se desactiva (no se elimina). */
export function SupplierModal({ supplierId }: { supplierId: string | null }) {
  const { state, actions } = useApp();
  const { closeModal, notify } = useUi();
  const current = supplierId ? state.suppliers.find((s) => s.id === supplierId) : undefined;
  const [name, setName] = useState(current?.name ?? "");
  const [phone, setPhone] = useState(current?.phone ?? "");
  const [active, setActive] = useState(current?.active ?? true);
  const [saving, setSaving] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    const ok = await actions.saveSupplier(current?.id ?? null, {
      name: name.trim(),
      phone: phone.trim() || null,
      active,
    });
    setSaving(false);
    if (ok) {
      closeModal();
      notify(current ? "Proveedor actualizado." : "Proveedor registrado.");
    }
  }

  return (
    <Modal title={current ? `Editar · ${current.name}` : "Nuevo proveedor"} onClose={closeModal}>
      <form className="modal-body form-stack" onSubmit={submit}>
        <label>
          Nombre
          <input
            className="input"
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            required
            autoFocus
          />
        </label>
        <label>
          Teléfono (opcional)
          <input
            className="input"
            value={phone}
            maxLength={30}
            pattern="[0-9+()\-\s]*"
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="checkbox-row">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          Proveedor activo
        </label>
        <button className="btn primary full" disabled={saving || !name.trim()}>
          {saving ? "Guardando…" : current ? "Guardar cambios" : "Registrar proveedor"}
        </button>
      </form>
    </Modal>
  );
}
