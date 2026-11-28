import type { ReactNode } from "react";
import { ArrowUpRight, Clock3 } from "lucide-react";

export type MetricColor = "terracotta" | "mustard" | "olive" | "rust";

export function MetricCard({
  title,
  value,
  icon,
  foot,
  color,
  detail,
}: {
  title: string;
  value: string;
  icon: ReactNode;
  foot: string;
  color: MetricColor;
  detail: string;
}) {
  return (
    <section className={`metric-card ${color}`}>
      <div className="metric-top">
        <span>{title}</span>
        <div className="metric-icon">{icon}</div>
      </div>
      <strong>{value}</strong>
      <div className="metric-foot">
        {color === "rust" ? (
          <span className="tiny-alert" />
        ) : color === "mustard" ? (
          <Clock3 size={12} />
        ) : (
          <span className="metric-trend">
            <ArrowUpRight size={12} />
          </span>
        )}
        <span>{foot}</span>
      </div>
      <span className="metric-detail">{detail}</span>
    </section>
  );
}
