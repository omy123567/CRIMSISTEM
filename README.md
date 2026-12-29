# CRIMSISTEM / Sis.Pol. — Sistema de Gestión Policial y Operativa

Plataforma web integral (**PWA** instalable con soporte de trabajo offline y sincronización centralizada) diseñada para la administración operativa, pericial, judicial, patrimonial y administrativa de delegaciones policiales (**Dirección General de Policía Científica — Policía de la Provincia de Formosa**).

---

## Módulos Principales (30 módulos en 6 carpetas + accesos directos)

### Accesos Directos
- **Dashboard Ejecutivo (`dashboard`)**: Indicadores operativos, gráficos interactivos, filtros temporales y exportación de reportes generales/ejecutivos en PDF.
- **Parte de Novedades (`guardias`)**: Apertura de turnos por delegación y grupo con funciones en blanco (selector buscable con guardado en catálogo sin duplicados), inclusión opcional de personal administrativo, médicos forenses de turno, móviles afectados con odómetro y control de personal de licencia.
- **Novedades y Avisos (`novedades-delegaciones`)**: Comunicación operativa inter-delegaciones y avisos automáticos por traslados de personal.
- **Casos Falta de Oficio (`falta-oficio`)**: Seguimiento de urgencias preliminares pendientes de oficio formal.

### Intervenciones y Siniestros
- **Intervenciones (`intervenciones`)**: Registro diferenciado de Labores Criminalísticas (LC) y Siniestros/Hechos Viales con control de numeradores/contadores (visible y operable solo con permiso específico) y sincronización con Accidentología, Personas y Vehículos.
- **Inspecciones Oculares (`inspecciones`)**: Actuaciones criminalísticas con numeración correlativa y redacción pericial asistida.
- **Accidentología (`accidentologia`)**: Registro y seguimiento de siniestros viales (incluidos hechos con personal policial, despistes, vuelcos y colisiones).
- **Causas c/ Personal Policial (`causas-policiales`)**: Seguimiento de hechos con efectivos policiales involucrados.
- **Personas (`personas`)**: Padrón de involucrados, testigos, denunciantes y examinados vinculados a intervenciones.
- **Vehículos (`vehiculos`)**: Rodados involucrados en siniestros viales e inspecciones.

### Área Pericial y Judicial
- **Expedientes Judiciales (`expedientes`)**: Oficios, tareas, requerimientos fiscales/judiciales y PPI.
- **Informes Técnicos (`informes-tecnicos`)**: Dictámenes técnicos, oficios y estado de elevación.
- **Forense Policial (`forense`)**: Médicos forenses de turno y registro de personas examinadas.
- **Licenciado (`licenciados`)**: Registro y turnos de personal profesional.
- **Control de Folios (`numerario`)**: Series de numerario (`Memorandum`, `Nota V`, `Oficio J`, `Oficio V`, `Memorandum R`, `Radiograma`) con visibilidad restringida por perfil y usuario.
- **Memos y Notas (`memos-notas`)**: Emisión, control y visibilidad granular de memorándums, notas, oficios y anexos (con restricción específica para `Memorandum R` a perfiles de jefatura y mayoría/judicial).

### Personal y Guardia
- **Personal y Legajos (`personal`)**: Legajos completos (estado civil, fecha de ingreso y antigüedad, obra social, credencial, licencia de conducir multicategoría con resumen y estado de vigencia, armamento provisto con selectores de marca/modelo/calibre, chaleco con serie/talla/lote), designación de **firmantes oficiales** (`Director`, `Subdirector`, `Jefe`, `Segundo Jefe`, etc.) con filtro dedicado, cumpleaños, traslados entre delegaciones, vista lista básica restringida por permiso y exportación de legajos/nóminas en PDF.
- **Grupos (`grupos`)**: Secciones de guardia y nóminas con permisos independientes de visualización de detalle y edición.
- **Licencia Policial (`licencias`)**: Régimen de licencias (Art. 7, 11, 15, 42, 47), saldos anuales y calendario de feriados (importable desde URL o imagen mediante OCR).
- **Recargos Operativos (`recargos`)**: Servicios extraordinarios y refuerzos.

