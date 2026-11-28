# Guía rápida: cómo ejecutar EL VALLE

Necesitas **dos terminales**: una para el backend y otra para el frontend. Los comandos son para PowerShell (Windows).

## Requisitos

- Java 21 o superior (JDK). No hace falta instalar Maven.
- Node.js 22 o superior.
- PostgreSQL 14 o superior.

## Antes de empezar (una sola vez)

**1. Trae el código**

```powershell
git clone git@github.com:DilanNinjaGames/CBB-NacionalTech.git
cd CBB-NacionalTech
```

**2. Crea la base de datos.** Te pedirá la contraseña de tu usuario `postgres`. Si `psql` no está en el PATH, usa la ruta completa, por ejemplo `& "C:\Program Files\PostgreSQL\17\bin\psql.exe"`.

```powershell
psql -U postgres -c "CREATE DATABASE silpancheria_el_valle;"
```

## Terminal 1: backend

```powershell
cd backend

$env:DB_PASSWORD = "TU_CONTRASEÑA_DE_POSTGRES"
$env:JWT_SECRET = "una-frase-larga-y-secreta-de-32-caracteres-o-mas"
$env:DB_INIT_MODE = "always"

# Solo la primera vez: crea el administrador
$env:BOOTSTRAP_ADMIN_USERNAME = "admin"
$env:BOOTSTRAP_ADMIN_EMAIL = "admin@elvalle.bo"
$env:BOOTSTRAP_ADMIN_PASSWORD = "UnaClaveSegura123"

.\mvnw.cmd spring-boot:run
```

- Está listo cuando aparece `Started ElValleApplication`. Deja esta terminal abierta.
- Para comprobarlo, abre http://localhost:8080/api/health. Debe mostrar `{"status":"ok"}`.
- Si tienes varios JDK instalados, apunta `JAVA_HOME` a uno de versión 21 o superior. Por ejemplo: `$env:JAVA_HOME = "C:\Program Files\Eclipse Adoptium\jdk-21..."`.

## Terminal 2: frontend

```powershell
cd frontend
npm install
npm run dev
```

Abre http://localhost:8443 e inicia sesión con `admin` y la clave que pusiste en `BOOTSTRAP_ADMIN_PASSWORD`.

## Primer uso

1. Entra a **Usuarios** y crea las cuentas del personal con su cargo: Cajero, Cocina o Barra.
2. Cada persona inicia sesión con su usuario y solo ve su módulo.

| Cargo | Qué ve |
| --- | --- |
| Administrador | Todo: usuarios, inventario, proveedores, costos, reportes e IA |
| Cajero | Punto de venta |
| Cocina | Comandas de cocina |
| Barra | Comandas de bebidas |

## Las siguientes veces

- Las variables `$env:` solo duran mientras la terminal está abierta. Al abrir una nueva hay que volver a definirlas.
- Del bloque del backend repite `DB_PASSWORD`, `JWT_SECRET` y `DB_INIT_MODE`.
- Ya **no** hacen falta las tres líneas `BOOTSTRAP_ADMIN_*`.
- Después ejecuta `.\mvnw.cmd spring-boot:run` en la terminal 1 y `npm run dev` en la terminal 2.

`DB_INIT_MODE=always` es seguro de repetir: no borra ni sobrescribe datos. Solo crea lo que falte.

## Si algo falla

| Problema | Solución |
| --- | --- |
| `Port 8443 is already in use` | Cierra el otro servidor que usa ese puerto, o usa `$env:PORT=5173; npm run dev` y abre http://localhost:5173 |
| `password authentication failed` | `DB_PASSWORD` no es la contraseña correcta de PostgreSQL |
| `database "silpancheria_el_valle" does not exist` | Falta el paso 2 de «Antes de empezar» |
| El login dice «No se pudo conectar con el servidor» | El backend no está corriendo; revisa la terminal 1 |
| «No hay ningún administrador activo» en el log | Define las variables `BOOTSTRAP_ADMIN_*` y reinicia el backend |
| «Tu sesión venció» al reiniciar el backend | Normal si cambió `JWT_SECRET`; vuelve a iniciar sesión |

## Más detalles

- Backend (variables, endpoints, base de datos): [backend/README.md](backend/README.md)
- Frontend (estructura, roles, módulo IA): [frontend/README.md](frontend/README.md)

> No subas contraseñas ni el `JWT_SECRET` al repositorio.
