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
- **Barra superior (`Navbar`)**: selector de delegación activa (según permisos), fecha/hora actual, centro de notificaciones/novedades, botón de instalación PWA y menú de usuario (cambio de contraseña, 2FA, dispositivos de confianza y cierre de sesión).
- **Menú lateral dinámico (`Sidebar`)**: organizado en **4 accesos directos** y **6 carpetas desplegables** (personalizable desde *Configuración → Módulos y Submódulos*). Los módulos sin permiso y las carpetas vacías se ocultan automáticamente.
- **Paginación uniforme (`PaginationBar`)**: visualización configurable de **20, 50 o 100** registros por página en los módulos.
- **Buscadores integrados (`SearchableSelect`)**: búsqueda tolerante a mayúsculas y tildes, con opción de agregar nuevos valores a catálogos dinámicos evitando duplicados normalizados.
- **Filtros plegables (`CollapsibleFilterBar`)**: búsqueda combinada, contador de filtros activos y limpieza rápida.
- **Paneles estadísticos (`ModuleStatsPanel`)**: KPIs y gráficos interactivos (`recharts`) reutilizables con exportación PDF.
- **Editor de imágenes y vista previa de adjuntos (`ImageEditorModal`, `FilePreviewModal`)**: previsualización de archivos e imágenes adjuntas dentro del sistema sin salir de la pantalla.
- **Motor PDF centralizado (`pdfExportBus` → `PdfPreviewModal`)**:
  - Permite elegir orientación (vertical/horizontal), tamaño de papel (`A4`, `Oficio`, `Legal`, `Letter`), vista previa en canvas e inclusión de gráficos de resumen.
  - **Confirmación de firmante**: toma el personal marcado con `esFirmante = true` (priorizando la delegación del documento). Si hay **1 firmante**, se selecciona automáticamente; si hay **más de 1**, bloquea la descarga e impresión hasta que el usuario elija quién firma (o seleccione *Firma genérica*).
  - En fichas individuales de legajo y nóminas de personal firma la autoridad / personal a cargo, no el efectivo consultado.

---

## 3. Explicación Detallada de Todos los Módulos del Sistema (30 módulos)

A continuación se detalla cada uno de los **30 módulos** agrupados exactamente como aparecen en el menú lateral: **4 accesos directos** y **6 carpetas**.

---

### Grupo A — Accesos Directos (fuera de carpetas)

#### 1. Dashboard Ejecutivo (`dashboard`)
- **Para qué sirve**: ofrece una vista ejecutiva consolidada del estado operativo y administrativo de la delegación activa (o de varias delegaciones si el usuario tiene acceso).
- **Qué muestra / gestiona**: tarjetas de KPIs (dotación de personal, guardias, intervenciones LC y Siniestros Viales, inspecciones oculares, expedientes judiciales, casos falta de oficio, móviles operativos y alertas), gráficos estadísticos (`recharts`), widget de próximos cumpleaños (`BirthdayDashboardWidget`) y resumen de alertas preventivas (RTO, service, licencias).
- **Funciones principales**: cambio de filtros por período/delegación, acceso rápido a módulos y generación de **Reportes Generales de Delegaciones en PDF** (`ReporteGeneralDelegacionesModal`) combinando datos multi-módulo.
- **Permisos y restricciones**: respeta los módulos y delegaciones permitidas al usuario; solo expone información de las colecciones autorizadas.

#### 2. Parte de Novedades (`guardias`)
- **Para qué sirve**: es el libro digital diario de cada turno de guardia (brigada, pericial, prevención, servicios técnicos, administrativa, etc.) de una delegación.
- **Qué datos registra**: tipo de guardia, dependencia/delegación, grupo/sección, fecha y hora exacta de inicio y fin, nómina de efectivos con su función principal y secundaria opcional, médicos forenses de turno (habilitable por checkbox), móviles afectados con estado y odómetro, conteo de racionamiento, intervenciones del turno (Criminalística / Accidentológica), registros de tareas de Cibercrimen, observaciones generales y estado de cierre (`cerrado`).
- **Funciones principales**:
  - Al abrir un turno nuevo o cargar la nómina de un grupo, **todas las funciones arrancan en blanco** y se seleccionan/agregan mediante `SearchableSelect` guardándose en el catálogo sin duplicados.
  - Checkbox para **agregar efectivos de otro grupo** y opción de **incluir/quitar personal administrativo** en la nómina.
  - Alerta visual automática del personal que se encuentra **de licencia policial** en la fecha del turno.
  - Sub-modales dedicados para gestionar personal (`GestionPersonalGuardiaModal`), forenses (`GestionForenseGuardiaModal`), móviles (`GestionMovilesGuardiaModal`), Cibercrimen (`GestionCibercrimenGuardiaModal`), intervenciones (`IntervencionModal`), vista previa visual (`ParteVisualPreview`), tabla (`GuardiasTableView`) y control de numeradores (`ControlNumeradorModal`).
  - Generación de PDF oficial del parte y cierre de guardia.
