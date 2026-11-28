import { useState } from "react";
import { ArrowRight, Check, CircleCheck, Play } from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { demoScript } from "@/data/mockData";
import { quantity } from "@/domain/format";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";

const steps = [
  {
    title: "Un proveedor actualiza su precio",
    detail: "Carne: Bs 48 → 56/kg. Recetas y márgenes se recalculan, no los precios de venta.",
  },
  { title: "#101 · Mesa 3", detail: "6 Silpanchos Clásicos + 4 Jugos de Naranja." },
  {
    title: "#102 · Para llevar",
    detail: "4 Silpanchos Clásicos + 4 Trancapechos + 2 Sodas. Se descuentan 8 envases.",
  },
  {
    title: "#103 · Mesa 1",
    detail: "2 Trancapechos + 2 Jugos + 2 Sodas. Cocina y Barra reciben comandas independientes.",
  },
];
const LAST = steps.length;

export function DemoModal() {
  const { state, actions } = useApp();
  const { closeModal, demoStep, setDemoStep, notify } = useUi();
  const [busy, setBusy] = useState(false);

  async function next() {
    setBusy(true);
    try {
      if (demoStep === -1 || demoStep === LAST) {
        await actions.resetDemo();
        setDemoStep(0);
        notify("Sesión reiniciada con los datos iniciales.");
      } else if (demoStep === 0) {
        const { ingredientId, newCost } = demoScript.purchaseChange;
        if (await actions.updatePurchaseCost(ingredientId, newCost)) {
          setDemoStep(1);
          notify(
            "Carne actualizada a Bs 56/kg. Costos recalculados; precios de venta sin cambios.",
          );
        }
      } else {
        const order = await actions.createOrder(demoScript.orders[demoStep - 1]);
        if (order) {
          setDemoStep(demoStep + 1);
          notify(`Pedido #${order.id} registrado y enviado a Cocina / Barra.`);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Del pedido a la decisión · Demo guiada" onClose={closeModal} wide>
      <div className="modal-body">
        <div className="demo-intro">
          <div className="eyebrow">
            <Play size={15} />
            UN RECORRIDO DE 3 MINUTOS
          </div>
          <h2>Todo lo que pasa detrás de un buen plato.</h2>
          <p>
            Reproduce el guion con cálculos reales y datos simulados. Al iniciar se reinician los
            pedidos, los precios y el inventario de esta sesión.
          </p>
        </div>
        <div className="demo-steps">
          {steps.map((s, idx) => (
            <div
              key={s.title}
              className={demoStep > idx ? "done" : demoStep === idx ? "current" : ""}
            >
              <span>{demoStep > idx ? <Check size={15} /> : idx + 1}</span>
              <div>
                <b>{s.title}</b>
                <p>{s.detail}</p>
              </div>
            </div>
          ))}
        </div>
        {demoStep === LAST && (
          <div className="demo-results">
            <h3>
              <CircleCheck size={18} />
              Flujo completado y verificado
            </h3>
            <div>
              {demoScript.expectedStock.map((r) => {
                const i = state.ingredients.find((x) => x.id === r.ingredientId);
                if (!i) return null;
                const ok = i.stock === r.expected;
                return (
                  <div key={i.id}>
                    <small>{i.name}</small>
                    <b>
                      {quantity(i.stock)} {i.unit}
                    </b>
                    <span className={ok ? "success-text" : "danger-text"}>
                      {ok ? "Saldo correcto" : `Esperado: ${r.expected}`}
                    </span>
                  </div>
                );
              })}
            </div>
            <p>8 envases consumidos · Carne y naranja bajo el mínimo · Soda disponible</p>
          </div>
        )}
        <div className="modal-actions">
          <button className="btn primary" disabled={busy} onClick={next}>
            {demoStep === -1
              ? "Iniciar demo desde cero"
              : demoStep === 0
                ? "Aplicar cambio de precio"
                : demoStep === LAST
                  ? "Reiniciar demo"
                  : `Registrar pedido #${100 + demoStep}`}
            <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </Modal>
  );
}
