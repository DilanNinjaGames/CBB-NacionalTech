import { ReceiptText } from "lucide-react";

export function EmptyState({ text }: { text: string }) {
  return (
    <div className="empty">
      <ReceiptText size={32} />
      <p>{text}</p>
    </div>
  );
}