- **Integraciones**: actualiza odómetro/reparaciones en *Parque Automotor*, sincroniza hechos viales con *Accidentología*, alimenta *Personas*, *Vehículos* y *Causas c/ Personal Policial*, y verifica licencias contra *Licencia Policial*.
- **Permisos y restricciones**: editar partes cerrados requiere `puedeModificarActuacionesCargadas` (o Administrador/Superusuario). Los controles de numeradores solo son visibles y editables con `puedeResetearContadores`.

#### 3. Novedades y Avisos (`novedades-delegaciones`)
- **Para qué sirve**: canal formal de comunicaciones internas y avisos operativos entre delegaciones policiales (o difusión general a `TODAS`).
- **Qué datos registra**: mensaje, delegación origen y destino (o `TODAS`), prioridad (`Normal`, `Alta`, `Urgente`, `Informativa`), usuario emisor, fecha/hora, archivos adjuntos con hash de integridad SHA-256, registro de usuarios que leyeron el aviso y marca automática si se trata de un traslado de personal (`esTrasladoPersonal`).
- **Funciones principales**: emisión de avisos, adjunto de documentación, filtrado por prioridad/delegación/texto, marcado como leído, estadísticas de comunicaciones (incluyendo KPI de *Urgentes / Alta*) y exportación PDF.
- **Integraciones**: recibe avisos automáticos cuando se traslada un efectivo desde *Personal y Legajos*.
- **Permisos y restricciones**: emitir nuevos avisos requiere `puedeEmitirNovedades` y no ser usuario `Solo Lectura` (los usuarios `Solo Lectura` pueden consultar y marcar lectura). Aislado por delegaciones participantes (o `TODAS`).

#### 4. Casos Falta de Oficio (`falta-oficio`)
- **Para qué sirve**: lleva el control de requerimientos o actuaciones urgentes preliminares atendidas **antes** de recibir el oficio judicial formal.
- **Qué datos registra**: fecha de registro, origen de la intervención, dependencia solicitante, tipo de requerimiento, tarea realizada, resumen/observaciones, personal policial involucrado (opcional) y estado (`Pendiente`, `Oficio Recepcionado`, `Agrupado`), con vínculo al oficio asignado y fecha de recepción.
- **Funciones principales**: carga rápida (`FaltaOficioModal`), seguimiento de pendientes, **agrupación de múltiples casos** para convertirlos en un único expediente formal (`AgrupacionModal`), filtros, paginación y exportación PDF.
- **Integraciones**: al recepcionarse el oficio o agruparse, se vincula directamente con *Expedientes Judiciales* y alimenta *Causas c/ Personal Policial* si involucra efectivos.
- **Permisos y restricciones**: aislado por delegación; borrado restringido a `puedeEliminar`.

---

### Grupo B — Carpeta: Intervenciones y Siniestros

#### 5. Intervenciones (`intervenciones`)
- **Para qué sirve**: centraliza la consulta, carga y seguimiento de todas las intervenciones periciales registradas en guardias, separando **Labores Criminalísticas (LC)** de **Siniestros / Hechos Viales (Accidentológica)**.
- **Qué datos registra**: número correlativo, código oficial (`Nº XXXX/2026-DPC`), tipo (`Criminalística` / `Accidentológica`), hecho, hora y vía de solicitud, fecha/hora/lugar de inspección, dependencia solicitante, referencia/causa (incluyendo `Despiste, Vuelco` y alta dinámica), lesiones, N° de I.O., perito y fotógrafo, confirmación de fotografías, personal policial involucrado, lista de involucrados/demorados, testigos, rodados intervinientes, síntesis del hecho y *Labor Criminalística*.
- **Funciones principales**: formularios con buscadores dinámicos, redacción asistida de *Labor Criminalística*, control de lesiones (`TipoLesionesCell`), detalle por tipo (`DetalleIntervencionesTipoModal`), confirmación fotográfica, filtros y exportación PDF.
- **Integraciones**: se sincroniza directamente con *Parte de Novedades*, *Accidentología*, *Personas*, *Vehículos*, *Inspecciones Oculares* y *Causas c/ Personal Policial*.
- **Permisos y restricciones**: modificar intervenciones ya cargadas requiere `puedeModificarActuacionesCargadas`; confirmar fotografías requiere `puedeConfirmarFotografias`; ver/ajustar numeradores requiere `puedeResetearContadores`.

