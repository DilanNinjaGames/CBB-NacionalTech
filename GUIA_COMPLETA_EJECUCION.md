# 🚀 GUÍA COMPLETA DE EJECUCIÓN - EL VALLE + CHATBOT IA

## ✅ Prerequisitos

Antes de comenzar, asegúrate de tener instalado:
- **PostgreSQL** (puerto 5432)
- **Node.js** y npm (para el frontend)
- **Java 17+** y Maven (para el backend)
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

```bash
cd backend

# Crear .env si no existe
cat > .env << 'ENVEOF'
DB_URL=jdbc:postgresql://localhost:5432/silpancheria_el_valle
DB_USERNAME=postgres
DB_PASSWORD=postgres
SERVER_PORT=8080
CORS_ALLOWED_ORIGINS=http://localhost:5173
ENVEOF
```

### 2.2 Compilar y ejecutar el backend

```bash
# En una terminal dedicada (Terminal 1)
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/backend

./mvnw clean install
./mvnw spring-boot:run
```

Espera a ver:
```
Started ElValleBackendApplication in X seconds
```

El backend estará en: **http://localhost:8080**

---

## 📋 PASO 3: Configurar el Chatbot (Python/FastAPI)

### 3.1 El .env ya está configurado

El archivo `.env` ya tiene la configuración correcta para PostgreSQL.

### 3.2 Iniciar el chatbot

```bash
# En una terminal dedicada (Terminal 2)
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/restaurante-chatbot

# Activar entorno virtual
source /tmp/rc_venv/bin/activate

# Iniciar el servidor
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Espera a ver:
```
INFO:     Uvicorn running on http://0.0.0.0:8000
INFO:     Application startup complete.
```

El chatbot estará en: **http://localhost:8000**

Verifica que funciona:
```bash
curl http://localhost:8000/docs
```

---

## 📋 PASO 4: Configurar el Frontend (React/Vite)

### 4.1 El .env ya está configurado

El archivo `frontend/.env` ya tiene:
```
VITE_API_BASE_URL=http://localhost:8080
VITE_CHATBOT_BASE_URL=http://localhost:8000
```

### 4.2 Instalar dependencias

```bash
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/frontend

npm install
```

### 4.3 Iniciar el frontend

```bash
# En una terminal dedicada (Terminal 3)
cd /home/hp/Documentos/Programacion/Hackathones/Nacionaltech/CBB-NacionalTech/frontend

npm run dev
```

Espera a ver:
```
  VITE vX.X.X  ready in XXX ms

  ➜  Local:   http://localhost:5173/
```

El frontend estará en: **http://localhost:5173**

---

## 🎯 PASO 5: Usar la Aplicación

### 5.1 Abrir el navegador

Abre **http://localhost:5173**

### 5.2 Crear usuario administrador (primera vez)

Si es la primera vez que ejecutas el backend, necesitas crear un usuario admin.

Opción A - Usar el bootstrap admin (configurar en backend .env):
```bash
BOOTSTRAP_ADMIN_USERNAME=admin
BOOTSTRAP_ADMIN_PASSWORD=admin123
BOOTSTRAP_ADMIN_EMAIL=admin@elvalle.com
BOOTSTRAP_ADMIN_NAME=Administrador
```

Opción B - Crear desde psql:
```bash
psql -U postgres -d silpancheria_el_valle

INSERT INTO usuarios (nombre, username, email, password_hash, rol, activo)
VALUES ('Administrador', 'admin', 'admin@elvalle.com', 
        '$2a$10$dummyhash', 'ADMIN', TRUE);
```

### 5.3 Iniciar sesión

- Username: `admin`
- Password: (el que configuraste)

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
curl http://localhost:8080/actuator/health
```

Debería responder: `{"status":"UP"}`

### 6.2 Verificar Chatbot

```bash
curl -X POST http://localhost:8000/api/v1/forecast \
  -H "Content-Type: application/json" \
  -d '{"weekday": "monday"}'
```

Debería responder con JSON de predicción.

### 6.3 Verificar Frontend

Abre http://localhost:5173 y verifica que carga la interfaz.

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
