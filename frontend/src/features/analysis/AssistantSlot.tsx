/**
 * Espacio de integración del asistente conversacional (chatbot).
 *
 * El chatbot lo desarrolla otro integrante del equipo (Dilan). Este componente
 * NO es un chatbot: solo reserva el lugar en el módulo IA y define qué contexto
 * recibirá. Para integrarlo, reemplazar el contenido de <AssistantSlot> por el
 * componente del chatbot manteniendo la interfaz `AssistantContext`.
 */
import { Bot, Plug } from "lucide-react";
import type { Risk } from "@/types/domain";

/** Contexto que el módulo IA entrega al asistente. */
export interface AssistantContext {
  /** Indicadores vigentes, con sus datos, reglas y fuentes. */
  risks: Risk[];
  /** Indicador seleccionado en la tabla, si lo hay. */
  focus: Risk | null;
  /** ISO 8601 del cálculo de los indicadores. */
  generatedAt: string | null;
}

export function AssistantSlot({ context }: { context: AssistantContext }) {
  return (
    <section className="card padded assistant-slot" aria-label="Asistente conversacional">
      <div className="eyebrow">
        <Bot size={16} />
        ASISTENTE CONVERSACIONAL
      </div>
      <h2>Pregunta sobre tus riesgos.</h2>
      <div className="assistant-placeholder">
        <Plug size={22} />
        <div>
          <b>Integración pendiente</b>
          <p>
            Aquí se integrará el chatbot del equipo. Aún no hay un asistente conectado, por lo que
            esta sección no genera respuestas.
          </p>
        </div>
      </div>
      <dl className="assistant-context">
        <div>
          <dt>Indicadores disponibles para el asistente</dt>
          <dd>{context.risks.length}</dd>
        </div>
        <div>
          <dt>Indicador seleccionado</dt>
          <dd>
            {context.focus ? `${context.focus.title} · ${context.focus.target.name}` : "Ninguno"}
          </dd>
        </div>
      </dl>
      <p className="fine-print left">
        El asistente podrá explicar los indicadores, pero no modificará inventario, compras ni
        precios.
      </p>
    </section>
  );
}