#### 6. Inspecciones Oculares (`inspecciones`)
- **Para qué sirve**: administra el registro formal de **Inspecciones Oculares (I.O.)** criminalísticas, periciales y técnicas.
- **Qué datos registra**: N° de I.O. (`I.O. N° 001/2026`), fecha y hora, lugar/dirección, hecho, tipo (Criminalística, Accidentológica Vial, Balística, Incendio, Homicidio, etc.), dependencia solicitante, expediente vinculado, personal interviniente, perito, fotógrafo, cantidad de fotografías, estado de confirmación fotográfica, resumen, conclusiones, fotos adjuntas, personal policial involucrado y grupo de guardia.
- **Funciones principales**: alta/edición (`InspeccionModal`), adjunto de fotos con editor visual, validación/confirmación de cantidad de fotografías por usuario autorizado, redacción asistida con IA (con fallback determinístico offline), sello de integridad SHA-256 en servidor, estadísticas y reportes PDF.
- **Integraciones**: puede originarse desde un *Parte de Novedades* y vincularse a *Expedientes Judiciales* o *Informes Técnicos*; refleja casos con efectivos en *Causas c/ Personal Policial*.
- **Permisos y restricciones**: edición posterior requiere `puedeModificarActuacionesCargadas`; confirmación fotográfica requiere `puedeConfirmarFotografias`.

#### 7. Accidentología (`accidentologia`)
- **Para qué sirve**: registro técnico y estadístico especializado en **siniestros viales**, especialmente aquellos con **personal policial involucrado**, con fichas divididas en 3 bloques periciales.
- **Qué datos registra**:
  - *Siniestro*: código (`Ene-01`, etc.), fecha, día, localidad, lugar, horario, dependencia, tipo de siniestro (colisión, despiste, vuelco, caída, atropello), zona, tipo y estado de calzada, señalización, ángulo visual, iluminación, clima y observaciones.
  - *Datos generales del efectivo*: jerarquía, nombre, edad, destino, unidad regional, situación laboral/de servicio, vestimenta (uniformado/civil), tipo de lesiones, resultado de alcohotest y personal policial adicional.
  - *Rodados y dinámica*: tipo de rodado policial y tercero, uso de casco, carácter (embistente/embestido), huellas (frenada/derrape), dinámica (caída/arrastre/impacto directo) y evidencias.
  - Indicador automático de **datos pendientes** (`faltaDatos`) cuando faltan lesiones o alcohotest.
- **Funciones principales**: alta/edición (`AccidentologiaModal`), autogeneración desde intervenciones viales del *Parte de Novedades*, vista de **reportes y estadísticas viales** (`AccidentologiaReportesView`), filtros y exportación PDF.
- **Integraciones**: recibe datos automáticamente desde *Intervenciones / Parte de Novedades* y se vincula con *Vehículos* y *Causas c/ Personal Policial*.
- **Permisos y restricciones**: aislado por delegación; lectura/escritura controlada por módulos `accidentologia` / `guardias`.

#### 8. Causas c/ Personal Policial (`causas-policiales`)
- **Para qué sirve**: consolida en una sola vista todos los hechos, causas o actuaciones del sistema en los que figura **personal policial involucrado** (como imputado, damnificado, testigo, conductor, aprehendido o involucrado).
- **Qué datos consolida**: información extraída de *Intervenciones*, *Inspecciones Oculares*, *Expedientes Judiciales*, *Casos Falta de Oficio*, *Informes Técnicos*, *Accidentología* y registros de *Cibercrimen* de guardia, detallando jerarquía, plaza, nombre, DNI, rol, destino, unidad regional, lesiones, rodado y alcohotest.
- **Funciones principales**: búsqueda y filtrado unificado por efectivo, rol, módulo de origen, delegación y fecha; estadísticas y exportación de informes PDF.
- **Permisos y restricciones**: vista de consolidación alimentada por los módulos a los que el usuario tiene acceso y dentro de sus delegaciones permitidas.

#### 9. Personas (`personas`)
- **Para qué sirve**: padrón operativo unificado de todas las **personas civiles o policiales** registradas en intervenciones (denunciantes, damnificados/víctimas, testigos, imputados, demorados/aprehendidos, conductores, acompañantes, sospechosos, examinados).
- **Qué datos muestra**: apellido y nombre, DNI, edad, condición/función en el hecho, domicilio, teléfono, tipo de lesión, asistencia médica / nosocomio, condición de personal policial (jerarquía, plaza, destino, alcohotest) y referencia al parte/intervención de origen.
- **Funciones principales**: búsqueda rápida, filtros por condición/lesiones/fecha, historial de apariciones de una misma persona en distintos hechos y exportación PDF.
- **Integraciones**: se nutre automáticamente de *Parte de Novedades / Intervenciones*.
- **Permisos y restricciones**: solo muestra registros de las delegaciones autorizadas al usuario.

#### 10. Vehículos (`vehiculos`)
- **Para qué sirve**: padrón operativo de **rodados de terceros o involucrados** en siniestros viales e inspecciones oculares (no confundir con *Parque Automotor*, que gestiona la flota propia policial).
- **Qué datos muestra**: identificador (`MÓVIL UNO`, `MÓVIL DOS`, etc.), dominio/patente, tipo, marca, modelo, propietario o conductor, chofer vinculado, circulación, zona de contacto, lesiones y referencia al hecho/intervención de origen.
- **Funciones principales**: búsqueda por patente, marca, conductor o causa; filtros y exportación PDF.
- **Integraciones**: se alimenta automáticamente desde las intervenciones registradas en *Parte de Novedades / Intervenciones* y *Accidentología*.
- **Permisos y restricciones**: aislado por delegación autorizada.

