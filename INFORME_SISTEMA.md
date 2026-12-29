# Informe Integral del Sistema — Sis.Pol. / CRIMSISTEM

**Fecha de emisión:** 29 de diciembre de 2026  
**Sistema:** Sis.Pol. — Sistema de Gestión Policial y Operativa (`CRIMSISTEM`)  
**Ámbito institucional:** Dirección General de Policía Científica — Policía de la Provincia de Formosa

---

## 1. Resumen Ejecutivo

Sis.Pol. es una aplicación web progresiva (**PWA**) de arquitectura cliente-servidor orientada a la gestión integral de delegaciones policiales y áreas periciales. Combina operación **offline-first** en el navegador (mediante **Dexie / IndexedDB v18**) con persistencia centralizada en el servidor (**Express 5 + archivo JSON firmado con HMAC-SHA256**), autenticación reforzada con **scrypt + JWT + TOTP 2FA**, aislamiento multi-delegación, generación estandarizada de documentos oficiales en **PDF**, importación desde **Excel/CSV/Word** y asistencia puntual de redacción y OCR mediante API de servidor.

---

## 2. Recorrido Funcional: Desde el Login hasta el Cierre

### 2.1 Acceso y Autenticación (`LoginView`)
1. **Ingreso por credenciales (`POST /api/auth/login`)**:
   - Acepta usuario o correo institucional y contraseña.
   - Verifica en el servidor contra `passwordHash` generado con `scrypt` + salt aleatorio de 16 bytes usando comparación en tiempo constante (`timingSafeEqual`).
   - Aplica política de contraseña: mínimo 8 caracteres, al menos una mayúscula, una minúscula y un número (máximo 128).
   - Limitación anti-fuerza bruta: máximo **5 intentos fallidos** en una ventana de **15 minutos**, con bloqueo temporal de **15 minutos**.
2. **Segundo Factor — Google Authenticator (`TwoFactorModal` / `POST /api/auth/2fa/verify-login`)**:
   - Si la cuenta tiene 2FA activo, el login devuelve un token pendiente temporal (`purpose: '2fa_pending'`, validez de **5 minutos**).
   - Admite códigos TOTP de 6 dígitos o códigos de respaldo de un solo uso (almacenados con hash).
   - Permite registrar el navegador como **dispositivo de confianza**, válido con expiración por inactividad de **7 días** (almacena referencia local y validación en servidor).
3. **Respaldo de Inicio de Sesión Offline (PWA)**:
   - Si el servidor central no está accesible (`offline`), intenta validar la contraseña contra `offlineVerifier` en caché local.
   - **Restricción de seguridad**: las cuentas con **2FA activo no pueden iniciar sesión en modo offline**; exigen conectividad con el servidor.
4. **Sesión y Expiración**:
   - Emite JWT (`HS256`, TTL **8 horas**, pensado para turno de guardia) en cookie `HttpOnly` (`SameSite=Lax` o `SameSite=None; Secure; Partitioned` bajo HTTPS en producción).
   - Revocación inmediata mediante incremento de `tokenVersion` al cerrar sesión, cambiar contraseña o restablecer 2FA.
5. **Recuperación de Superusuario**:
   - No existe recuperación por correo electrónico ni reseteo sin privilegios.
   - La recuperación del único o último Superusuario se realiza exclusivamente desde consola del servidor con: `npm run reset-superadmin` (permite cambiar contraseña, desvincular 2FA y crear un Superusuario si la base carece de cuentas).

### 2.2 Estructura Principal y Navegación (`App.tsx`)
- **Barra superior limpia**: selector de delegación activa (si el usuario tiene acceso a más de una), fecha/hora actual, centro de notificaciones/novedades, menú de usuario (cambio de contraseña, configuración de 2FA, dispositivos de confianza y cierre de sesión).
- **Menú lateral dinámico**: organizado por **4 accesos directos** y **6 carpetas configurables** (personalizable desde *Configuración → Módulos y Submódulos*). Los módulos no autorizados y las carpetas vacías se ocultan automáticamente.
- **Paginación transversal**: en los listados del sistema el usuario puede elegir **20, 50 o 100** registros por página.
- **Formularios con buscador (`SearchableSelect`)**: búsqueda tolerante a tildes/mayúsculas, y en catálogos dinámicos permite agregar nuevas opciones evitando duplicados normalizados.

### 2.3 Flujo por Módulo

