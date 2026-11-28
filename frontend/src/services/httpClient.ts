/**
 * Cliente HTTP de la API REST (Java + Spring Boot).
 *
 * - Agrega el token de sesión en «Authorization: Bearer …».
 * - Normaliza los errores del backend ({ status, code, message, fields }).
 * - Ante un 401 en una solicitud autenticada, avisa al AuthProvider para cerrar la sesión.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:8080")
  .trim()
  .replace(/\/$/, "");

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields?: Record<string, string>;
  constructor(
    message: string,
    status = 0,
    code = "NETWORK_ERROR",
    fields?: Record<string, string>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let token: string | null = null;
let onUnauthorized: ((error: ApiError) => void) | null = null;

export function setAuthToken(value: string | null) {
  token = value;
}

/** Registra quién reacciona cuando la sesión deja de ser válida (vencida o desactivada). */
export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null) {
  onUnauthorized = handler;
}

export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const authenticated = token !== null;
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiError(
      "No se pudo conectar con el servidor. Verifica que el backend esté en ejecución.",
    );
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      message?: string;
      code?: string;
      fields?: Record<string, string>;
    } | null;
    const error = new ApiError(
      body?.message || `Error ${response.status} del servidor.`,
      response.status,
      body?.code || "HTTP_ERROR",
      body?.fields,
    );
    if (response.status === 401 && authenticated) onUnauthorized?.(error);
    throw error;
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const get = <T>(path: string) => http<T>(path);
export const post = <T>(path: string, body?: unknown) =>
  http<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  http<T>(path, { method: "PATCH", body: JSON.stringify(body) });
export const put = <T>(path: string, body: unknown) =>
  http<T>(path, { method: "PUT", body: JSON.stringify(body) });