### Logística y Patrimonio
- **Parque Automotor (`moviles`)**: Flota policial, odómetro, reparaciones mecánicas y alertas configurables de RTO y service por kilometraje.
- **Inventario y Cambio de Jefe (`inventario`)**: Inventario patrimonial de bienes, planilla manual PDF, importación y confección de actas de entrega/recepción por cambio de jefatura.
- **Reparaciones y Mantenimiento (`reparaciones-dependencia`)**: Reparaciones, mantenimiento y mejoras edilicias de la dependencia.
- **Entrega de Elementos (`entregas-elementos`)**: Registro de provisión de insumos y elementos a delegaciones u oficinas internas.
- **Elementos Disponibles (`elementos-disponibles`)**: Control de stock disponible por categoría, sub-elementos, tallas (guantes, trajes biológicos, etc.), alcohol líquido/gel, lotes y vencimientos.

### Charlas y Academias
- **Charlas y Prevención (`charlas-prevencion`)**: Agenda y registro de prevención comunitaria.
- **Charlas de Academia (`charlas-academia`)**: Capacitaciones internas, disertantes e informes.

### Administración y Sistema
- **Gestión de Usuarios (`usuarios`)**: Cuentas, roles personalizados, permisos granulares organizados por solapas, visibilidad de secciones de configuración, permisos de solo lista vs. detalle/edición en Personal y Grupos, permiso exclusivo de contadores, gestión de contraseñas y 2FA.
- **Configuración & Membrete (`config`)**: Organizada en 9 secciones (`Respaldos / Backup`, `Importar Excel / Word`, `Datos por Período`, `Delegaciones Policiales`, `Membrete Oficial`, `Catálogos Dinámicos` —incluyendo categorías y elementos de stock—, `Numeradores`, `Módulos y Submódulos` y `RTO & Servis Móviles`).
- **Auditoría del Sistema (`auditoria`)**: Registro de trazabilidad con `integrityHash` exclusivo para Superusuario.

---

## Características Transversales

- **Paginación uniforme**: Visualización configurable de **20, 50 o 100** registros por página en los módulos.
- **Selectores buscables (`SearchableSelect`)**: Búsqueda tolerante a acentos y alta rápida en catálogos evitando duplicados.
- **Motor PDF con vista previa y confirmación de firmante**: Todos los reportes y actas pasan por `PdfPreviewModal` con elección de orientación/tamaño de papel, gráficos embebidos y **confirmación obligatoria de firmante** cuando la delegación tiene más de una autoridad designada.
- **Importación desde Excel / CSV / Word**: Carga masiva de personal (incluyendo campos de estado civil, ingreso, licencia, obra social, credencial, armamento y chaleco con lote), elementos disponibles e inventario desde `.xlsx`, `.xls`, `.csv`, `.docx` o `.txt` con selección de delegación destino.
- **Respaldos y copias programadas**: Descarga simple en 1 clic (`JSON` / `ZIP`), verificación **SHA-256**, cifrado opcional **AES-256-GCM** y recordatorio/programación de backup automático cada `X` días.
- **Delegación principal y multi-delegación**: Soporte para múltiples delegaciones con una marcada como principal y aislamiento de datos en servidor.

---

## Stack Tecnológico

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Dexie 4 (IndexedDB `SisPolDB` v18 para caché/offline PWA), `jspdf`, `jspdf-autotable`, `jszip`, `recharts`, `lucide-react`, `xlsx`, `mammoth`, `pdfjs-dist`, `motion`.
- **Backend**: Node.js, Express 5 (`tsx server.ts`), almacenamiento centralizado en `data/sispol_database.json` con bloqueo de escritura secuencial (`withDbWriteLock`), reemplazo atómico y firma de integridad **HMAC-SHA256**.
- **Servicios Asistidos (Proxy en Servidor)**: SDK oficial `@google/genai` usando `GEMINI_API_KEY` exclusivamente en el backend:
  - Redacción de *Labor Criminalística* (`gemini-3.8-flash`) con fallback determinístico offline.
  - Importación de feriados desde URL e imagen OCR (`gemini-4-hydrogen`).

---

## Seguridad Implementada

