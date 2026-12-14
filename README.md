# CRIMSISTEM / Sis.Pol. — Sistema de Gestión Policial y Operativa

Plataforma web integral (**PWA** con soporte de trabajo offline y sincronización centralizada) diseñada para la administración operativa, pericial, judicial y de recursos de delegaciones policiales (**Dirección General de Policía Científica — Policía de la Provincia de Formosa**).

---

## Módulos Principales

- **Dashboard Ejecutivo**: Indicadores operativos, estadísticas y gráficos por delegación.
- **Personal Policial, Grupos de Guardia y Licencias**: Gestión de legajos, armamento, chalecos, secciones de guardia, régimen de licencias policiales (Art. 7, 11, 15, 42, 47), saldos y calendario de feriados (con importación desde URL o imagen OCR).
- **Guardia, Intervenciones e Inspecciones Oculares**: Partes de novedades de guardia, registro de intervenciones, causas con personal policial, accidentología vial, personas vinculadas, vehículos, médico forense, licenciados y redacción pericial asistida (`Labor Criminalística`).
- **Expedientes Judiciales, Falta de Oficio e Informes Técnicos**: Seguimiento de oficios, requerimientos judiciales y pericias técnicas.
- **Control de Folios, Numerario, Memos y Notas**: Asignación de numeradores, series documentales (con visibilidad configurable por perfil) y emisión de memorándums, notas y anexos.
- **Parque Automotor y Recargos Operativos**: Control de móviles, reparaciones mecánicas y servicios extraordinarios.
- **Inventario, Actas de Cambio de Jefe, Charlas y Novedades Inter-Delegaciones**: Patrimonio, actas de relevo, prevención comunitaria y mensajería operativa entre delegaciones.
- **Exportación y Respaldos**: Generación de actas y reportes oficiales en **PDF**, planillas **CSV/Excel** y respaldos integrales **JSON / ZIP** (con verificación **SHA-256** y cifrado opcional **AES-256-GCM**).
- **Administración Multi-Delegación, Usuarios, Roles y Auditoría**: Control granular de permisos por rol/módulo/delegación, gestión de delegaciones policiales y registro de auditoría del servidor.

---

## Stack Tecnológico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Dexie (IndexedDB para caché/offline PWA), `jspdf` / `jspdf-autotable`, `jszip`, `recharts`, `lucide-react`.
- **Backend**: Node.js, Express 5 (`tsx server.ts`), almacenamiento centralizado en `data/sispol_database.json` con bloqueo de escritura y firma de integridad HMAC-SHA256.
- **Servicios Asistidos**: SDK oficial `@google/genai` ejecutado exclusivamente del lado del servidor (`GEMINI_API_KEY`) para asistencia de redacción pericial e importación OCR de feriados.

---

## Seguridad Implementada

- **Autenticación y Sesiones**: Contraseñas almacenadas con `scrypt` + salt aleatorio y comparación en tiempo constante; sesiones JWT firmadas en cookies `HttpOnly` con revocación por `tokenVersion` al cerrar sesión, cambiar contraseña o restablecer 2FA.
- **Segundo Factor (2FA)**: Soporte integrado para **Google Authenticator (TOTP)**, códigos de respaldo de un solo uso y dispositivos de confianza con expiración por inactividad.
- **Control de Acceso (RBAC + Aislamiento)**: Validación en servidor por rol (`superusuario`, `Administrador`, roles personalizados), módulos permitidos, acciones granulares (`crear`, `modificar`, `eliminar`, `solo lectura`) y aislamiento estricto por delegación.
- **Protección Web y de Datos**: Protección CSRF (`Origin`/`Referer` + `X-Requested-With`), limitación de intentos contra fuerza bruta (login, 2FA y endpoints sensibles), cabeceras de seguridad (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `HSTS` bajo HTTPS), protección SSRF en importación de URLs externas, firma HMAC-SHA256 de la base de datos y permisos restringidos (`700`/`600`) en `data/` y `.env`.

---

## Requisitos Previos

