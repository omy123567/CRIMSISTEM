# Informe Integral del Sistema — Sis.Pol. / CRIMSISTEM

**Fecha de actualización:** 29 de diciembre de 2026  
**Sistema:** Sis.Pol. — Sistema de Gestión Policial y Operativa (`CRIMSISTEM`)  
**Ámbito institucional:** Dirección General de Policía Científica — Policía de la Provincia de Formosa

---

## 1. Resumen Ejecutivo

Sis.Pol. es una aplicación web progresiva (**PWA**) de arquitectura cliente-servidor orientada a la gestión operativa, pericial, judicial, patrimonial y administrativa de delegaciones policiales. Combina operación **offline-first** en el navegador (**Dexie / IndexedDB v18**) con persistencia centralizada en el servidor (**Express 5 + archivo JSON firmado con HMAC-SHA256**), autenticación reforzada (**scrypt + JWT + Google Authenticator 2FA**), aislamiento multi-delegación, motor centralizado de reportes en **PDF** con confirmación de firmante, importación masiva desde **Excel/CSV/Word**, respaldos cifrados y asistencia puntual mediante API de servidor.

---

## 2. Recorrido Funcional: Desde el Login hasta el Cierre

### 2.1 Acceso y Autenticación (`LoginView`)
1. **Ingreso por credenciales (`POST /api/auth/login`)**:
   - Acepta usuario o correo institucional y contraseña.
   - Verifica en el servidor contra `passwordHash` generado con `scrypt` + salt aleatorio de 16 bytes usando comparación en tiempo constante (`timingSafeEqual`).
   - Política de contraseña: mínimo 8 caracteres, al menos una mayúscula, una minúscula y un número (máximo 128).
   - Protección anti-fuerza bruta: máximo **5 intentos fallidos** en una ventana de **15 minutos**, con bloqueo temporal de **15 minutos**.
2. **Segundo Factor — Google Authenticator (`TwoFactorModal` / `POST /api/auth/2fa/verify-login`)**:
   - Si la cuenta tiene 2FA activo, el servidor devuelve un token pendiente temporal (`purpose: '2fa_pending'`, validez de **5 minutos**).
   - Admite códigos TOTP de 6 dígitos o códigos de respaldo de un solo uso (almacenados con hash SHA-256).
   - Permite registrar el equipo como **dispositivo de confianza**, válido con expiración por inactividad de **7 días**.
3. **Respaldo de Inicio de Sesión Offline (PWA)**:
   - Si el servidor central no está accesible (`offline`), valida localmente contra `offlineVerifier`.
   - **Restricción de seguridad**: las cuentas con **2FA activo no pueden iniciar sesión en modo offline**; requieren conexión con el servidor.
4. **Sesión, Cookies y Revocación**:
   - Emite JWT (`HS256`, TTL **8 horas**, orientado a turno de guardia) en cookie `HttpOnly` (`SameSite=Lax` o `SameSite=None; Secure; Partitioned` bajo HTTPS en producción).
   - Revocación inmediata mediante incremento de `tokenVersion` al cerrar sesión, cambiar contraseña o restablecer 2FA.
5. **Recuperación de Superusuario**:
   - No existe recuperación por correo electrónico ni reseteo sin privilegios.
   - El restablecimiento (o creación inicial si no hay cuentas) se realiza exclusivamente desde consola del servidor con: `npm run reset-superadmin`, con registro en auditoría.