- **Autenticación y Sesiones**: Contraseñas con `scrypt` + salt aleatorio de 16 bytes y comparación `timingSafeEqual`. Política mínima: 8 caracteres, mayúscula, minúscula y número. Sesiones JWT (`HS256`, TTL 8 h) en cookie `HttpOnly` (`SameSite`/`Secure`/`Partitioned` según entorno) con revocación por `tokenVersion`.
- **Segundo Factor (2FA)**: **Google Authenticator (TOTP)**, códigos de respaldo de un solo uso y dispositivos de confianza con expiración por inactividad de **7 días**.
- **Control de Acceso (RBAC + Multi-Delegación)**: Validación en servidor por rol, módulos permitidos, acciones granulares, secciones de configuración, visibilidad de series/memos y aislamiento estricto por delegación. Protección anti-escalada de privilegios y protección del último Superusuario activo.
- **Protección Web y de Datos**: Protección CSRF (`Origin`/`Referer` + `X-Requested-With: SisPol-Client`), limitación contra fuerza bruta (5 intentos / bloqueo de 15 min), cabeceras de seguridad (`CSP`, `X-Frame-Options`, `X-Content-Type-Options`, `HSTS` bajo HTTPS), mitigación SSRF en importación de URLs, firma HMAC-SHA256 de la base de datos y permisos restringidos (`700`/`600`) en `data/`.
- **Recuperación de Superusuario por Consola**: Script interactivo `npm run reset-superadmin` para restablecer contraseña (y opcionalmente 2FA) o crear un Superusuario si no existe ninguno, con registro en auditoría.

---

## Requisitos Previos

- **Node.js 20 LTS o 22 LTS** y `npm`.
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
   Configurar `SESSION_SECRET` (ej. `openssl rand -hex 32`), `GEMINI_API_KEY` (opcional para funciones asistidas) y, si la base aún no posee usuarios, `INITIAL_ADMIN_USER` e `INITIAL_ADMIN_PASSWORD` (mínimo 8 caracteres con mayúscula, minúscula y número) para provisionar el Superusuario inicial.

3. Verificar tipos, compilar e iniciar:
   ```bash
   npm run lint
   npm run build
   npm run dev
   ```
   La aplicación queda disponible en `http://localhost:3000`.

---

## Scripts Disponibles (`package.json`)

| Script | Descripción |
| :--- | :--- |
| `npm run dev` | Inicia el servidor Express + Vite en desarrollo (`tsx server.ts`). |
| `npm run build` | Compila el frontend de producción en `dist/`. |
| `npm start` | Inicia el servidor en producción (`tsx server.ts`). |
| `npm run lint` | Ejecuta verificación estática de TypeScript (`tsc --noEmit`). |
| `npm run reset-superadmin` | Asistente CLI para restablecer o crear el Superusuario local. |
| `npm run clean` | Elimina artefactos compilados (`dist/`, `server.js`). |

---

## Documentación Complementaria

- [`INFORME_SISTEMA.md`](./INFORME_SISTEMA.md): Informe técnico y funcional completo (desde el login hasta backups, arquitectura, seguridad, limitaciones actuales y recomendaciones).
- [`DEPLOY_UBUNTU.md`](./DEPLOY_UBUNTU.md): Guía detallada de despliegue y hardening en Ubuntu Server con Nginx, PM2, HTTPS y UFW.

> **Importante:** Al respaldar o migrar el servidor, conserva juntos `data/sispol_database.json` y `data/.session_secret` (o el mismo `SESSION_SECRET` en `.env`) para preservar la verificación de integridad HMAC-SHA256.

---

## Estructura del Proyecto

```text
├── server.ts                  # Servidor Express, APIs REST, auth, 2FA, RBAC, SSRF/AI proxy
├── server/
│   ├── dbManager.ts           # Persistencia JSON, bloqueo de escritura y firma HMAC-SHA256
│   └── security.ts            # Hashing scrypt, JWT, TOTP 2FA, RBAC y filtros por delegación
├── scripts/
│   └── reset-superadmin.ts    # CLI de recuperación / creación de Superusuario
├── src/
│   ├── App.tsx                # Enrutamiento principal, barra superior, estado y sincronización
│   ├── db/database.ts         # Esquema Dexie (IndexedDB v18) y catálogos iniciales
│   ├── services/              # API client, PDF bus/service, auditoría, backups, IA y seguridad
│   ├── components/            # Vistas y modales de los 30 módulos operativos
│   ├── utils/                 # Permisos, catálogos, importación, gráficos PDF y utilidades
│   └── types/police.ts        # Definiciones TypeScript del dominio policial
├── .env.example               # Plantilla de variables de entorno
├── deploy-ubuntu.sh           # Instalador automatizado para Ubuntu Server
├── DEPLOY_UBUNTU.md           # Guía de despliegue en producción
├── INFORME_SISTEMA.md         # Informe integral del sistema (funcionalidades y limitaciones)
├── ecosystem.config.cjs       # Configuración PM2
└── nginx.conf.example         # Configuración Nginx con HTTPS y cabeceras de seguridad
```
