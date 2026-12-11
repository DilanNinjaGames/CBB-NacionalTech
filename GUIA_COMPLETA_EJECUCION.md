# 🚀 GUÍA COMPLETA DE EJECUCIÓN - EL VALLE + CHATBOT IA

## ✅ Prerequisitos

Antes de comenzar, asegúrate de tener instalado:
- **PostgreSQL 14+** (verifica el puerto activo con `pg_lsclusters`, normalmente `5432` o `5433`)
- **Node.js 22+** y npm (para el frontend con Vite 8)
- **Java 21+** (no hace falta instalar Maven; usa `./mvnw`)
- **Python 3.12+** (para el chatbot)

---

## 📋 PASO 1: Configurar PostgreSQL

### 1.1 Verificar que PostgreSQL está corriendo

```bash
sudo systemctl status postgresql
# O
sudo service postgresql status
```

Si no está corriendo, inicialo:
```bash
sudo systemctl start postgresql
# O
sudo service postgresql start
```

### 1.2 Crear la base de datos

```bash
# Conectar a PostgreSQL como superusuario
sudo -u postgres psql

# En el prompt de psql:
CREATE DATABASE silpancheria_el_valle;

# Crear usuario si no existe
CREATE USER postgres WITH PASSWORD 'postgres';

# Dar permisos
GRANT ALL PRIVILEGES ON DATABASE silpancheria_el_valle TO postgres;

# Salir
\q
```

### 1.3 Ejecutar el schema

```bash
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech

psql -U postgres -d silpancheria_el_valle -f backend/src/main/resources/db/schema.sql
```

Deberías ver:
```
CREATE TABLE
CREATE TABLE
...
```

---

## 📋 PASO 2: Configurar el Backend (Java/Spring Boot)

### 2.1 Configurar variables de entorno

Copia `.env.example` a `backend/.env` (o exporta las variables en tu terminal):

```bash
cd backend
cp .env.example .env
```

Asegúrate de configurar `DB_URL` con el puerto real de PostgreSQL (`5432` o `5433`), `DB_PASSWORD`, `DB_INIT_MODE=always`, `JWT_SECRET` (mínimo 32 caracteres) y, en el primer arranque, `BOOTSTRAP_ADMIN_*`:

```env
DB_URL=jdbc:postgresql://localhost:5432/silpancheria_el_valle
DB_USERNAME=postgres
DB_PASSWORD=tu_password_postgres
DB_INIT_MODE=always
JWT_SECRET=una-frase-larga-y-secreta-de-32-caracteres-o-mas
SERVER_PORT=8080
CORS_ALLOWED_ORIGINS=http://localhost:8443,http://localhost:5173,http://127.0.0.1:8443,http://127.0.0.1:5173
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_EMAIL=admin@elvalle.bo
BOOTSTRAP_ADMIN_PASSWORD=UnaClaveSegura123
```

### 2.2 Compilar y ejecutar el backend

```bash
# En una terminal dedicada (Terminal 1)
cd backend
./mvnw spring-boot:run
```

Espera a ver:
```
Started ElValleApplication in X seconds
```

El backend estará en: **http://localhost:8080**

---

## 📋 PASO 3: Configurar el Chatbot (Python/FastAPI)

### 3.1 Configurar `.env` y entorno virtual

Verifica en `restaurante-chatbot/.env` que `DB_PORT` y `DB_PASSWORD` coincidan con tu PostgreSQL.

### 3.2 Iniciar el chatbot

```bash
# En una terminal dedicada (Terminal 2)
cd restaurante-chatbot

# Crear entorno virtual si no existe (en la raíz del repo o aquí)
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# Iniciar el servidor
./start_server.sh
```

Espera a ver:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete.
```

El chatbot estará en: **http://localhost:8000**

Verifica que funciona:
```bash
curl http://localhost:8000/health
```

---

## 📋 PASO 4: Configurar el Frontend (React/Vite)

### 4.1 Variables de entorno (opcional)

Por defecto el frontend apunta a `http://localhost:8080` y `http://localhost:8000`. Si necesitas cambiarlas, copia `frontend/.env.example` a `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8080
VITE_CHATBOT_BASE_URL=http://localhost:8000
```

### 4.2 Instalar dependencias e iniciar (Node 22+)

```bash
# En una terminal dedicada (Terminal 3)
cd frontend
npm install
npm run dev
```

Espera a ver:
```
  VITE v8.x.x  ready in XXX ms

  ➜  Local:   http://localhost:8443/
```

El frontend estará en: **http://localhost:8443** (o usa `PORT=5173 npm run dev` para abrirlo en `http://localhost:5173`).

---

## 🎯 PASO 5: Usar la Aplicación

### 5.1 Abrir el navegador

Abre **http://localhost:8443**

### 5.2 Usuario administrador inicial