### 2.2 Navegación y Comportamiento Transversal
- **Barra superior**: selector de delegación activa (según permisos), fecha/hora actual, centro de notificaciones/novedades y menú de usuario (cambio de contraseña, 2FA, dispositivos de confianza y cierre de sesión).
- **Menú lateral dinámico**: organizado en **4 accesos directos** y **6 carpetas desplegables** (personalizable desde *Configuración → Módulos y Submódulos*). Los módulos sin permiso y las carpetas vacías se ocultan automáticamente.
- **Paginación uniforme**: visualización configurable de **20, 50 o 100** registros por ventana en los módulos.
- **Buscadores integrados (`SearchableSelect`)**: búsqueda tolerante a mayúsculas y tildes, con opción de agregar nuevos valores a catálogos dinámicos evitando duplicados normalizados.
- **Motor PDF centralizado (`pdfExportBus` → `PdfPreviewModal`)**:
  - Permite elegir orientación (vertical/horizontal), tamaño de papel, vista previa e inclusión de gráficos de resumen.
  - **Confirmación de firmante**: toma el personal marcado con `esFirmante = true` (priorizando la delegación del documento). Si hay **1 firmante**, se selecciona automáticamente; si hay **más de 1**, bloquea la descarga e impresión hasta que el usuario elija quién firma (o seleccione *Firma genérica*).
  - En fichas individuales de legajo y nóminas de personal firma la autoridad / personal a cargo, no el efectivo consultado.
- **Componentes transversales adicionales**: alertas de cumpleaños en Personal, notificaciones en tiempo real dentro de la sesión, programador de backups en cliente y modales de seguridad de cuenta (cambio de contraseña y 2FA).

---

## 3. Catálogo Completo de Módulos (30 módulos)

### A. Accesos Directos (fuera de carpetas)
1. **Dashboard Ejecutivo (`dashboard`)**  
   Indicadores operativos (KPIs), gráficos (`recharts`), filtros temporales y exportación de reportes ejecutivos y generales por delegación en PDF.
2. **Parte de Novedades (`guardias`)**  
   Apertura y cierre de turnos por delegación y grupo: fecha/hora de inicio y fin, nómina del grupo con **funciones en blanco** (selector buscable con guardado en catálogo sin duplicados), inclusión o quita opcional de personal administrativo, alertas de efectivos de licencia, médicos forenses de turno (opcional) y móviles afectados con odómetro.
3. **Novedades y Avisos (`novedades-delegaciones`)**  
   Mensajería operativa entre delegaciones (incluye avisos automáticos por traslados de personal), con adjuntos, confirmación de lectura por usuario y clasificación por prioridad.
4. **Casos Falta de Oficio (`falta-oficio`)**  
   Registro y seguimiento de requerimientos o urgencias preliminares pendientes de oficio judicial formal.

### B. Carpeta: Intervenciones y Siniestros
5. **Intervenciones (`intervenciones`)**  
   Registro separado de **Labores Criminalísticas (LC)** y **Siniestros / Hechos Viales**. Incluye contadores/numeradores oficiales (visibles y editables **solo** con permiso `puedeResetearContadores`), alta dinámica de dependencia solicitante y referencias (`Despiste, Vuelco`, etc.) y vinculación con Accidentología, Personas y Vehículos.
6. **Inspecciones Oculares (`inspecciones`)**  
   Actuaciones criminalísticas (I.O.) con correlativo propio, confirmación de cantidad de fotografías (`puedeConfirmarFotografias`) y redacción asistida de *Labor Criminalística* vía proxy IA en servidor (`gemini-3.8-flash`) con fallback determinístico offline.
7. **Accidentología (`accidentologia`)**  
   Consolidación y seguimiento de siniestros viales (colisiones, despistes, vuelcos, atropellos, etc.), incluidos hechos con personal policial involucrado.
8. **Causas c/ Personal Policial (`causas-policiales`)**  
   Seguimiento específico de hechos o causas judiciales/administrativas con efectivos policiales involucrados.
9. **Personas (`personas`)**  
   Padrón de involucrados (denunciantes, víctimas, testigos, imputados, conductores, acompañantes, aprehendidos, examinados forenses) vinculados a intervenciones.
10. **Vehículos (`vehiculos`)**  
    Registro de rodados intervinientes en siniestros viales e inspecciones oculares.

### C. Carpeta: Área Pericial y Judicial
11. **Expedientes Judiciales (`expedientes`)**  
    Oficios, requerimientos judiciales, fiscalías/juzgados, tareas pendientes, PPI y estado de entrega.
