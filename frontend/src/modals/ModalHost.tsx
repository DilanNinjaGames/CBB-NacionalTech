import { useUi } from "@/store/UiStore";
import { AlertsModal, HelpModal, PeriodModal } from "./InfoModals";
import { MovementModal } from "./MovementModal";
import { PurchaseCostModal } from "./PurchaseCostModal";
import { RecipeModal } from "./RecipeModal";
import { SupplierModal } from "./SupplierModal";

/** Renderiza el modal activo según el estado de interfaz. */
export function ModalHost() {
  const { modal } = useUi();
  if (!modal) return null;
  switch (modal.name) {
    case "help":
      return <HelpModal />;
    case "alerts":
      return <AlertsModal />;
    case "period":
      return <PeriodModal />;
    case "movement":
      return <MovementModal />;
    case "recipe":
      return <RecipeModal key={modal.productId} productId={modal.productId} />;
    case "purchaseCost":
      return <PurchaseCostModal key={modal.ingredientId} ingredientId={modal.ingredientId} />;
    case "supplier":
      return <SupplierModal key={modal.supplierId ?? "new"} supplierId={modal.supplierId} />;
  }
}