| Área | Módulo | Funcionalidades Clave |
| :--- | :--- | :--- |
| **Acceso Directo** | **Dashboard Ejecutivo** | KPIs operativos, gráficos (`recharts`), filtros temporales y reportes PDF ejecutivos / generales por delegación. |
| **Acceso Directo** | **Parte de Novedades (Guardias)** | Turnos por delegación y grupo. **Funciones en blanco al iniciar** o cargar nómina de grupo, selector buscable con alta al catálogo sin duplicados, inclusión/remoción opcional de personal administrativo, aviso automático de personal en licencia, forenses de turno y móviles con odómetro. |
| **Acceso Directo** | **Novedades y Avisos** | Mensajería operativa inter-delegaciones y avisos automáticos por traslados de personal. |
| **Acceso Directo** | **Casos Falta de Oficio** | Carga y seguimiento de actuaciones preliminares urgentes. |
| **Intervenciones y Siniestros** | **Intervenciones** | Registro separado de Labores Criminalísticas (LC) y Siniestros/Hechos Viales. Contadores/numeradores visibles y editables **solo con permiso específico**. Alta dinámica de dependencia solicitante y referencias (`Despiste, Vuelco`, entre otras). |
| **Intervenciones y Siniestros** | **Inspecciones Oculares** | Actuaciones periciales, correlativos y redacción asistida de *Labor Criminalística* (IA con fallback determinístico offline). |
| **Intervenciones y Siniestros** | **Accidentología** | Sincronización de hechos viales registrados, incluyendo siniestros con personal policial. |
| **Intervenciones y Siniestros** | **Causas c/ Personal Policial** | Seguimiento específico de hechos con efectivos involucrados. |
| **Intervenciones y Siniestros** | **Personas** | Registro de involucrados, testigos, denunciantes y examinados vinculados a casos. |
| **Intervenciones y Siniestros** | **Vehículos** | Registro de rodados vinculados a siniestros e inspecciones. |
| **Pericial y Judicial** | **Expedientes Judiciales** | Oficios, requerimientos judiciales, fiscalías, tareas y PPI. |
| **Pericial y Judicial** | **Informes Técnicos** | Dictámenes, oficios, responsables y estado de elevación. |
| **Pericial y Judicial** | **Forense Policial** | Médicos forenses de turno y cantidad de examinados. |
| **Pericial y Judicial** | **Licenciado** | Nómina y turnos de personal profesional. |
| **Pericial y Judicial** | **Control de Folios** | Series correlativas (`Memorandum`, `Nota V`, `Oficio J`, `Oficio V`, `Memorandum R`, `Radiograma`) con visibilidad controlada por perfil. |
| **Pericial y Judicial** | **Memos y Notas** | Emisión y seguimiento de documentos; `Memorandum R` restringido a perfiles `jefe` y `mayoria_judicial`. |
| **Personal y Guardia** | **Personal y Legajos** | Datos personales, estado civil, fecha de ingreso/antigüedad, obra social, credencial policial, **licencia de conducir multicategoría** (clases A, B, D, C, E/G con resumen y estado vigente/por vencer/vencida), **armamento provisto** (marca, modelo filtrado por marca, calibre y serie), **chaleco** (serie, talla y lote), **designación de firmantes oficiales** (`Director`, `Subdirector`, `Jefe`, `Segundo Jefe`, etc.) con filtro dedicado, cumpleaños y traslados inter-delegación. Modo *Solo Lista* cuando no se poseen permisos de detalle/edición. |
| **Personal y Guardia** | **Grupos** | Agrupaciones/guardias con permisos separados de detalle y edición vs. lista básica. |
| **Personal y Guardia** | **Licencia Policial** | Régimen Art. 7, 11, 15, 42, 47, saldos anuales y feriados (importación desde URL o imagen OCR). |
| **Personal y Guardia** | **Recargos Operativos** | Servicios extraordinarios y refuerzos de guardia. |
| **Logística y Patrimonio** | **Parque Automotor** | Móviles, kilometraje, reparaciones mecánicas y alertas de RTO / service. |
| **Logística y Patrimonio** | **Inventario y Cambio de Jefe** | Bienes patrimoniales, planilla manual PDF, importación y actas formales de entrega/recepción por cambio de jefatura. |
| **Logística y Patrimonio** | **Reparaciones y Mantenimiento** | Registro de obras, mantenimiento y mejoras edilicias de la dependencia. |
| **Logística y Patrimonio** | **Entrega de Elementos** | Registro de entregas de insumos/elementos a delegaciones u oficinas internas. |
| **Logística y Patrimonio** | **Elementos Disponibles** | Control de stock discriminado por categoría, sub-elementos, tallas (guantes, trajes biológicos, etc.), alcohol líquido/gel, lotes y fechas de vencimiento. |
| **Charlas y Academias** | **Charlas y Prevención** | Agenda y registro de charlas comunitarias. |
| **Charlas y Academias** | **Charlas de Academia** | Capacitaciones internas, disertantes e informes. |
| **Administración y Sistema** | **Gestión de Usuarios y Roles** | Creación de cuentas y roles personalizados con permisos organizados por solapas, visibilidad granular de secciones de configuración, permisos independientes de Personal/Grupos y contadores, cambio de contraseña y gestión de 2FA. |
| **Administración y Sistema** | **Configuración & Membrete** | 9 pestañas: Backups, Importar Excel/Word, Datos por Período, Delegaciones (solo Superusuario), Membrete Oficial, Catálogos Dinámicos (incl. categorías/elementos de stock), Numeradores, Módulos/Submódulos y RTO/Service. |
| **Administración y Sistema** | **Auditoría del Sistema** | Registro de eventos críticos con `integrityHash` SHA-256 (exclusivo de Superusuario). |