12. **Informes Técnicos (`informes-tecnicos`)**  
    Dictámenes técnicos, oficios, carátula, juzgado, profesional a cargo y estado de elevación.
13. **Forense Policial (`forense`)**  
    Médicos forenses de turno y registro de personas examinadas.
14. **Licenciado (`licenciados`)**  
    Gestión de turnos y actuaciones de personal profesional.
15. **Control de Folios (`numerario`)**  
    Series correlativas de documentos oficiales. Las 6 series base son: **Memorandum**, **Nota V**, **Oficio J**, **Oficio V**, **Memorandum R** *(restringido a perfiles `jefe` y `mayoria_judicial`)* y **Radiograma**.
16. **Memos y Notas (`memos-notas`)**  
    Emisión, seguimiento y archivo de memorándums, notas, oficios y anexos con visibilidad granular por perfil de folio, ocultamiento por usuario (`ocultoParaUsuariosIds`) y tipos ocultos (`tiposMemosOcultos`).

### D. Carpeta: Personal y Guardia
17. **Personal y Legajos (`personal`)**  
    Legajos completos: datos personales, estado civil, fecha de ingreso y antigüedad automática, obra social, credencial policial, **licencia de conducir multicategoría** (clases A, B, D, C y E/G con resumen y estado vigente/por vencer/vencida), **armamento provisto** (selectores de marca, modelo filtrado por marca, calibre y serie), **chaleco** (serie, talla y lote), **designación de firmantes oficiales** (`Director`, `Subdirector`, `Jefe`, `Segundo Jefe`, etc.) con filtro dedicado, cumpleaños y traslados inter-delegación.  
    - *Sin permisos de detalle/edición*, el usuario ve únicamente **Modo Solo Lista** (sin DNI, armamento, chalecos, legajos ni edición).
18. **Grupos (`grupos`)**  
    Secciones o grupos de guardia y sus integrantes. Sin permisos de detalle/edición, muestra únicamente listado básico.
19. **Licencia Policial (`licencias`)**  
    Régimen de licencias (Art. 7, 11, 15, 42, 47), saldos anuales, interrupciones y calendario de feriados (importable desde URL o imagen OCR vía servidor con `gemini-4-hydrogen`).
20. **Recargos Operativos (`recargos`)**  
    Servicios extraordinarios, refuerzos y operativos especiales (con permiso específico para recargar a otras delegaciones).

### E. Carpeta: Logística y Patrimonio
21. **Parque Automotor (`moviles`)**  
    Control de flota policial, estado operativo, odómetro, reparaciones mecánicas y alertas configurables de **RTO** y **service** por kilometraje.
22. **Inventario y Cambio de Jefe (`inventario`)**  
    Bienes patrimoniales de la dependencia, planilla manual PDF, importación y confección de **Actas de Cambio de Jefe** (entrega y recepción formal de jefatura).
23. **Reparaciones y Mantenimiento (`reparaciones-dependencia`)**  
    Reparaciones, mantenimiento y mejoras edilicias de la dependencia.
24. **Entrega de Elementos (`entregas-elementos`)**  
    Registro de provisión de insumos y elementos a delegaciones u oficinas internas (por defecto habilitado a Dirección General o mediante `puedeEntregarElementos`), con descuento/reposición automática en el stock de *Elementos Disponibles*.
25. **Elementos Disponibles (`elementos-disponibles`)**  
    Control de stock discriminado por categoría, elemento/subtipo, tallas (guantes, trajes biológicos, etc.), alcohol líquido/gel, lotes y vencimientos. **Persistido y sincronizado en el servidor central** con aislamiento por delegación.

### F. Carpeta: Charlas y Academias
26. **Charlas y Prevención (`charlas-prevencion`)**  
    Agenda y registro de charlas de prevención comunitaria, localidad, disertante y estado.
27. **Charlas de Academia (`charlas-academia`)**  
    Capacitaciones internas, temas, disertantes e informes.