---

### Grupo C — Carpeta: Área Pericial y Judicial

#### 11. Expedientes Judiciales (`expedientes`)
- **Para qué sirve**: control y trazabilidad completa de **oficios y expedientes judiciales** recibidos o instruidos por la dependencia.
- **Qué datos registra**: N° de oficio, letra y año, N° y año de expediente, fecha de registro, carátula origen, juzgado/fiscalía, dependencia solicitante, tipo de oficio, tipo de requerimiento (escalamiento de datos, resguardo de evidencia, descarga de filmaciones, extracción forense, análisis informático, informe pericial, balística, planimetría, etc.), tarea realizada, personal a cargo/supervisor, vínculo opcional a una *Inspección Ocular*, estado de entrega (`Entregado` / `No entregado`), fecha y responsable de elevación, personal policial involucrado/PPI, y adjuntos del oficio y del recibo.
- **Funciones principales**: alta/edición (`ExpedienteModal`), agrupación de casos falta de oficio (`AgrupacionModal`), adjuntos digitales con hash SHA-256, seguimiento de pendientes de entrega, filtros, estadísticas y reportes PDF.
- **Integraciones**: se vincula con *Casos Falta de Oficio*, *Inspecciones Oculares* y *Causas c/ Personal Policial*.
- **Permisos y restricciones**: aislado por delegación; borrado restringido a `puedeEliminar`.

#### 12. Informes Técnicos (`informes-tecnicos`)
- **Para qué sirve**: seguimiento administrativo y técnico de **dictámenes e informes periciales** confeccionados por licenciados y peritos.
- **Qué datos registra**: fecha, fecha de recepción del oficio, N° de oficio, tipo y número/año de expediente, carátula, juzgado/fiscalía, dependencia interviniente, personal a cargo de la instrucción, licenciado a cargo, auxiliar asignado para diligenciamiento, vínculo a *Inspección Ocular*, adjuntos de oficio e informe pericial, texto de dictamen/conclusiones, fecha de elevación, receptor y cargo, estado (`En Confección`, `Elevado`, `Recepcionado`) y personal policial involucrado.
- **Funciones principales**: gestión de estados de tramitación, adjunto y vista previa de oficios/informes, hash de integridad SHA-256, filtros, paginación y exportación PDF.
- **Integraciones**: se vincula con *Personal*, *Licenciado*, *Inspecciones Oculares* y *Causas c/ Personal Policial*.
- **Permisos y restricciones**: aislado por delegación.

#### 13. Forense Policial (`forense`)
- **Para qué sirve**: lleva el control de los **médicos forenses de turno** y la estadística de personas examinadas.
- **Qué datos registra**: nombre del médico, turno, hora de ingreso/egreso, cantidad total de examinados, corte horario (`examinadosHastaHs`) y observaciones.
- **Funciones principales**: registro directo de turnos y examinados, consulta consolidada, filtros y exportación PDF.
- **Integraciones**: se vincula con los registros de médicos forenses cargados opcionalmente en *Parte de Novedades*.
- **Permisos y restricciones**: aislado por delegación.

#### 14. Licenciado (`licenciados`)
- **Para qué sirve**: administra la nómina, guardias y productividad de los **profesionales licenciados** (en Criminalística, Accidentología Vial, Informática Forense, etc.).
- **Qué datos registra**: vínculo opcional a *Personal y Legajos*, jerarquía, nombre, DNI, especialidad, matrícula profesional, turno, fecha, hora de ingreso/egreso, total de pericias/informes realizados, corte horario y observaciones.
- **Funciones principales**: alta/edición de turnos profesionales, seguimiento de cantidad de pericias, filtros y exportación PDF.
- **Integraciones**: trabaja junto con *Personal y Legajos* e *Informes Técnicos*.
- **Permisos y restricciones**: aislado por delegación.

#### 15. Control de Folios (`numerario`)
- **Para qué sirve**: administra el **libro correlativo digital de folios** y series documentales oficiales de la dependencia, evitando saltos o duplicación de numeración.
- **Qué datos registra**: series configurables (con nombre, prefijo, año, límite de folios, columnas, color, orden y `perfilesVisibles`) y folios asignados (número, año, categoría, fecha, asunto/referencia). Las 6 series predeterminadas son: **Memorandum**, **Nota V**, **Oficio J**, **Oficio V**, **Memorandum R** *(restringido a perfiles `jefe` y `mayoria_judicial`)* y **Radiograma**.
- **Funciones principales**: asignación de folios (`AsignarFolioModal`), detalle (`DetalleFolioModal`), vista en libro (`LibroFoliosModal`), administración de series (`GestionSeriesModal`) y reinicio anual/controlado (`ReinicioSerieModal`).
- **Integraciones**: comparte series y numeración directamente con *Memos y Notas*.
- **Permisos y restricciones**: el servidor filtra series y folios según `perfilFolio` y `tiposMemosOcultos`. Solo usuarios **Jefe** (o Superusuario) pueden cambiar el orden de series o renumerar folios existentes.