### 2.4 Emisión de Documentos PDF y Confirmación de Firmante
- Todas las exportaciones PDF se centralizan mediante `pdfExportBus` → `PdfPreviewModal`.
- Permite elegir orientación (vertical/horizontal), tamaño de hoja, previsualizar el documento antes de descargar/imprimir e incluir gráficos de resumen.
- **Confirmación de firmante**: obtiene los efectivos marcados como `esFirmante` (priorizando la delegación del reporte):
  - Si hay **1 firmante**, se selecciona automáticamente.
  - Si hay **más de 1 firmante**, el sistema bloquea la descarga/impresión hasta que el usuario elija quién firma (o seleccione *Firma genérica*), regenerando la vista previa al instante con cargo, jerarquía, nombre completo y DNI.
- En fichas de legajo individual y nóminas de personal firma la autoridad / personal a cargo, no el efectivo consultado.

### 2.5 Importación, Respaldos y Cierre de Datos
- **Importador de Excel/CSV/Word (`ImportarDocumentosPanel`)**: soporta `.xlsx`, `.xls`, `.csv`, `.docx` y `.txt`, con selector de delegación destino y mapeo ampliado para todos los campos de personal (incluyendo estado civil, fecha de ingreso, licencia y vencimiento, obra social, credencial, armamento completo y chaleco con lote).
- **Respaldos (`backupService`)**:
  - Exportación **JSON** o **ZIP** general o selectiva por módulos/delegación.
  - Verificación de integridad **SHA-256** y cifrado opcional **AES-256-GCM**.
  - Opción de copia automática programada cada `X` días en la interfaz de Configuración.
- **Depuración por Período**: permite exportar o eliminar registros operativos dentro de un rango de fechas, manteniendo cuentas, delegaciones y auditoría.

---

## 3. Arquitectura Técnica y API Principal

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Dexie 4 (`SisPolDB`, versión 18).
- **Backend (`server.ts`)**: Express 5 sirviendo la API REST bajo `/api/*` y el bundle estático de Vite/dist.
- **Principales grupos de endpoints**:
  - **Autenticación y 2FA**: `/api/auth/login`, `/api/auth/2fa/verify-login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/change-password`, `/api/auth/2fa/{setup,enable,disable}`, `/api/auth/2fa/trusted-devices/*`, `/api/auth/admin-change-password/:userId`, `/api/auth/2fa/admin-{setup,enable,reset}/:userId`.
  - **Datos y sincronización**: `/api/data`, `/api/data/status`, `/api/data/item` (POST / DELETE), `/api/data/sync`, `/api/data/restore`, `/api/data/delete-period`, `/api/data/wipe`.
  - **Auditoría**: `/api/audit` (GET / POST), `/api/audit/purge`.
  - **Servicios asistidos y salud**: `/api/gemini/generate-labor`, `/api/feriados/import-url`, `/api/feriados/import-image`, `/api/health`.
- **Seguridad adicional en servidor**: CSRF (`Origin`/`Referer` + `X-Requested-With`), CSP y cabeceras HTTP de endurecimiento, protección SSRF al consultar URLs externas, rate-limiting en memoria (tope de 5.000 entradas por mapa) y validación anti-escalada de privilegios al editar roles/usuarios.

---

## 4. Limitaciones Actuales y Consideraciones Técnicas

Estas limitaciones están verificadas directamente contra el código actual del proyecto:

1. **Persistencia central en archivo JSON plano (`data/sispol_database.json`)**:
   - No utiliza un motor de base de datos relacional (PostgreSQL, MySQL o SQLite). Aunque implementa `withDbWriteLock` y escritura atómica con HMAC-SHA256, el crecimiento elevado de registros (especialmente imágenes base64 en membretes, inspecciones o grandes historiales) aumenta el uso de RAM y el tiempo de serialización en cada escritura.
   - No admite escalado horizontal multi-instancia (múltiples nodos escribiendo al mismo archivo).