### G. Carpeta: Administración y Sistema
28. **Gestión de Usuarios (`usuarios`)**  
    Alta, edición y administración de cuentas, roles personalizados, permisos por solapas, visibilidad de secciones de Configuración, contraseñas y segundo factor (2FA).
29. **Configuración & Membrete (`config`)**  
    Organizado en **9 secciones** asignables individualmente (`configSeccionesPermitidas`):
    - **Respaldos / Backup**: descarga simple JSON/ZIP (SHA-256 y cifrado AES-256-GCM opcional) y copia automática programada cada `X` días.
    - **Importar Excel / Word**: carga masiva desde `.xlsx`, `.xls`, `.csv`, `.docx` y `.txt` eligiendo delegación destino (campos completos de Personal, Elementos Disponibles e Inventario).
    - **Datos por Período**: exportación y depuración filtrada por rango de fechas (preserva cuentas, delegaciones y auditoría).
    - **Delegaciones Policiales** *(exclusivo Superusuario)*: alta/edición de delegaciones y designación de una como **Principal**.
    - **Membrete Oficial**: logos, líneas institucionales, siglas y pie de página para PDFs.
    - **Catálogos Dinámicos**: jerarquías, juzgados, vías, dependencias, funciones de guardia, referencias/causas y categorías/elementos de stock (con validación antiduplicados normalizada).
    - **Numeradores**: correlativos anuales de Criminalística (LC), Accidentología e I.O.
    - **Módulos y Submódulos**: orden, carpetas, nombres y visibilidad del menú lateral.
    - **RTO & Servis Móviles**: alertas preventivas de vencimiento RTO y frecuencia de service.
30. **Auditoría del Sistema (`auditoria`)**  
    Registro cronológico de eventos críticos sellado con `integrityHash` SHA-256. **Exclusivo de Superusuario** tanto en UI como en `/api/audit`.

---

## 4. Prioridades y Perfiles de Acceso Documental

### A. Novedades y Avisos Inter-Delegaciones (`PrioridadNovedad`)
- **`Urgente`**: Máxima prioridad visual; indica atención inmediata y se computa en indicadores críticos.
- **`Alta`**: Prioridad elevada; se agrupa con `Urgente` en KPIs y reportes PDF de *Urgentes / Alta*.
- **`Normal`**: Prioridad estándar por defecto para comunicaciones habituales.
- **`Informativa`**: Avisos generales o circulares sin acción urgente requerida.

### B. Memos y Notas (`MemoNota.prioridad`)
- **`Normal`**: Tramitación ordinaria.
- **`Urgente`**: Requerimiento de respuesta o despacho prioritario.
- **`Reservado`**: Circulación restringida (combinado con reglas de visibilidad por perfil de folio).

### C. Urgencias Operativas y Alertas Preventivas
- **Casos Falta de Oficio**: Actuaciones clasificadas como requerimientos urgentes preliminares.
- **Alertas automáticas**: vencimiento o proximidad de **RTO / service** (Parque Automotor), **licencias de conducir** (Personal) y **personal de licencia vigente** (Parte de Guardia).

### D. Perfiles de Visibilidad de Folios (`PerfilAccesoFolio`)
- **`comun`**: Acceso únicamente a series y documentos públicos/comunes.
- **`mayoria_judicial`**: Acceso adicional a series judiciales/reservadas autorizadas (ej. `Memorandum R`).
- **`jefe`**: Acceso a series de jefatura y reservadas (ej. `Memorandum R`).

---

## 5. Roles del Sistema (11 roles predeterminados)

Los roles marcados como *Sistema* están protegidos contra eliminación accidental. Además, es posible crear roles personalizados.