#### 16. Memos y Notas (`memos-notas`)
- **Para qué sirve**: repositorio y control de despacho de **memorándums, notas, oficios, circulares y anexos** internos o externos.
- **Qué datos registra**: tipo, serie y folio vinculado de *Control de Folios*, N° de folio/memo, año, fecha, asunto, destino, área remitente, estado (`Borrador`, `Emitido`, `Enviado`, `Recepcionado`, `Archivado`), prioridad (`Normal`, `Urgente`, `Reservado`), archivos adjuntos (con extracción de texto en `.docx`, `.txt` y `.pdf` para búsqueda por contenido), observaciones y lista de usuarios excluidos (`ocultoParaUsuariosIds`).
- **Funciones principales**: alta/edición (`MemoNotaModal`), búsqueda incluso dentro del contenido de documentos adjuntos, configuración de visibilidad por tipo/usuario (`MemosTiposVisibilidadModal`), reportes filtrados PDF (`MemosReporteModal`) y hash de integridad SHA-256.
- **Integraciones**: se vincula directamente con las series y folios de *Control de Folios*.
- **Permisos y restricciones**: respeta `perfilFolio` (ej. `Memorandum R` oculto para perfil `comun`), `tiposMemosOcultos` y `ocultoParaUsuariosIds`, validados también en el servidor.

---

### Grupo D — Carpeta: Personal y Guardia

#### 17. Personal y Legajos (`personal`)
- **Para qué sirve**: padrón maestro y legajo digital de cada efectivo policial de la dependencia.
- **Qué datos registra**: apellido y nombre, DNI, cédula provincial, sexo, jerarquía, plaza, fecha de nacimiento, estado civil, fecha de ingreso (con cálculo automático de antigüedad), domicilio, correo, teléfono, grupo/sección, estado de revista (`Activo`, `Licencia Médica`, `Licencia Anual`, `Comisión`, `Pasiva`, `Retirado`), foto, **obra social**, **credencial policial**, **licencia de conducir multicategoría** (clases A, B, D, C y E/G con resumen y estado vigente/por vencer/vencida), **armamento provisto** (marca, modelo filtrado por marca, calibre, serie y alerta de secuestro/retención), **chaleco balístico** (serie, talla, **lote** y alerta de retención), **designación de firmante oficial** (`esFirmante`, `cargoFirmante`: Director, Subdirector, Jefe, Segundo Jefe u otro), condición de licenciado/matrícula, documentos adjuntos e historial de traslados.
- **Funciones principales**: 3 modos de vista (tarjetas, lista compacta y tabla), filtro dedicado **`Firmantes (X)`**, alertas y modal de cumpleaños (`UpcomingBirthdaysModal`), traslados entre delegaciones con notificación automática (`TrasladarPersonalModal`), formulario oficial en blanco para llenar a mano (PDF), legajo individual PDF y nómina PDF (firmados por autoridad/personal a cargo), generador de reportes categorizados (`ReportePersonalModal`) y estadísticas.
- **Integraciones**: provee la nómina a *Guardias*, *Grupos*, *Licencia Policial*, *Recargos*, *Inventario* (armas/chalecos), *Memos/Actas*, *Charlas* y el selector global de **Firmantes** en todos los PDFs.
- **Permisos y restricciones**: **sin** `puedeVerDetallePersonal` ni `puedeEditarPersonal`, el usuario entra en **Modo Solo Lista** (no ve DNI, armamento, chalecos, legajos ni puede editar). Crear/editar/trasladar/eliminar exige `puedeEditarPersonal` más los permisos CRUD correspondientes.

#### 18. Grupos (`grupos`)
- **Para qué sirve**: organiza el personal en **secciones o turnos de guardia** (Guardia A, Guardia B, Brigada, etc.) para agilizar la apertura de partes de novedades y recargos.
- **Qué datos registra**: nombre, descripción, color identificativo, jefe de grupo, lista de IDs de integrantes, funciones sugeridas opcionales, estado activo y delegación.
- **Funciones principales**: creación/edición (`GrupoModal`), asignación de efectivos, vista de nómina por grupo y estadísticas.
- **Integraciones**: alimenta la precarga rápida de efectivos en *Parte de Novedades* y *Recargos Operativos*.
- **Permisos y restricciones**: **sin** `puedeVerDetalleGrupos` ni `puedeEditarGrupos`, solo se visualiza el listado básico sin detalles, DNI ni edición.

