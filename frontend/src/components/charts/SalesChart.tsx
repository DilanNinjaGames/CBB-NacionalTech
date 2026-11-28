import { money, timeOf } from "@/domain/format";
import type { Order } from "@/types/domain";

const MAX_POINTS = 6;
const W = 650;
const BASE_Y = 170;
const PLOT_H = 160;

/** Línea de ventas por pedido (últimos 6 pedidos de la jornada). */
export function SalesChart({ orders }: { orders: Order[] }) {
  const shown = orders.slice(-MAX_POINTS);
  const top = Math.max(50, Math.ceil(Math.max(0, ...shown.map((o) => o.total)) / 50) * 50);
  const ticks = Array.from({ length: 6 }, (_, i) => Math.round(top - (top / 5) * i));
  const x = (idx: number) => 80 + idx * 105;
  const y = (total: number) => BASE_Y - (total / top) * PLOT_H;
  const points = shown.map((o, idx) => `L${x(idx)},${y(o.total)}`).join(" ");

  return (
    <div className="chart-container">
      <div className="chart-y">
        {ticks.map((t) => (
          <span key={t}>Bs {t}</span>
        ))}
      </div>
      <div className="chart-plot">
        <svg
          viewBox={`0 0 ${W} 180`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`Ventas registradas por pedido: ${shown.map((o) => `pedido ${o.id}, ${o.total} bolivianos`).join("; ") || "sin ventas"}`}
        >
          <defs>
            <linearGradient id="sales-fill" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#ad563b" stopOpacity=".20" />
              <stop offset="100%" stopColor="#ad563b" stopOpacity=".01" />
            </linearGradient>
          </defs>
          {[5, 38, 71, 104, 137, 170].map((gy) => (
            <line key={gy} x1="0" x2={W} y1={gy} y2={gy} stroke="#eee9e3" strokeDasharray="3 4" />
          ))}
          {shown.length > 0 && (
            <>
              <path
                d={`M0,${BASE_Y} ${points} L${x(shown.length - 1)},${BASE_Y} Z`}
                fill="url(#sales-fill)"
              />
              <path
                d={`M0,${BASE_Y} ${points}`}
                fill="none"
                stroke="#A9442D"
                strokeWidth="2.5"
                strokeLinejoin="round"
              />
              {shown.map((o, idx) => (
                <g key={o.id}>
                  <circle
                    cx={x(idx)}
                    cy={y(o.total)}
                    r="4"
                    fill="#fff"
                    stroke="#A9442D"
                    strokeWidth="2"
                  />
                  <title>
                    #{o.id}: Bs {money(o.total)}
                  </title>
                </g>
              ))}
            </>
          )}
        </svg>
        <div className="chart-x">
          {shown.length ? (
            shown.map((o) => (
              <span key={o.id}>
                #{o.id} · {timeOf(o.createdAt)}
              </span>
            ))
          ) : (
            <span>Sin pedidos registrados</span>
          )}
        </div>
      </div>
    </div>
  );
}
