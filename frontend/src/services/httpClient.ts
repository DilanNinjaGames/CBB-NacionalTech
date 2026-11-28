/**
 * Cliente HTTP para la futura API REST (Java + Spring Boot).
 *
 * Mientras `VITE_API_BASE_URL` no esté definida, la aplicación usa el
 * adaptador de datos simulados (`./mock/mockDb.ts`) y este cliente no se invoca.
 */

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").trim().replace(/\/$/, "");

/** `true` mientras no exista backend configurado. */
export const USE_MOCK_API = API_BASE_URL === "";

export class ApiError extends Error {
  readonly status: number;
  constructor(message: string, status = 0) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", Accept: "application/json", ...init.headers },
    });
  } catch {
    throw new ApiError("No se pudo conectar con el servidor.");
  }
  if (!response.ok) {
    // Spring Boot devuelve { message } en los errores por defecto.
    const body = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(body?.message || `Error ${response.status} del servidor.`, response.status);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export const get = <T>(path: string) => http<T>(path);
export const post = <T>(path: string, body: unknown) =>
  http<T>(path, { method: "POST", body: JSON.stringify(body) });
export const patch = <T>(path: string, body: unknown) =>
  http<T>(path, { method: "PATCH", body: JSON.stringify(body) });
