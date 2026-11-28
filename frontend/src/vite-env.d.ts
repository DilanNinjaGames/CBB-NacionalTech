/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API REST (Spring Boot). Vacía = datos simulados locales. */
  readonly VITE_API_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
