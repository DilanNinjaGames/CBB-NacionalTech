import { CircleCheck, TriangleAlert, X } from "lucide-react";
import { useUi } from "@/store/UiStore";

export function Toast() {
  const { toast, dismissToast } = useUi();
  if (!toast) return null;
  return (
    <div className={`toast ${toast.tone === "error" ? "error" : ""}`} role="status">
      {toast.tone === "error" ? <TriangleAlert size={19} /> : <CircleCheck size={19} />}
      <span>{toast.text}</span>
      <button aria-label="Cerrar aviso" onClick={dismissToast}>
        <X size={16} />
      </button>
    </div>
  );
}