| Rol | Tipo | Descripción y Alcance Principal |
| :--- | :--- | :--- |
| **Superusuario** | Sistema | Control absoluto sobre los 30 módulos, todas las delegaciones, `Delegaciones Policiales`, `Auditoría` y todos los privilegios especiales (contadores, usuarios, contraseñas y 2FA de terceros). El sistema impide desactivar o degradar al último Superusuario activo. |
| **Administrador** | Sistema | Gestión departamental amplia, usuarios dentro de su ámbito, estructura de módulos y detalle/edición de Personal y Grupos. Por defecto **no** resetea contadores, **no** cambia contraseñas/2FA de otros y **no** accede a `Auditoría` ni `Delegaciones Policiales`. Solo Superusuario crea/edita cuentas de Administrador. |
| **Jefe** | Sistema | Supervisión de delegación, expedientes, licencias, folios, memos/notas (perfil `jefe`, ve `Memorandum R`), inventario y emisión de novedades. Sin borrado, sin gestión de usuarios, sin otras delegaciones ni contadores. |
| **Mayoría / Judicial** | Sistema | Oficios, expedientes, falta de oficio, inspecciones, intervenciones, causas policiales, personas, vehículos, forense, informes técnicos, folios, memos/notas (perfil `mayoria_judicial`, ve `Memorandum R`), inventario, entregas y novedades. Sin borrado ni contadores. |
| **Oficial de Servicio / Perito** | Base editable | Guardias, inspecciones, intervenciones, causas policiales, accidentología, expedientes, falta de oficio, personas, vehículos, forense, licenciados, informes técnicos y numerario. Crea, modifica actuaciones cargadas y confirma fotografías; sin borrado ni administración. |
| **Operador de Guardia** | Sistema | Carga de novedades del turno, inspecciones, intervenciones, personas, vehículos, accidentología, expedientes y falta de oficio. Puede crear y exportar PDF; por defecto no edita, no elimina ni exporta CSV. |
| **Instructor Judicial / Sumariante** | Base editable | Expedientes, falta de oficio, inspecciones, causas policiales, personas, vehículos, informes técnicos y numerario. Crea, edita y exporta PDF/CSV; sin borrado ni edición de actuaciones cerradas por otros. |
| **Auditor de Gestión** | Base editable | Consulta de solo lectura (sin crear, editar ni eliminar), con visión de otras delegaciones y exportación PDF/CSV. *(El servidor restringe `Auditoría` solo a Superusuario.)* |
| **Oficial de Guardia** | Sistema | Guardias, inspecciones, intervenciones, móviles, recargos, personas, vehículos, accidentología, forense, licenciados, novedades, charlas y reparaciones. Crea, modifica actuaciones cargadas y confirma fotografías; sin borrado. |
| **Carga / Editor** | Sistema | Registro y edición de actuaciones, expedientes, falta de oficio, intervenciones, accidentología, informes técnicos, personas, vehículos, novedades y charlas. Exporta PDF y confirma fotografías; no elimina ni exporta CSV. |
| **Solo Lectura (Auditor / Consulta)** | Sistema | Consulta estricta (`esSoloLectura`): no crea, no edita, no elimina, no resetea contadores y no emite novedades. Permite consultar y exportar PDF/CSV. *(El servidor restringe `Auditoría` solo a Superusuario.)* |

---

## 6. Usuarios y Permisos Granulares (`UsuarioSistema`)

### A. Identidad y Seguridad de la Cuenta
- Datos básicos: `apellidoYNombre`, `email`, `username`, `dni`, `activo`, `debeCambiarPassword`, `ultimoAcceso`.
- Credenciales: `passwordHash` (`scrypt` + salt en servidor; nunca expuesto al cliente) y `offlineVerifier` (local para PWA offline sin 2FA).
- 2FA: `totpEnabled`, `totpSecret`, `totpBackupCodesHashes` y `trustedDevices` (expiración a los 7 días de inactividad).

### B. Ámbito Multi-Delegación
- `delegacionId`: delegación primaria asignada.
- `puedeVerOtrasDelegaciones`: habilita conmutar entre delegaciones.
- `delegacionesPermitidas`: lista explícita de IDs de delegaciones adicionales autorizadas.