2. **Colección `elementosDisponibles` pendiente de sincronización en servidor**:
   - El módulo *Elementos Disponibles* está implementado en **Dexie (`SisPolDB` v18)** en el navegador y en el catálogo de backups cliente, pero **aún no forma parte de `SispolDatabase` en `server/dbManager.ts` ni de `ALLOWED_COLLECTIONS` en `server/security.ts`**.
   - **Impacto**: el stock de *Elementos Disponibles* se guarda localmente en el navegador del equipo y todavía no se replica automáticamente entre distintos dispositivos/usuarios vía `/api/data/*`.
3. **Backup automático programado ejecutado en navegador**:
   - La programación de backup cada `X` días depende de la configuración del cliente; no existe un cron/scheduler nativo del sistema operativo integrado en `server.ts` para ejecutar copias silenciosas en disco cuando nadie tiene abierta la app. (En producción Linux se recomienda complementar con `cron` sobre `data/sispol_database.json` y `data/.session_secret`.)
4. **Rate-limiting almacenado en memoria del proceso**:
   - Los contadores de intentos fallidos de login y límites de API viven en memoria (`Map`); si el servidor se reinicia, los bloqueos temporales se limpian.
5. **Restricciones del modo Offline (PWA)**:
   - Los usuarios con **2FA (Google Authenticator)** activo no pueden iniciar sesión sin conexión al servidor.
   - Los cambios creados offline requieren sincronización posterior y no cuentan con resolución avanzada de conflictos (CRDT); prevalece el estado más reciente enviado al servidor.
6. **Dependencia de clave API externa para funciones asistidas**:
   - La redacción asistida de *Labor Criminalística* (`gemini-3.8-flash`) y la importación OCR/URL de feriados (`gemini-4-hydrogen`) requieren conectividad externa y `GEMINI_API_KEY` configurada en el servidor. Sin ellas, la *Labor Criminalística* usa un generador determinístico offline y los feriados deben cargarse manualmente.
7. **Dependencia de `.session_secret` / `SESSION_SECRET` para abrir la base**:
   - Si se pierde `data/.session_secret` o cambia `SESSION_SECRET`, el servidor **aborta el arranque** al detectar fallo de integridad HMAC-SHA256 en `sispol_database.json`.
8. **Recuperación de Superusuario sin canal de correo**:
   - Si se olvida la contraseña (o se pierde el dispositivo 2FA) del único Superusuario, es obligatorio contar con acceso SSH/consola al servidor para ejecutar `npm run reset-superadmin`.
9. **Importación de documentos Word (`.docx`) y planillas**:
   - La extracción depende de la estructura de tablas/texto del archivo subido; documentos escaneados como imagen o tablas anidadas complejas pueden requerir revisión manual en la vista previa antes de confirmar la carga.
   - El formato binario antiguo `.doc` no está soportado directamente (debe convertirse a `.docx`, `.xlsx`, `.csv` o `.txt`).
10. **Cálculo de personal administrativo en Guardia**:
    - La detección automática para el filtro *"Incluir administrativos"* se basa en palabras clave de sección/destino/observaciones (`administrativ`, `secretari`, `mayoria`, `despacho`, `mesa de entrada`, `oficina`); si un efectivo administrativo no contiene esos términos en su legajo, debe agregarse activando *"¿Agregar efectivo de otro grupo?"*.
11. **Pruebas automatizadas**:
    - Actualmente el proyecto valida compilación (`npm run build`) y tipado estático (`npm run lint`), pero no cuenta con una suite automatizada de pruebas unitarias o E2E (ej. Vitest/Playwright).

---

## 5. Recomendaciones Prioritarias

1. **Incorporar `elementosDisponibles` al backend** (`server/dbManager.ts` y `server/security.ts` en `ALLOWED_COLLECTIONS`, `DELEGATION_SCOPED_COLLECTIONS` y `COLLECTION_REQUIRED_MODULES`) para garantizar sincronización multi-usuario y persistencia centralizada.
2. **Planificar migración a base de datos relacional (PostgreSQL / SQLite)** si el volumen histórico o la concurrencia de múltiples delegaciones crece de forma sostenida.
3. **Configurar respaldo automático a nivel de servidor (`cron`)** que empaquete juntos `data/sispol_database.json` y `data/.session_secret` fuera del equipo principal.
4. **Mantener al menos un segundo usuario de respaldo con rol administrativo o resguardar los códigos de respaldo 2FA** en un lugar físico seguro para evitar depender únicamente del CLI de recuperación.
5. **Agregar un campo explícito booleano `esAdministrativo` en el legajo del personal** si se desea una clasificación 100% determinística para guardias.
6. **Añadir suite de pruebas automatizadas** enfocadas en RBAC, aislamiento por delegación, sincronización de backups y generación de numeradores.
