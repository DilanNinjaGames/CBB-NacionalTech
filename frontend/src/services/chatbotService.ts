/**
 * Servicio para integración con el chatbot de predicción de demanda.
 * 
 * El chatbot corre en Python/FastAPI (puerto 8000) y proporciona:
 * - Predicción de demanda por día de la semana
 * - Recomendaciones de stock
 * - Resumen ejecutivo con LLM
 */

export const CHATBOT_BASE_URL = (import.meta.env.VITE_CHATBOT_BASE_URL || 'http://localhost:8000')
  .trim()
  .replace(/\/$/, '');

export interface ForecastRequest {
  /** Día de la semana específico (ej: "monday") */
  weekday?: 'monday' | 'tuesday' | 'wednesday' | 'thursday' | 'friday' | 'saturday' | 'sunday';
  /** O fecha específica en formato ISO (ej: "2025-02-10") */
  target_date?: string;
}

export interface ItemForecast {
  item_id: string;
  name: string;
  predicted_qty: number;
  confidence_note: string;
}

export interface StockRecommendation {
  ingredient_name: string;
  current_stock: number;
  projected_need: number;
  suggested_order_qty: number;
  status: 'deficit' | 'low_stock' | 'ok';
}

export interface ForecastResponse {
  target_date: string;
  target_weekday: string;
  history_samples_count: number;
  items_forecast: ItemForecast[];
  stock_recommendations: StockRecommendation[];
  executive_summary: string;
}

export class ChatbotError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
  ) {
    super(message);
    this.name = 'ChatbotError';
  }
}

/**
 * Obtiene predicción de demanda y recomendaciones de stock.
 */
export async function getForecast(request: ForecastRequest): Promise<ForecastResponse> {
  try {
    const response = await fetch(`${CHATBOT_BASE_URL}/api/v1/forecast`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new ChatbotError(
        errorData?.detail || `Error ${response.status} del chatbot`,
        response.status,
      );
    }

    return await response.json();
  } catch (error) {
    if (error instanceof ChatbotError) {
      throw error;
    }
    throw new ChatbotError(
      `No se pudo conectar con el chatbot. Verifica que esté en ejecución en ${CHATBOT_BASE_URL}`,
    );
  }
}

/**
 * Verifica si el chatbot está disponible.
 */
export async function checkChatbotHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${CHATBOT_BASE_URL}/health`, { method: 'GET' });
    return response.ok;
  } catch {
    return false;
  }
}
