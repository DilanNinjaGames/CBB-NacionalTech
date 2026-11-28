import { useUi } from "@/store/UiStore";
import { DemoModal } from "./DemoModal";
import { AlertsModal, HelpModal, PeriodModal, RoleModal } from "./InfoModals";
import { MovementModal } from "./MovementModal";
import { PurchaseCostModal } from "./PurchaseCostModal";
import { RecipeModal } from "./RecipeModal";

/** Renderiza el modal activo según el estado de interfaz. */
export function ModalHost() {
  const { modal } = useUi();
  if (!modal) return null;
  switch (modal.name) {
    case "demo":
      return <DemoModal />;
    case "help":
      return <HelpModal />;
    case "role":
      return <RoleModal />;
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
  }
}
