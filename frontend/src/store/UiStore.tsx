/**
 * Estado de interfaz (modales y avisos), separado del estado de negocio.
 */
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

export type ModalState =
  | { name: "help" | "alerts" | "period" | "movement" }
  | { name: "recipe"; productId: string }
  | { name: "purchaseCost"; ingredientId: string }
  | { name: "supplier"; supplierId: string | null };

export type ToastTone = "success" | "error";

interface UiContextValue {
  modal: ModalState | null;
  openModal: (modal: ModalState) => void;
  closeModal: () => void;
  toast: { text: string; tone: ToastTone } | null;
  notify: (text: string, tone?: ToastTone) => void;
  dismissToast: () => void;
}

const UiContext = createContext<UiContextValue | null>(null);

export function UiProvider({ children }: { children: ReactNode }) {
  const [modal, setModal] = useState<ModalState | null>(null);
  const [toast, setToast] = useState<UiContextValue["toast"]>(null);
  const timer = useRef<number | undefined>(undefined);

  const notify = useCallback((text: string, tone: ToastTone = "success") => {
    window.clearTimeout(timer.current);
    setToast({ text, tone });
    timer.current = window.setTimeout(() => setToast(null), 4500);
  }, []);

  const value = useMemo<UiContextValue>(
    () => ({
      modal,
      openModal: setModal,
      closeModal: () => setModal(null),
      toast,
      notify,
      dismissToast: () => setToast(null),
    }),
    [modal, toast, notify],
  );

  return <UiContext.Provider value={value}>{children}</UiContext.Provider>;
}

export function useUi() {
  const ctx = useContext(UiContext);
  if (!ctx) throw new Error("useUi debe usarse dentro de <UiProvider>.");
  return ctx;
}