- **Node.js 20 LTS o 22 LTS** y `npm`
- *(Para producción en Linux)* **Ubuntu Server 20.04 / 22.04 / 24.04 LTS**, **Nginx**, **PM2**, **OpenSSL** y **Certbot** (opcional para SSL con Let's Encrypt).

---

## Instalación y Uso Local (Desarrollo)

1. Clonar el repositorio e instalar dependencias:
   ```bash
   git clone https://github.com/omy123567/CRIMSISTEM.git
   cd CRIMSISTEM
   npm install
   ```

2. Crear el archivo `.env` a partir de `.env.example`:
   ```bash
   cp .env.example .env
   ```
   Configurar al menos `SESSION_SECRET` (por ejemplo con `openssl rand -hex 32`) y, si la base de datos aún no tiene usuarios, definir `INITIAL_ADMIN_USER` e `INITIAL_ADMIN_PASSWORD` (mínimo 8 caracteres con mayúscula, minúscula y número) para provisionar el **Superusuario** inicial.

3. Verificar tipos, compilar e iniciar el servidor:
   ```bash
   npm run lint
   npm run build
   npm run dev
   ```
   La aplicación quedará disponible en `http://localhost:3000`.

---

## Despliegue en Producción (Ubuntu Server)

El repositorio incluye los archivos listos para producción endurecida detrás de Nginx con HTTPS:

- `deploy-ubuntu.sh`: Instalador automatizado (crea usuario sin privilegios `sispol`, instala Node 22 + PM2, genera `.env` seguro, compila el proyecto, ajusta permisos `700`/`600` y cierra el puerto `3000` en UFW).
- `ecosystem.config.cjs`: Configuración de PM2 escuchando exclusivamente en `127.0.0.1:3000`.
- `nginx.conf.example`: Plantilla Nginx con redirección HTTPS, TLS 1.2/1.3, cabeceras de seguridad y bloqueo de rutas internas (`/data/` y archivos ocultos).
- `sispol.service`: Unidad systemd de referencia.
- `DEPLOY_UBUNTU.md`: Guía detallada paso a paso para instalación, certificados SSL/HTTPS, firewall UFW, Fail2Ban y respaldos externos.

> **Importante:** Al realizar copias de seguridad o migrar el servidor, respalda siempre juntos `/var/www/sispol/data/sispol_database.json` y `/var/www/sispol/data/.session_secret` (o conserva el mismo `SESSION_SECRET` en `.env`) para preservar la verificación de integridad HMAC de la base de datos.

---

## Scripts Disponibles (`package.json`)

| Script | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor Express + Vite en modo desarrollo (`tsx server.ts`). |
| `npm run build` | Compila la aplicación frontend para producción en `dist/`. |
| `npm start` | Inicia el servidor en producción (`tsx server.ts`). |
| `npm run lint` | Ejecuta verificación estática de TypeScript (`tsc --noEmit`). |
| `npm run clean` | Elimina artefactos compilados (`dist/`). |

---

## Estructura del Proyecto

```text
├── server.ts                  # Servidor Express, APIs REST, auth, 2FA, RBAC, SSRF/AI proxy
├── server/
│   ├── dbManager.ts           # Persistencia JSON, bloqueo de escritura y firma HMAC-SHA256
│   └── security.ts            # Hashing scrypt, JWT, TOTP 2FA, RBAC y filtros por delegación
├── src/
│   ├── App.tsx                # Enrutamiento principal, estado global y sincronización
│   ├── db/database.ts         # Esquema Dexie (IndexedDB) y catálogos iniciales
│   ├── services/              # API client, auditoría, backups cifrados y seguridad cliente
│   ├── components/            # Vistas y modales de todos los módulos operativos
│   ├── utils/                 # Utilidades de permisos, PDF, formatos y catálogos
│   └── types/police.ts        # Definiciones TypeScript del dominio policial
├── .env.example               # Plantilla de variables de entorno
├── deploy-ubuntu.sh           # Script automatizado de despliegue en Ubuntu Server
├── DEPLOY_UBUNTU.md           # Documentación de despliegue y hardening en Ubuntu
├── ecosystem.config.cjs       # Configuración PM2 para producción
└── nginx.conf.example         # Configuración Nginx con HTTPS y cabeceras de seguridad
```
