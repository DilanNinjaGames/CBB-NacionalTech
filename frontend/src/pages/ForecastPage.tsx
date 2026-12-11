/**
 * Página de predicción de demanda con IA.
 * 
 * Muestra pronósticos de venta y recomendaciones de compra
 * basados en el histórico de pedidos del mismo día de la semana.
 */
import { AlertCircle, Calendar, TrendingUp, Package, Bot, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  CHATBOT_BASE_URL,
  type ForecastResponse,
  getForecast,
  checkChatbotHealth,
  ChatbotError,
} from '@/services/chatbotService';

const WEEKDAYS = [
  { key: 'monday', label: 'Lunes' },
  { key: 'tuesday', label: 'Martes' },
  { key: 'wednesday', label: 'Miércoles' },
  { key: 'thursday', label: 'Jueves' },
  { key: 'friday', label: 'Viernes' },
  { key: 'saturday', label: 'Sábado' },
  { key: 'sunday', label: 'Domingo' },
] as const;

export default function ForecastPage() {
  const [forecast, setForecast] = useState<ForecastResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [chatbotOnline, setChatbotOnline] = useState<boolean | null>(null);
  const [selectedWeekday, setSelectedWeekday] = useState<string>('monday');

  // Verificar estado del chatbot al cargar
  useEffect(() => {
    checkChatbotHealth().then(setChatbotOnline);
  }, []);

  const loadForecast = async (weekday: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getForecast({ weekday: weekday as any });
      setForecast(data);
      setChatbotOnline(true);
    } catch (err) {
      if (err instanceof ChatbotError) {
        setError(err.message);
        if (err.message.includes('conectar')) {
          setChatbotOnline(false);
        }
      } else {
        setError('Error inesperado al obtener la predicción');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadForecast(selectedWeekday);
  }, [selectedWeekday]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'deficit': return 'text-red-600 bg-red-50 border-red-200';
      case 'low_stock': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'ok': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const getStatusLabel = (status: string) => {
    switch (status) {
      case 'deficit': return 'Déficit';
      case 'low_stock': return 'Stock Bajo';
      case 'ok': return 'OK';
      default: return status;
    }
  };

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Bot className="w-8 h-8 text-blue-600" />
            Predicción de Demanda IA
          </h1>
          <p className="text-gray-600 mt-1">
            Pronóstico inteligente basado en histórico del mismo día de la semana
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium ${
            chatbotOnline === null ? 'bg-gray-100 text-gray-600' :
            chatbotOnline ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
          }`}>
            <div className={`w-2 h-2 rounded-full ${
              chatbotOnline ? 'bg-green-500' : 'bg-red-500'
            }`} />
            {chatbotOnline === null ? 'Verificando...' :
             chatbotOnline ? 'Chatbot Online' : 'Chatbot Offline'}
          </div>
        </div>
      </div>

      {/* Selector de día */}
      <div className="bg-white rounded-lg shadow p-6">
        <label className="block text-sm font-medium text-gray-700 mb-3">
          Seleccionar día de la semana
        </label>
        <div className="grid grid-cols-7 gap-2">
          {WEEKDAYS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setSelectedWeekday(key)}
              className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                selectedWeekday === key
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="font-medium text-red-900">Error</p>
            <p className="text-sm text-red-700 mt-1">{error}</p>
            {!chatbotOnline && (
              <p className="text-xs text-red-600 mt-2">
                Asegúrate de que el chatbot esté corriendo en {CHATBOT_BASE_URL}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-12">
          <RefreshCw className="w-8 h-8 text-blue-600 animate-spin" />
          <span className="ml-3 text-gray-600">Calculando predicción...</span>
        </div>
      )}

      {/* Resultado */}
      {forecast && !loading && (
        <div className="space-y-6">
          {/* Info general */}
          <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-lg p-6 border border-blue-200">
            <div className="flex items-start gap-4">
              <Calendar className="w-6 h-6 text-blue-600 flex-shrink-0 mt-1" />
              <div className="flex-1">
                <h2 className="text-xl font-bold text-gray-900">
                  Pronóstico para {forecast.target_weekday}
                </h2>
                <p className="text-gray-600 mt-1">
                  Fecha objetivo: {forecast.target_date} · 
                  Basado en {forecast.history_samples_count} jornadas históricas
                </p>
                <div className="mt-4 p-4 bg-white rounded-lg border border-blue-200">
                  <p className="text-sm font-medium text-gray-700 mb-2">Resumen Ejecutivo:</p>
                  <p className="text-gray-900">{forecast.executive_summary}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Predicción de productos */}
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-blue-600" />
                Demanda Proyectada
              </h3>
            </div>
            <div className="p-6">
              <div className="grid gap-4">
                {forecast.items_forecast.map((item) => (
                  <div
                    key={item.item_id}
                    className="flex items-center justify-between p-4 bg-gray-50 rounded-lg border border-gray-200"
                  >
                    <div className="flex-1">
                      <p className="font-medium text-gray-900">{item.name}</p>
                      <p className="text-sm text-gray-600 mt-1">{item.confidence_note}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-bold text-blue-600">
                        {Math.round(item.predicted_qty)}
                      </p>
                      <p className="text-xs text-gray-500">unidades</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recomendaciones de stock */}
          <div className="bg-white rounded-lg shadow">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <Package className="w-5 h-5 text-blue-600" />
                Recomendaciones de Stock
              </h3>
            </div>
            <div className="p-6">
              <div className="space-y-3">
                {forecast.stock_recommendations.map((rec, idx) => (
                  <div
                    key={idx}
                    className={`p-4 rounded-lg border ${getStatusColor(rec.status)}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium">{rec.ingredient_name}</span>
                      <span className="text-xs font-bold px-2 py-1 rounded">
                        {getStatusLabel(rec.status)}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-4 text-sm">
                      <div>
                        <p className="text-xs opacity-75">Stock Actual</p>
                        <p className="font-semibold">{rec.current_stock.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-xs opacity-75">Necesidad Proyectada</p>
                        <p className="font-semibold">{rec.projected_need.toFixed(2)}</p>
                      </div>
                      <div>
                        <p className="text-xs opacity-75">Sugerencia de Compra</p>
                        <p className="font-semibold">{rec.suggested_order_qty.toFixed(2)}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