El primer usuario `ADMIN` lo crea automáticamente `AdminBootstrap` al arrancar el backend si no existe ninguno activo y están definidas `BOOTSTRAP_ADMIN_USERNAME`, `BOOTSTRAP_ADMIN_EMAIL` y `BOOTSTRAP_ADMIN_PASSWORD` (puedes quitar `BOOTSTRAP_ADMIN_PASSWORD` tras el primer inicio).

### 5.3 Iniciar sesión

- Username: `admin`
- Password: la que configuraste en `BOOTSTRAP_ADMIN_PASSWORD`

### 5.4 Acceder al Chatbot IA

1. En el menú lateral, busca **"Predicción IA"** (ícono de robot 🤖)
2. Haz clic
3. Selecciona un día de la semana (ej: Lunes)
4. Verás:
   - **Pronóstico de demanda** por producto
   - **Recomendaciones de stock** (rojo/amarillo/verde)
   - **Resumen ejecutivo** generado por IA

---

## 🔍 PASO 6: Verificar que Todo Funciona

### 6.1 Verificar Backend

```bash
curl http://localhost:8080/api/health
```

Debería responder: `{"status":"ok"}`

### 6.2 Verificar Chatbot

```bash
curl http://localhost:8000/health
curl -X POST http://localhost:8000/api/v1/forecast \
  -H "Content-Type: application/json" \
  -d '{"weekday": "monday"}'
```

Debería responder `{"status":"ok"}` y el JSON de predicción.

### 6.3 Verificar Frontend

Abre http://localhost:8443 y verifica que carga la pantalla de inicio de sesión.

---

## 📊 PASO 7: Insertar Datos de Prueba (Opcional)

Si no tienes datos históricos, puedes insertar algunos de prueba:

```bash
psql -U postgres -d silpancheria_el_valle

-- Insertar productos de ejemplo
INSERT INTO productos (producto_id, nombre, categoria, area, precio_venta, costo_base)
VALUES 
  ('PROD_001', 'Salteña de Pollo', 'PLATOS', 'COCINA', 10.00, 5.00),
  ('PROD_002', 'Jugo Natural', 'BEBIDAS', 'BARRA', 8.00, 3.00);

-- Insertar pedidos históricos (últimos 4 lunes)
INSERT INTO pedidos (pedido_id, fecha_hora, modalidad, estado, total, nombre_cliente, nit_cliente)
VALUES 
  ('PED_001', NOW() - INTERVAL '7 days', 'MESA', 'ENTREGADO', 100.00, 'Cliente 1', 12345678),
  ('PED_002', NOW() - INTERVAL '14 days', 'MESA', 'ENTREGADO', 100.00, 'Cliente 2', 12345678),
  ('PED_003', NOW() - INTERVAL '21 days', 'MESA', 'ENTREGADO', 100.00, 'Cliente 3', 12345678),
  ('PED_004', NOW() - INTERVAL '28 days', 'MESA', 'ENTREGADO', 100.00, 'Cliente 4', 12345678);

-- Insertar detalles de pedidos
INSERT INTO detalle_pedido (cantidad, precio_unitario, subtotal, pedido_id, producto_id)
SELECT 10, 10.00, 100.00, pedido_id, 'PROD_001' FROM pedidos WHERE pedido_id LIKE 'PED_%'
UNION ALL
SELECT 5, 8.00, 40.00, pedido_id, 'PROD_002' FROM pedidos WHERE pedido_id LIKE 'PED_%';
```

---

## 🎉 ¡LISTO!

Tu sistema completo está funcionando:

1. ✅ **Backend** en http://localhost:8080
2. ✅ **Chatbot IA** en http://localhost:8000
3. ✅ **Frontend** en http://localhost:5173

### Accesos rápidos:

- **Aplicación Web**: http://localhost:5173
- **API Backend**: http://localhost:8080/swagger-ui.html
- **API Chatbot**: http://localhost:8000/docs
- **PostgreSQL**: localhost:5432/silpancheria_el_valle

---

## 🛠️ Troubleshooting

### Backend no inicia
```bash
# Verificar Java
java -version

# Verificar PostgreSQL
psql -U postgres -l
```

### Chatbot no inicia
```bash
# Verificar Python
python3 --version

# Verificar dependencias
cd restaurante-chatbot
source /tmp/rc_venv/bin/activate
pip list | grep asyncpg
```

### Frontend no carga
```bash
# Limpiar cache
cd frontend
rm -rf node_modules package-lock.json
npm install
```

### Error de conexión a BD
```bash
# Verificar credenciales
psql -U postgres -d silpancheria_el_valle -c "SELECT 1"
```

---

## 📚 Documentación Adicional

- **Backend README**: `backend/README.md`
- **Frontend README**: `frontend/README.md`
- **Chatbot README**: `restaurante-chatbot/README_TESTING.md`
- **Integración**: `INTEGRACION_COMPLETA.txt`

¡Disfruta tu sistema con IA! 🚀🤖
