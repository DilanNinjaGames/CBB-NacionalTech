#!/bin/bash
set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# Load .env when variables are not already exported in the environment
if [ -f ".env" ]; then
    set -a
    # shellcheck disable=SC1091
    source ".env"
    set +a
fi

export DB_HOST=${DB_HOST:-localhost}
export DB_PORT=${DB_PORT:-5432}
export DB_USER=${DB_USER:-postgres}
export DB_PASSWORD=${DB_PASSWORD:-postgres}
export DB_NAME=${DB_NAME:-silpancheria_el_valle}
export LLM_BASE_URL=${LLM_BASE_URL:-http://localhost:11434}

echo "Starting Restaurante Chatbot API Server"
echo "Database: ${DB_HOST}:${DB_PORT}/${DB_NAME}"
echo "LLM Service: ${LLM_BASE_URL}"

if [ -f "${SCRIPT_DIR}/../.venv/bin/activate" ]; then
    source "${SCRIPT_DIR}/../.venv/bin/activate"
elif [ -f "${SCRIPT_DIR}/.venv/bin/activate" ]; then
    source "${SCRIPT_DIR}/.venv/bin/activate"
elif [ -f "/tmp/rc_venv/bin/activate" ]; then
    source "/tmp/rc_venv/bin/activate"
fi

exec uvicorn main:app --host 0.0.0.0 --port 8000 --reload