### C. Permisos Granulares (`AccionesRol` / `accionesPersonalizadas`)
- **CRUD**: `puedeVer`, `puedeCrear`, `puedeModificar`, `puedeEliminar`.
- **Exportación**: `puedeExportarPdf`, `puedeExportarCsv`.
- **Personal y Grupos (Solo Lista vs. Detalle/Edición)**: `puedeVerDetallePersonal`, `puedeEditarPersonal`, `puedeVerDetalleGrupos`, `puedeEditarGrupos`.
- **Especiales / Operativos**:
  - `puedeResetearContadores`: único permiso que **muestra y habilita** contadores/numeradores oficiales (LC, SV, IO); sin él permanecen ocultos.
  - `puedeModificarActuacionesCargadas`: editar partes, inspecciones o intervenciones ya cargadas/cerradas.
  - `puedeConfirmarFotografias`: validar/confirmar cantidad de fotos en Inspecciones Oculares.
  - `puedeRecargarOtrasDelegaciones`: asignar recargos a delegaciones ajenas.
  - `puedeEntregarElementos`: emitir entregas de insumos (por defecto exclusivo de Dirección General).
  - `puedeEmitirNovedades`: emitir avisos inter-delegaciones.
- **Administración y Seguridad de Cuentas**: `puedeAdministrarModulos`, `puedeGestionarUsuarios`, `puedeCambiarPasswordOtros`, `puedeGestionar2faOtros`.
- **Documentales**: `perfilFolio` (`comun` | `mayoria_judicial` | `jefe`) y `tiposMemosOcultos`.
- **Firmantes oficiales**: atributo del legajo en *Personal y Legajos* (`esFirmante`, `cargoFirmante`), independiente de los permisos de usuario.

### D. Reglas de Seguridad Aplicadas
- Un gestor de usuarios **no** puede escalar sus propios roles, delegaciones, módulos ni permisos.
- Solo un **Superusuario** puede crear, editar, cambiar clave o resetear 2FA de otro Superusuario o Administrador.
- Protección del **último Superusuario activo**.
- No existen contraseñas hardcodeadas ni usuarios demo precargados en código; el acceso inicial se configura vía `.env` (`INITIAL_ADMIN_USER` / `INITIAL_ADMIN_PASSWORD`) o `npm run reset-superadmin`.

---

## 7. Arquitectura Técnica y APIs del Servidor

- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS 4, Dexie 4 (`SisPolDB` v18).
- **Backend (`server.ts`)**: Express 5 sirviendo la API REST y los archivos estáticos.
- **Persistencia (`server/dbManager.ts`)**: `data/sispol_database.json` con `withDbWriteLock`, escritura atómica, permisos `700`/`600` y firma **HMAC-SHA256**. Incluye las **33 colecciones** operativas y de sistema, entre ellas **`elementosDisponibles`** (ya sincronizada con aislamiento por delegación).
- **Principales endpoints**:
  - **Autenticación y 2FA**: `/api/auth/login`, `/api/auth/2fa/verify-login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/change-password`, `/api/auth/2fa/{setup,enable,disable}`, `/api/auth/2fa/trusted-devices/*`, `/api/auth/admin-change-password/:userId`, `/api/auth/2fa/admin-{setup,enable,reset}/:userId`.
  - **Datos y sincronización**: `/api/data`, `/api/data/status`, `/api/data/item` (POST / DELETE), `/api/data/sync`, `/api/data/restore`, `/api/data/delete-period`, `/api/data/wipe`.
  - **Auditoría**: `/api/audit` (GET / POST), `/api/audit/purge`.
  - **Servicios asistidos y salud**: `/api/gemini/generate-labor`, `/api/feriados/import-url`, `/api/feriados/import-image`, `/api/health`.
- **Protecciones web**: CSRF (`Origin`/`Referer` + `X-Requested-With: SisPol-Client`), CSP y cabeceras HTTP de endurecimiento, mitigación SSRF al importar URLs y rate-limiting en memoria.

---

## 8. Limitaciones Actuales y Pendientes Menores