#### 19. Licencia Policial (`licencias`)
- **Para qué sirve**: gestiona el régimen completo de **licencias policiales** con cálculo automático de días hábiles/corridos, feriados, traslados y saldos anuales.
- **Qué datos registra**: datos heredados del efectivo (jerarquía, nombre, DNI, ingreso, antigüedad en años), tipo y subtipo reglamentario (Anual Art. 7, Invernal, Extraordinarias, Excepcionales, Art. 47 fallecimiento, maternidad, sin goce Art. 62, etc.), modo de cómputo (hábiles vs. corridos), autoridad de concesión, fecha de salida, días solicitados, días de viaje terrestre (Art. 11), fecha fin y reanudación automática (`08:00 hs`), imputación multi-año contra `SaldoLicenciaAnio`, registro de **interrupción** (Art. 15) con días gozados y restituidos, disposición y observaciones. Además administra el calendario de **feriados y días no laborables**.
- **Funciones principales**: otorgamiento (`LicenciaModal`), interrupción con restitución de días (`InterrumpirLicenciaModal`), control de saldos anuales por efectivo, importación de feriados desde **URL** o **imagen OCR** vía servidor, filtros y exportación PDF.
- **Integraciones**: notifica automáticamente en *Parte de Novedades* quién se encuentra de licencia en la fecha de la guardia.
- **Permisos y restricciones**: aislado por delegación (feriados compartidos globalmente).

#### 20. Recargos Operativos (`recargos`)
- **Para qué sirve**: planifica y documenta **servicios extraordinarios, refuerzos y operativos especiales** asignados al personal policial.
- **Qué datos registra**: fecha, hora de presentación obligatoria (reloj), rango horario desde/hasta con cálculo de horas, tipo de recargo (saturación, prevención bancaria, evento deportivo, custodia judicial, control vehicular, refuerzo, etc.), lugar de cobertura, indicador de si el efectivo se encuentra de guardia, grupo u oficina, personal asignado, estado (`Vigente`, `Finalizado`, `Suspendido`) y observaciones.
- **Funciones principales**: alta/edición (`RecargoModal`), reporte filtrable PDF (`ReporteRecargosModal`), estadísticas y filtros.
- **Integraciones**: consulta nómina de *Personal* y *Grupos*.
- **Permisos y restricciones**: para cargar o asignar recargos a **otras delegaciones** se requiere el privilegio `puedeRecargarOtrasDelegaciones`.

---

### Grupo E — Carpeta: Logística y Patrimonio

#### 21. Parque Automotor (`moviles`)
- **Para qué sirve**: administra la **flota propia de móviles policiales**, su estado mecánico, documentación y mantenimiento preventivo.
- **Qué datos registra**: tipo (patrullero, camioneta, utilitario, motovehículo), marca, modelo, dominio/patente, N° interno, dependencia asignada, kilometraje actual, condición (`Bueno`, `Regular`, `Malo`), estado operativo (`En Servicio`, `En Taller Mecánico`, `Fuera de Servicio`, `Baja definitiva`), último/próximo service, vencimiento de RTO, aseguradora/póliza/vencimiento de seguro, chasis, motor, año, combustible, chofer habitual, foto e historial de **reparaciones mecánicas** (fecha, km, tipo, taller, descripción, costo, repuestos, comprobante).
- **Funciones principales**: alta/edición (`MovilModal`), carga de reparaciones (`ReparacionModal`), **ficha técnica individual en PDF** (`FichaTecnicaPdfModal`), reporte general de flota (`ReporteMovilesModal`) y **alertas preventivas** de RTO y service según umbrales de *Configuración*.
- **Integraciones**: sincroniza kilometraje y novedades mecánicas desde *Parte de Novedades* y aporta datos a *Inventario y Cambio de Jefe*.
- **Permisos y restricciones**: aislado por delegación.

#### 22. Inventario y Cambio de Jefe (`inventario`)
- **Para qué sirve**: gestiona el **patrimonio oficial de bienes** de la dependencia y permite confeccionar **Actas formales de Cambio de Jefe** con snapshot auditable del inventario y estado operativo.
- **Qué datos registra**:
  - *Bienes*: N° de inventario, categoría (equipamiento pericial, informática, mobiliario, armamento, vehículos, instrumental forense, libros oficiales, infraestructura, otros), denominación, marca/modelo, serie, cantidad, unidad, estado de conservación, situación patrimonial, ubicación/sector, responsable, fecha de alta, última verificación, valor estimado, origen (manual o sincronizado de otros módulos) y adjuntos.
  - *Actas de Cambio de Jefe*: N° de acta, fecha/hora, tipo de cambio (titular, interino, parcial, apertura), estado (`Borrador / En Preparación`, `Cerrada y Firmada`, `Anulada`), jefe saliente, jefe entrante, veedor superior, situación operativa (efectivos activos/licencia, móviles, expedientes y falta de oficio pendientes, libros activos, llaves/sellos), listado verificado ítem por ítem (`Conforme`, `Con Observación`, `Faltante`), totales y adjuntos.
- **Funciones principales**: alta individual (`InventarioBienModal`), carga masiva desde planilla (`CargaMasivaPlanillaModal`), confección de actas (`ActaCambioJefeModal`), sellado con hash SHA-256 al cerrar/firmar, planilla manual PDF y acta formal PDF.
- **Integraciones**: puede reflejar bienes vinculados a *Parque Automotor*, armamento/chalecos de *Personal* y libros de *Control de Folios*.
- **Permisos y restricciones**: aislado por delegación.

