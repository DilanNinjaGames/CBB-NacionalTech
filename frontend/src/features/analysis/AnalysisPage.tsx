/**
 * Módulo IA · Indicadores de riesgo explicables.
 *
 * Los indicadores los calcula el backend con reglas deterministas sobre los
 * datos registrados (GET /api/analysis/risks). Cada uno trae los datos que lo
 * justifican, la regla aplicada y las tablas consultadas. Esta página no
 * inventa resultados: si no hay datos suficientes, no muestra indicadores.
 *
 * El chatbot se integra en <AssistantSlot> (ver ese archivo).
 */
import { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  CircleCheck,
  Database,
  Info,
  RotateCcw,
  Scale,
  Sparkles,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { dateTimeOf } from "@/domain/format";
import { analysisService } from "@/services/api";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { ReviewStatus, Risk, RiskCategory, RiskLevel, RiskReport } from "@/types/domain";
import { AssistantSlot } from "./AssistantSlot";
import {
  CATEGORIES,
  categoryHint,
  categoryLabel,
  LEVELS,
  levelLabel,
  levelTone,
  REVIEW_STATES,
  reviewLabel,
} from "./riskLabels";

export function AnalysisPage() {
  const { state } = useApp();
  const { notify } = useUi();
  const [report, setReport] = useState<RiskReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [category, setCategory] = useState<RiskCategory | "todas">("todas");
  const [level, setLevel] = useState<RiskLevel | "todos">("todos");
  const [expanded, setExpanded] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setReport(await analysisService.risks());
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo calcular el análisis.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Se recalcula cuando cambian pedidos o inventario.
  useEffect(() => {
    void load();
  }, [load, state.orders, state.ingredients]);

  const risks = report?.risks ?? [];
  const visible = risks.filter(
    (r) =>
      (category === "todas" || r.category === category) && (level === "todos" || r.level === level),
  );
  const focus = risks.find((r) => r.key === expanded) ?? null;
  const counts = useMemo(
    () =>
      Object.fromEntries(
        CATEGORIES.map((c) => [
          c,
          Object.fromEntries(
            LEVELS.map((l) => [l, risks.filter((r) => r.category === c && r.level === l).length]),
          ),
        ]),
      ) as Record<RiskCategory, Record<RiskLevel, number>>,
    [risks],
  );

  async function review(risk: Risk, status: ReviewStatus) {
    setSaving(risk.key);
    try {
      const saved = await analysisService.review(risk.key, status);
      setReport(
        (r) =>
          r && {
            ...r,
            risks: r.risks.map((x) => (x.key === risk.key ? { ...x, review: saved } : x)),
          },
      );
      notify(`Indicador marcado como «${reviewLabel[status]}».`);
    } catch (e) {
      notify(e instanceof Error ? e.message : "No se pudo guardar la revisión.", "error");
    } finally {
      setSaving(null);
    }
  }

  return (
    <>
      <SectionHeading
        title="Inteligencia con los pies en la tierra."
        subtitle="Riesgos detectados con datos reales, explicados paso a paso. Decisiones siempre tuyas."
        actions={
          <>
            <Badge tone="cream">
              <Sparkles size={13} />
              IA · Análisis de riesgos
            </Badge>
            <button className="btn secondary" disabled={loading} onClick={() => void load()}>
              <RotateCcw size={16} />
              {loading ? "Calculando…" : "Recalcular"}
            </button>
          </>
        }
      />

      <div className="ai-hero">
        <div className="ai-star">
          <Sparkles size={28} />
        </div>
        <div>
          <h2>Cada alerta muestra de dónde sale.</h2>
          <p>
            Los indicadores se calculan con reglas fijas sobre inventario, recetas, pedidos y
            precios de compra registrados en la base de datos. Nada se modifica automáticamente.
          </p>
        </div>
        <Badge tone="green">
          {report
            ? `Últimos ${report.windowDays} días · ${report.salesDays} día(s) con ventas`
            : "Sin calcular"}
        </Badge>
      </div>

      {error && (
        <div className="inline-notice large" role="alert">
          <span>{error}</span>
        </div>
      )}

      {/* A. Indicadores de riesgo */}
      <div className="risk-summary">
        {CATEGORIES.map((c) => {
          const total = LEVELS.reduce((s, l) => s + counts[c][l], 0);
          return (
            <button
              key={c}
              className={`risk-card ${category === c ? "selected" : ""}`}
              aria-pressed={category === c}
              onClick={() => setCategory(category === c ? "todas" : c)}
            >
              <span className="risk-card-title">{categoryLabel[c]}</span>
              <strong>{total}</strong>
              <small>{categoryHint[c]}</small>
              <span className="risk-card-levels">
                {LEVELS.filter((l) => counts[c][l]).map((l) => (
                  <Badge key={l} tone={levelTone[l]}>
                    {counts[c][l]} {levelLabel[l].toLowerCase()}
                  </Badge>
                ))}
                {!total && <Badge tone="green">Sin riesgos</Badge>}
              </span>
            </button>
          );
        })}
      </div>

      <div className="analysis-layout">
        {/* B. Tabla de análisis */}
        <section className="card">
          <div className="card-heading">
            <div>
              <h2>Tabla de análisis</h2>
              <p>Abre una fila para ver la regla, los datos y las fuentes utilizadas.</p>
            </div>
            <div className="risk-filters">
              <select
                className="input"
                aria-label="Filtrar por categoría"
                value={category}
                onChange={(e) => setCategory(e.target.value as RiskCategory | "todas")}
              >
                <option value="todas">Todas las categorías</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {categoryLabel[c]}
                  </option>
                ))}
              </select>
              <select
                className="input"
                aria-label="Filtrar por nivel"
                value={level}
                onChange={(e) => setLevel(e.target.value as RiskLevel | "todos")}
              >
                <option value="todos">Todos los niveles</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    Nivel {levelLabel[l].toLowerCase()}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="table-scroll">
            <table className="data-table risk-table">
              <thead>
                <tr>
                  <th>INDICADOR</th>
                  <th>AFECTADO</th>
                  <th>NIVEL</th>
                  <th>DATOS QUE LO JUSTIFICAN</th>
                  <th>POR QUÉ ES UN RIESGO</th>
                  <th>RECOMENDACIÓN</th>
                  <th>REVISIÓN</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {visible.map((r) => {
                  const open = expanded === r.key;
                  return (
                    <Fragment key={r.key}>
                      <tr className={open ? "selected-row" : ""}>
                        <td>
                          <b>{r.title}</b>
                          <small className="cell-small">{categoryLabel[r.category]}</small>
                        </td>
                        <td>
                          {r.target.name}
                          <small className="cell-small">
                            {r.target.type === "insumo" ? "Insumo" : "Producto"} · {r.target.id}
                          </small>
                        </td>
                        <td>
                          <Badge tone={levelTone[r.level]}>{levelLabel[r.level]}</Badge>
                        </td>
                        <td>
                          <ul className="evidence-list">
                            {r.evidence.slice(0, 3).map((e) => (
                              <li key={e.label}>
                                <span>{e.label}</span> <b>{e.value}</b>
                              </li>
                            ))}
                          </ul>
                        </td>
                        <td className="risk-text">{r.explanation}</td>
                        <td className="risk-text">{r.recommendation}</td>
                        <td>
                          <select
                            className="input review-select"
                            aria-label={`Estado de revisión de ${r.title}`}
                            value={r.review.status}
                            disabled={saving === r.key}
                            onChange={(e) => void review(r, e.target.value as ReviewStatus)}
                          >
                            {REVIEW_STATES.map((s) => (
                              <option key={s} value={s}>
                                {reviewLabel[s]}
                              </option>
                            ))}
                          </select>
                          {r.review.reviewedBy && r.review.reviewedAt && (
                            <small className="cell-small">
                              {r.review.reviewedBy} · {dateTimeOf(r.review.reviewedAt)}
                            </small>
                          )}
                        </td>
                        <td>
                          <button
                            className="icon-btn"
                            aria-expanded={open}
                            aria-label={open ? "Ocultar explicación" : "Ver explicación"}
                            onClick={() => setExpanded(open ? null : r.key)}
                          >
                            {open ? <ChevronUp size={17} /> : <ChevronDown size={17} />}
                          </button>
                        </td>
                      </tr>
                      {open && (
                        <tr className="risk-detail-row">
                          <td colSpan={8}>
                            {/* C. Explicabilidad */}
                            <div className="risk-detail">
                              <div>
                                <h4>
                                  <Info size={14} /> Datos utilizados
                                </h4>
                                <dl>
                                  {r.evidence.map((e) => (
                                    <div key={e.label}>
                                      <dt>{e.label}</dt>
                                      <dd>{e.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              </div>
                              <div>
                                <h4>
                                  <Scale size={14} /> Regla aplicada
                                </h4>
                                <p>{r.rule}</p>
                                <h4>
                                  <Database size={14} /> Fuentes consultadas
                                </h4>
                                <ul>
                                  {r.sources.map((s) => (
                                    <li key={s}>{s}</li>
                                  ))}
                                </ul>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
          {report && !visible.length && (
            <div className="all-good padded">
              <CircleCheck size={24} />
              {risks.length
                ? "No hay indicadores con ese filtro."
                : "No se detectaron riesgos con los datos registrados."}
            </div>
          )}
          {!report && !error && <EmptyState text="Calculando indicadores…" />}
          {report && (
            <p className="fine-print left padded">
              Calculado {dateTimeOf(report.generatedAt)}. El estado de revisión se guarda por día.
            </p>
          )}
        </section>

        {/* D. Chatbot (integración) */}
        <AssistantSlot context={{ risks, focus, generatedAt: report?.generatedAt ?? null }} />
      </div>
    </>
  );
}
