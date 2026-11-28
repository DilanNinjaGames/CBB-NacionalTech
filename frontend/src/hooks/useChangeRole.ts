import { useCallback } from "react";
import { homeFor } from "@/router/routes";
import { useNavigation } from "@/router/NavigationContext";
import { useApp } from "@/store/AppStore";
import { useUi } from "@/store/UiStore";
import type { Role } from "@/types/domain";

/** Cambia el rol simulado y lleva al usuario a su pantalla principal. */
export function useChangeRole() {
  const { actions } = useApp();
  const { navigate } = useNavigation();
  const { notify } = useUi();
  return useCallback(
    (role: Role) => {
      actions.setRole(role);
      navigate(homeFor(role));
      notify(`Vista de ${role}. Roles simulados, sin autenticación.`);
    },
    [actions, navigate, notify],
  );
}
