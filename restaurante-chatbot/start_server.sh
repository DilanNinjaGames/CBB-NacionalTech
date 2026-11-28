#!/bin/bash
export DB_HOST=${DB_HOST:-localhost}
export DB_PORT=${DB_PORT:-3306}
export DB_USER=${DB_USER:-root}
export DB_PASSWORD=${DB_PASSWORD:-password}
export DB_NAME=${DB_NAME:-silpancheria_el_valle}
export LLM_BASE_URL=${LLM_BASE_URL:-http://localhost:11434}

echo "Starting Restaurante Chatbot API Server"
echo "Database: ${DB_HOST}:${DB_PORT}/${DB_NAME}"
echo "LLM Service: ${LLM_BASE_URL}"

if [ -f "/tmp/rc_venv/bin/activate" ]; then
    source /tmp/rc_venv/bin/activate
fi

uvicorn main:app --reload