#### 23. Reparaciones y Mantenimiento (`reparaciones-dependencia`)
- **Para qué sirve**: documenta **trabajos edilicios, mantenimiento y mejoras** en la infraestructura de la dependencia.
- **Qué datos registra**: fecha, tipo de trabajo (`Reparación`, `Mantenimiento`, `Mejora / Ampliación`, `Instalación / Servicio`), sector/área edilicia (desde catálogo configurable), tarea realizada, responsable o contratista, materiales utilizados, costo estimado, estado (`Finalizada`, `En Ejecución`, `Pendiente / Solicitada`), observaciones e imágenes/comprobantes adjuntos.
- **Funciones principales**: alta/edición (`ReparacionDependenciaModal`), evidencia fotográfica, filtros, estadísticas y exportación PDF.
- **Permisos y restricciones**: aislado por delegación.

#### 24. Entrega de Elementos (`entregas-elementos`)
- **Para qué sirve**: registra la **provisión y entrega oficial de insumos y elementos** (bioseguridad, higiene, descartables, librería, soportes ópticos, etc.) hacia otras delegaciones u oficinas internas.
- **Qué datos registra**: fecha y hora, categoría/tipo, elemento, cantidad y unidad, tipo de destino (`Delegación Policial` u `Oficina / Sección Interna`), personal que recibe (nombre, jerarquía, DNI), personal que entrega, N° de remito, estado (`Entregado`, `Recibido Conforme`, `Pendiente`), observaciones y vínculo opcional al stock de *Elementos Disponibles* (`elementoDisponibleId`, `cantidadDescontadaStock`).
- **Funciones principales**: alta/edición (`EntregaElementoModal`), **descuento automático** del stock al entregar y **reposición automática** si se edita o elimina la entrega, remito/reporte PDF y filtros.
- **Integraciones**: descuenta/repone stock directamente en *Elementos Disponibles* y consulta nómina en *Personal*.
- **Permisos y restricciones**: por defecto solo **Dirección General** (o usuarios con `puedeEntregarElementos`) pueden crear, editar o eliminar entregas; las delegaciones receptoras pueden visualizar las entregas destinadas a ellas.

#### 25. Elementos Disponibles (`elementos-disponibles`)
- **Para qué sirve**: control real de **stock disponible para entrega**, discriminando categorías, variantes y tallas antes de remitir insumos.
- **Qué datos registra**: código/SKU opcional, categoría/tipo, nombre del elemento, **talla** (ej. guantes o trajes biológicos XS–XXL), **variante** (ej. alcohol líquido 70%, en gel, sin polvo), marca/presentación, N° de lote, stock total ingresado, stock disponible actual, unidad de medida, stock mínimo (alerta de reposición), fecha de ingreso, **fecha de vencimiento** (opcional), ubicación en depósito, proveedor/dependencia remitente y observaciones.
- **Funciones principales**: alta/edición (`ElementoDisponibleModal`), filtros por categoría que muestran los elementos de esa categoría, alertas de bajo stock o vencimiento próximo/vencido, importación masiva desde *Configuración → Importar Excel/Word*, integración directa con *Entrega de Elementos* y reporte PDF de stock.
- **Persistencia**: **totalmente persistido y sincronizado en el servidor central** (`server/dbManager.ts` + `server/security.ts`) con aislamiento estricto por delegación.
- **Permisos y restricciones**: lectura permitida para módulos `elementos-disponibles`, `entregas-elementos` y `dashboard`; escritura para `elementos-disponibles` y `entregas-elementos`, respetando CRUD y delegación.

---

### Grupo F — Carpeta: Charlas y Academias

#### 26. Charlas y Prevención (`charlas-prevencion`)
- **Para qué sirve**: agenda y registra **charlas de prevención comunitaria** brindadas por la dependencia en escuelas, instituciones o localidades.
- **Qué datos registra**: fecha y hora, localidad, lugar/institución, tema, disertante (vinculado a *Personal* o manual), delegación, estado (`Programada`, `Realizada`, `Reprogramada`, `Suspendida`), observaciones y archivos adjuntos.
- **Funciones principales**: alta/edición (`CharlaModal`), seguimiento de agenda, adjuntos, filtros, estadísticas y exportación PDF.
- **Permisos y restricciones**: aislado por delegación.

#### 27. Charlas de Academia (`charlas-academia`)
- **Para qué sirve**: documenta **academias y capacitaciones internas** dirigidas al personal policial o distintas delegaciones.
- **Qué datos registra**: fecha y hora, tema, grupos/delegaciones participantes, uno o más disertantes (vinculados a *Personal* o carga manual), informe/acta de la reunión, delegación y adjuntos.
- **Funciones principales**: alta/edición (`AcademiaModal`), gestión de múltiples disertantes y grupos participantes, adjuntos, filtros y exportación PDF.
- **Permisos y restricciones**: aislado por delegación.

---

### Grupo G — Carpeta: Administración y Sistema

