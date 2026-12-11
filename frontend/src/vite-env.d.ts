/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** URL base de la API REST (Spring Boot). Por defecto http://localhost:8080. */
  readonly VITE_API_BASE_URL?: string;
  /** URL base del chatbot de predicción de demanda (FastAPI). Por defecto http://localhost:8000. */
  readonly VITE_CHATBOT_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