1. **Persistencia central en archivo JSON plano (`data/sispol_database.json`)**:
   - No utiliza un motor relacional (PostgreSQL, MySQL o SQLite). El crecimiento elevado de datos o imágenes base64 incrementa consumo de RAM y tiempo de serialización, y no permite escalado horizontal multi-instancia.
2. **Inconsistencias menores en `DEFAULT_ROLES`**:
   - Los roles base en `src/db/database.ts` aún no incluyen `'elementos-disponibles'` explícitamente en su arreglo inicial `modulosPermitidos` (se agrega por migración o asignación manual desde *Gestión de Usuarios*).
   - Los roles base *Auditor de Gestión* y *Solo Lectura* listan `'auditoria'` en `modulosPermitidos`, pero tanto el cliente como el servidor restringen auditoría exclusivamente al rol **`superusuario`**.
3. **Backup automático programado ejecutado en navegador**:
   - La programación cada `X` días opera desde la interfaz cliente; no existe un `cron` nativo dentro de `server.ts`. En servidores Linux se recomienda respaldar periódicamente `data/sispol_database.json` junto con `data/.session_secret`.
4. **Rate-limiting en memoria**:
   - Los bloqueos temporales de login/API se reinician si se reinicia el proceso Node.
5. **Restricciones del modo Offline (PWA)**:
   - Usuarios con **2FA** activo requieren conexión al servidor para iniciar sesión.
   - Sin resolución avanzada de conflictos (CRDT): prevalece el último estado sincronizado.
6. **Dependencia de clave API externa para funciones asistidas**:
   - Requieren conectividad y `GEMINI_API_KEY` en el servidor (`gemini-3.8-flash` para Labor Criminalística y `gemini-4-hydrogen` para OCR/URL de feriados). Sin clave, Labor Criminalística usa fallback determinístico offline y los feriados se cargan manualmente.
7. **Dependencia de `data/.session_secret` / `SESSION_SECRET`**:
   - Si se pierde o cambia el secreto, el servidor aborta el arranque al fallar la verificación HMAC-SHA256 de la base de datos.
8. **Recuperación de Superusuario sin correo**:
   - Ante pérdida de clave o dispositivo 2FA del único Superusuario, se requiere acceso SSH/consola al servidor para ejecutar `npm run reset-superadmin`.
9. **Importación de documentos Word y planillas**:
   - No soporta el formato binario antiguo `.doc` (solo `.docx`, `.xlsx`, `.xls`, `.csv`, `.txt`). Documentos escaneados como imagen o tablas complejas requieren revisión manual en vista previa.
10. **Detección de personal administrativo en Guardia**:
    - El filtro *"Incluir administrativos"* identifica efectivos por palabras clave (`administrativ`, `secretari`, `mayoria`, `despacho`, `mesa de entrada`, `oficina`); quienes no contengan esos términos pueden agregarse activando *"¿Agregar efectivo de otro grupo?"*.
11. **Pruebas automatizadas**:
    - Se validan compilación (`npm run build`) y tipado (`npm run lint`), pero aún no hay suite automatizada de tests unitarios/E2E.

---

## 9. Recomendaciones Prioritarias

1. **Alinear `DEFAULT_ROLES`**: incluir `'elementos-disponibles'` donde corresponda y quitar `'auditoria'` de *Auditor de Gestión* / *Solo Lectura* para reflejar la regla real del servidor.
2. **Planificar migración a base relacional (PostgreSQL o SQLite)** si crece el volumen histórico o la concurrencia entre delegaciones.
3. **Configurar respaldo automático por `cron` en el servidor**, guardando juntos `data/sispol_database.json` y `data/.session_secret` fuera del equipo principal.
4. **Resguardar códigos de respaldo 2FA** del Superusuario (y considerar un segundo Superusuario de contingencia).
5. **Agregar un campo booleano `esAdministrativo`** en *Personal y Legajos* para clasificación exacta en Guardias.
6. **Incorporar pruebas automatizadas** para RBAC, aislamiento por delegación, backups y numeradores.