#### 28. Gestión de Usuarios (`usuarios`)
- **Para qué sirve**: administra las **cuentas de acceso**, **roles personalizados** y **permisos granulares** de todo el sistema.
- **Qué gestiona**:
  - *Usuarios*: alta/edición, delegación primaria y adicionales, rol vinculado, **asignación de permisos organizada por solapas** (módulos permitidos, acciones granulares, secciones visibles de Configuración, permisos de Personal/Grupos, permiso exclusivo de contadores, perfil de folio y tipos de memos ocultos).
  - *Roles (`RolModal`)*: creación, edición y clonación de perfiles con color, descripción, módulos y las 21 acciones granulares.
  - *Seguridad de cuentas (`AdminUserSecurityModals`)*: cambio de contraseña de terceros (`puedeCambiarPasswordOtros`) y configuración/reseteo de Google Authenticator 2FA (`puedeGestionar2faOtros`).
- **Permisos y restricciones**: anti-escalada estricta en servidor (nadie puede auto-modificarse rol, delegaciones ni permisos); solo Superusuario crea/edita/elimina Superusuarios o Administradores y no se puede desactivar ni eliminar al último Superusuario activo.

#### 29. Configuración & Membrete (`config`)
- **Para qué sirve**: panel central de ajustes institucionales, mantenimiento, catálogos y respaldos, dividido en **9 secciones** cuya visibilidad se asigna individualmente por usuario (`configSeccionesPermitidas`):
  1. **Respaldos / Backup**: descarga en 1 clic (`JSON` o `ZIP`), general o selectiva por módulos/delegación, verificación **SHA-256**, cifrado opcional **AES-256-GCM**, restauración segura y programación de recordatorio/backup automático cada `X` días.
  2. **Importar Excel / Word (`ImportarDocumentosPanel`)**: carga masiva desde `.xlsx`, `.xls`, `.csv`, `.docx` y `.txt`, eligiendo la **delegación destino** y soportando todos los campos de Personal (incluidos estado civil, fecha de ingreso, licencia y vencimiento, obra social, credencial, armamento completo y chaleco con lote), Elementos Disponibles e Inventario.
  3. **Datos por Período (`GestionPeriodoDatos`)**: exportación y depuración de registros operativos dentro de un rango de fechas (preserva cuentas, delegaciones y auditoría).
  4. **Delegaciones Policiales (`DelegacionesManager`, `DelegacionModal`)** *(exclusivo Superusuario)*: alta, edición, desactivación y designación de una delegación como **Principal** (las delegaciones base no pueden eliminarse).
  5. **Membrete Oficial**: configuración por delegación de logos izquierdo/derecho, leyendas institucionales, líneas de membrete (tamaño, negrita, subrayado, color), dirección, contacto y pie de página para todos los PDFs.
  6. **Catálogos Dinámicos**: edición de listas desplegables sin valores fijos (jerarquías, juzgados, fiscalías, dependencias, vías, funciones de guardia, referencias/causas, tipos de lesión, tipos de guardia, médicos forenses, sectores edilicios, **categorías y elementos de stock** mediante `CategoriasElementosEditor`), con validación antiduplicados insensible a mayúsculas y tildes.
  7. **Numeradores**: ajuste y reseteo de contadores anuales de Criminalística (LC), Accidentología e I.O. (sujeto a `puedeResetearContadores`).
  8. **Módulos y Submódulos (`AdministrarModulosModal`)**: ordenamiento, creación de carpetas agrupadoras, renombrado y visibilidad de ítems del menú lateral (sujeto a `puedeAdministrarModulos`).
  9. **RTO & Servis Móviles**: configuración de días de anticipación para alerta de RTO, intervalo de kilómetros entre services y margen previo de aviso.

#### 30. Auditoría del Sistema (`auditoria`)
- **Para qué sirve**: registro cronológico e inmutable de trazabilidad forense de todas las acciones relevantes realizadas en el sistema.
- **Qué datos registra**: fecha/hora ISO, usuario (ID, username, nombre, rol), delegación, módulo, tipo de acción (`CREAR`, `MODIFICAR`, `ELIMINAR`, `LOGIN`, `RESETEO_CONTADOR`, `CAMBIO_PASSWORD`, `TRASLADO`, `OTRO`), descripción, detalles, IP de origen y `integrityHash` SHA-256 (hasta 25.000 eventos recientes en servidor).
- **Funciones principales**: búsqueda, filtros por módulo/acción/usuario/fecha, purga controlada según días de retención (`diasRetencionAuditoria`) y exportación PDF.
- **Permisos y restricciones**: **exclusivo de Superusuario** en frontend y backend (`/api/audit`). Ningún registro puede editarse ni eliminarse individualmente.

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
- **Alertas automáticas**: vencimiento o proximidad de **RTO / service** (Parque Automotor), **licencias de conducir** (Personal), **stock mínimo o vencimiento** (Elementos Disponibles) y **personal de licencia vigente** (Parte de Guardia).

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
