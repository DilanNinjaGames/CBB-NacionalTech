/**
 * Análisis e IA — sección en rediseño.
 *
 * Alcance actual (intencionalmente acotado):
 *  - Mantiene el acceso desde la navegación.
 *  - Muestra únicamente indicadores calculados con reglas fijas (`indicators.ts`).
 *  - NO presenta resultados de IA ni recomendaciones automáticas.
 *
 * El rediseño futuro puede reemplazar este archivo completo sin afectar al
 * resto de la aplicación: la ruta solo importa `AnalysisPage`.
 */
import {
  ArrowRight,
  ChartNoAxesCombined,
  CircleCheck,
  Info,
  Package,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { marginTone } from "@/domain/calculations";
import { money, percent, quantity } from "@/domain/format";
import { useNavigation } from "@/router/NavigationContext";
import { useApp } from "@/store/AppStore";
import { marginShifts, stockGaps } from "./indicators";

export function AnalysisPage() {
  const { state } = useApp();
  const { navigate } = useNavigation();
  const gaps = stockGaps(state.ingredients);
  const shifts = marginShifts(state.products, state.ingredients);

  return (
    <>
      <SectionHeading
        title="Inteligencia con los pies en la tierra."
        subtitle="Recomendaciones explicables. Decisiones siempre tuyas."
        actions={
          <Badge tone="cream">
            <Sparkles size={13} />
            Módulo en rediseño
          </Badge>
        }
      />
      <div className="ai-hero">
        <div className="ai-star">
          <Sparkles size={28} />
        </div>
        <div>
          <h2>Estamos rediseñando esta sección.</h2>
          <p>
            Por ahora solo mostramos indicadores calculados con reglas simples a partir de tu
            inventario y tus recetas. No hay un modelo de IA conectado ni recomendaciones
            automáticas.
          </p>
        </div>
        <Badge tone="green">Sin acciones automáticas</Badge>
      </div>

      <div className="two-columns">
        <section className="card padded">
          <div className="eyebrow">
            <Package size={16} />
            INSUMOS BAJO EL MÍNIMO
          </div>
          <h2>Cuánto falta para volver al mínimo.</h2>
          <p className="muted">
            Regla: mínimo − stock disponible, valorizado al precio de compra actual.
          </p>
          {gaps.length ? (
            gaps.map(({ ingredient: i, toMinimum, cost }) => (
              <div className="purchase-recommendation" key={i.id}>
                <b>{i.name}</b>
                <div>
                  <span>
                    Stock disponible: {quantity(i.stock)} {i.unit}
                    <br />
                    Mínimo: {quantity(i.min)} {i.unit}
                  </span>
                  <strong>
                    {quantity(toMinimum)} {i.unit}
                  </strong>
                </div>
                <p>Costo estimado para reponer hasta el mínimo: Bs {money(cost)}</p>
              </div>
            ))
          ) : (
            <div className="all-good">
              <CircleCheck size={24} />
              Todos los insumos están sobre su mínimo
            </div>
          )}
        </section>

        <section className="card padded">
          <div className="eyebrow">
            <ChartNoAxesCombined size={16} />
            MÁRGENES POR PRODUCTO
          </div>
          <h2>Cómo cambian los márgenes con los costos.</h2>
          <p className="muted">
            Margen bruto = (precio de venta − costo de receta) / precio de venta.
          </p>
          <div className="impact-list">
            {shifts.map(({ product, baseMargin, currentMargin }) => (
              <div key={product.id}>
                <b>{product.name}</b>
                <span>
                  {percent(baseMargin)}
                  <ArrowRight size={14} />
                  <Badge tone={marginTone(currentMargin)}>{percent(currentMargin)}</Badge>
                </span>
              </div>
            ))}
          </div>
          <button className="text-btn" onClick={() => navigate("menu")}>
            Revisar costos y precios
            <ArrowRight size={15} />
          </button>
        </section>
      </div>

      <div className="inline-notice large">
        <Info size={20} />
        <span>
          Próximamente: análisis explicables con su fuente de datos y supuestos visibles. Ninguna
          sugerencia modificará inventario, compras ni precios sin tu confirmación.
        </span>
      </div>
    </>
  );
}
