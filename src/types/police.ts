export type Jerarquia =
  | 'Comisario General'
  | 'Comisario Mayor'
  | 'Comisario Inspector'
  | 'Comisario'
  | 'Subcomisario'
  | 'Oficial Principal'
  | 'Oficial Inspector'
  | 'Oficial Subinspector'
  | 'Oficial Ayudante'
  | 'Suboficial Mayor'
  | 'Suboficial Principal'
  | 'Sargento Ayudante'
  | 'Sargento 1°'
  | 'Sargento'
  | 'Cabo 1°'
  | 'Cabo'
  | 'Agente';

export type EstadoPersonal = 'Activo' | 'Licencia Médica' | 'Licencia Anual' | 'Comisión' | 'Pasiva' | 'Retirado';

export interface Personal {
  id: string;
  apellidoYNombre: string;
  dni: string;
  cedulaProvincial?: string; // N° Cédula Provincial
  sexo: 'M' | 'F' | 'Otro';
  jerarquia: Jerarquia | string;
  plaza: string;
  fechaNacimiento: string;
  estadoCivil: string;
  domicilio: string;
  email: string;
  telefono: string;
  seccionGrupo: string;
  estado: EstadoPersonal;
  fotoUrl?: string;

  // Licencia de conducir
  licenciaNro: string;
  licenciaCategoria: string;
  licenciaCategorias?: string[];
  licenciaVencimiento: string;

  // Autoridad firmante oficial (Jefe, Segundo Jefe, Director, Subdirector, u otro)
  esFirmante?: boolean;
  cargoFirmante?: string;

  // Obra social
  obraSocialNro: string;
  credencialNro: string;

  // Documentaciones adjuntas (data URLs o base64)
  documentosAdjuntos?: Array<{
    id: string;
    nombre: string;
    tipo: string;
    dataUrl: string;
    fecha: string;
  }>;

  // Equipamiento a cargo
  armamento: {
    marca: string;
    modelo: string;
    serieNro: string;
    calibre: string;
    secuestradoORetenido: boolean;
    causaSecuestro?: string;
  };

  chaleco: {
    serieNro: string;
    talla: string;
    lote?: string;
    secuestradoORetenido: boolean;
    causaSecuestro?: string;
  };

  observaciones?: string;
  delegacionId?: string;
  esLicenciado?: boolean;
  especialidadLicenciatura?: string;
  matriculaProfesional?: string;
  fechaMatriculacion?: string;
  historialTraslados?: Array<{
    id: string;
    delegacionOrigenId: string;
    delegacionOrigenNombre: string;
    delegacionDestinoId: string;
    delegacionDestinoNombre: string;
    fecha: string;
    motivo?: string;
    disposicion?: string;
    usuarioRegistro?: string;
  }>;
  destinoActual?: string;
  fechaIngreso?: string;
  createdAt: string;
  updatedAt: string;
}

export type TipoRequerimiento =
  | 'Escalamiento de datos'
  | 'Resguardo de Evidencia'
  | 'Resguardo c/ Escalamiento'
  | 'Descarga de filmaciones'
  | 'Extracción forense de teléfono'
  | 'Análisis informático'
  | 'Informe pericial'
  | 'Inspección ocular pericial'
  | 'Otro';

export interface PersonaVinculada {
  id: string;
  apellidoYNombre: string;
  dni: string;
  observaciones?: string;
}

export interface PersonalPolicialCausa {
  jerarquia: string;
  plaza?: string;
  apellidoYNombre: string;
  dni?: string;
  rol?: string; // "Imputado", "Damnificado", "Aprehendido / Demorado", "Conductor", "Testigo", "Involucrado"
  dependenciaRevista?: string;
  observaciones?: string;
  destino?: string;
  unidadRegional?: string;
  tipoLesion?: string;
  tipoRodado?: string;
  alcohotest?: string;
}

export interface InspeccionOcular {
  id: string;
  nroIO: string; // ej. "I.O. N° 001/2026"
  fecha: string;
  hora: string;
  lugar: string; // Dirección / Lugar de ocurrido
  direccion?: string;
  hecho?: string;
  tipo: string; // "Criminalística", "Accidentológica Vial", "Balística", "Incendio", "Homicidio", "Otro"
  dependenciaSolicitante: string;
  expedienteVinculado?: string;
  personalInterviniente: string;
  perito?: string;
  fotografo?: string;
  cantidadFotografias: number;
  fotosConformeFotografo?: string;
  fotosConfirmadas?: boolean;
  confirmadoPorUsuario?: string;
  resumen: string;
  conclusiones?: string;
  fotosAdjuntas?: string[];
  origenGuardia?: boolean;
  intervencionId?: string;

  // Personal Policial Involucrado
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];

  delegacionId?: string;
  grupoGuardia?: string;
  grupoGuardiaId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ExpedienteJudicial {
  id: string;
  nroOficioLetras?: string; // Compatibilidad
  nroOficio?: string; // N° de Oficio
  letraOficio?: string; // Letra (solamente mayúscula)
  anioOficio?: number | string; // Año del oficio
  nroExpediente: string; // N° Expediente
  anioExpediente?: number | string; // Año del expediente
  fechaRegistro: string; // Fecha de registro
  caratulaOrigen: string;
  juzgadoFiscalia: string;
  dependenciaSolicitante: string;
  tipoOficio: string;
  tipoRequerimiento: TipoRequerimiento | string;
  tareaRealizada: string; // Cuadro ampliado
  resumen?: string;
  observaciones?: string;

  // Asignación de investigación / Personal a cargo
  personalACargo?: string; // Personal a cargo (designado mediante botón)
  personalInstruccion?: string; // Compatibilidad
  supervisor?: string; // Supervisor a cargo

  // Vinculación a Inspección Ocular (I.O.)
  vincularInspeccionOcular?: boolean;
  inspeccionOcularVinculadaId?: string;
  inspeccionOcularDatos?: {
    nroIO: string;
    fecha: string;
    hora?: string;
    lugar: string;
    tipo: string;
    dependenciaSolicitante: string;
    perito?: string;
  };

  // Elevación
  estadoEntrega: 'Entregado' | 'No entregado';
  fechaElevacion?: string;
  personalElevo?: string;

  // Personal Policial Involucrado
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];
  ppi?: {
    tienePPI: boolean;
    jerarquia?: string;
    plaza?: string;
    apellidoYNombre?: string;
    dni?: string;
    rol?: string;
    dependencia?: string;
  };

  // Personas vinculadas (opcional/compatibilidad)
  personasVinculadas?: PersonaVinculada[];

  // Adjuntos de oficio y recibo
  adjuntosOficio?: string[];
  adjuntosRecibo?: string[];

  // Origen de casos de falta de oficio agrupados
  casosAgrupadosIds?: string[];

  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CasoFaltaOficio {
  id: string;
  fechaRegistro: string;
  origenIntervencion: string;
  dependenciaSolicitante: string;
  tipoRequerimiento: TipoRequerimiento | string;
  tareaRealizada: string;
  personasVinculadas?: PersonaVinculada[]; // Removido del formulario pero mantenido opcional para compatibilidad
  resumen?: string;
  observaciones?: string;

  // Personal Policial Involucrado
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];

  estado: 'Pendiente' | 'Oficio Recepcionado' | 'Agrupado';
  oficioVinculadoId?: string;
  fechaRecepcionOficio?: string;
  nroOficioAsignado?: string;
  delegacionId?: string;
  createdAt: string;
}

export type TipoVehiculo = 'Patrullero' | 'Camioneta' | 'Utilitario' | 'Motovehículo';
export type CondicionVehiculo = 'Bueno' | 'Regular' | 'Malo';
export type EstadoOperativoVehiculo = 'En Servicio' | 'En Taller Mecánico' | 'Fuera de Servicio' | 'Baja definitiva';

export interface ReparacionMecanica {
  id: string;
  movilId: string;
  fecha: string;
  kilometraje: number;
  tipoIntervencion: 'Mecánica' | 'Chapa y Pintura' | 'Eléctrica' | 'Neumáticos' | 'Frenos' | 'Service Programado' | 'Otro';
  tallerProveedor: string;
  descripcion: string;
  costoPresupuesto: number;
  repuestosCambiados: string;
  comprobanteUrl?: string;
  createdAt: string;
}

export interface MovilPolicial {
  id: string;
  tipo: TipoVehiculo;
  marca: string;
  modelo: string;
  dominioPatente: string;
  nroMovilInterno: string;
  dependenciaAsignada: string;
  kilometrajeActual: number;
  condicionGeneral: CondicionVehiculo;
  estadoOperativo: EstadoOperativoVehiculo;

  // Service Preventivo
  ultimoServiceKm: number;
  ultimoServiceFecha: string;
  proximoServiceKm: number;

  // Documentación
  vencimientoRTO: string;
  aseguradora: string;
  nroPoliza: string;
  vencimientoSeguro: string;

  reparaciones?: ReparacionMecanica[];
  chasisNro?: string;
  motorNro?: string;
  anioModelo?: string | number;
  observaciones?: string;
  fotoUrl?: string;
  tipoVehiculo?: string;
  tipoCombustible?: string;
  choferHabitual?: string;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export type EstadoRecargo = 'Vigente' | 'Finalizado' | 'Suspendido';

export interface RecargoOperativo {
  id: string;
  fecha: string;
  hora?: string; // Formato horario o presentación ej. "18:00 hs"
  horaPresentacion?: string; // Hora exacta de presentación obligatoria (selector reloj)
  horaDesde?: string;
  horaHasta?: string;
  horasCalculadas?: number;
  tipoRecargo: string;
  lugarCobertura?: string;
  seEncuentraDeGuardia: boolean;
  grupoUOficina?: string;
  oficina?: string; // Oficina o dependencia específica que instruye o a la que corresponde
  personalDesignado?: string; // Nombres o designación visible
  personalIds: string[]; // IDs de Personal asignados
  estado: EstadoRecargo;
  observaciones?: string;
  tipoServicio?: string;
  seccionGrupo?: string;
  fechaServicio?: string;
  horaInicio?: string;
  horaFin?: string;
  lugar?: string;
  motivo?: string;
  personalAsignado?: any;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ForenseTurno {
  id: string;
  nombreMedico: string;
  turno: string; // ej. "Guardia Mañana", "Guardia Noche", "Relevo 1"
  horaIngreso: string;
  horaEgreso?: string;
  examinadosHastaHs: string;
  totalExaminados: number;
  observaciones?: string;
  delegacionId?: string;
}

export interface LicenciadoTurno {
  id: string;
  personalId?: string; // ID del personal seleccionado de la nómina
  nombreLicenciado: string; // Nombre completo con jerarquía
  dni?: string;
  jerarquia?: string;
  especialidad: string; // ej: "Lic. en Criminalística", "Lic. en Accidentología Vial", "Lic. en Sistemas / Informática Forense", etc.
  matriculaNro?: string;
  turno: string; // ej. "Guardia de 24 hs", "Guardia Noche (19:00 a 07:00 hs)", "Turno Rotativo", etc.
  fecha: string; // Fecha de guardia / turno (YYYY-MM-DD)
  horaIngreso: string; // ej: "07:00"
  horaEgreso?: string; // ej: "19:00"
  totalPericias?: number; // Total de informes o pericias técnicas confeccionadas
  hastaHs?: string; // ej. "18:30 hs."
  observaciones?: string;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface InformeTecnico {
  id: string;
  fecha: string; // Fecha
  fechaRecepcion?: string; // Fecha de recepción del oficio / requerimiento
  oficioNro: string; // Oficio
  tipoExpediente: string; // tipo de Sumario/Expediente ej. "IPP", "Causa Penal", "Sumario Judicial", etc.
  nroExpediente: string; // N°
  anio: number; // / año ej: 2026
  caratula: string; // Carátula
  juzgado: string; // Juzgado / Fiscalía
  dependenciaInterviniente: string; // Dependencia Interviniente
  personalInstruccion: string; // Personal a Cargo de la Instrucción
  licenciadoACargoId?: string; // Licenciado a cargo (id personal)
  licenciadoACargoNombre: string; // Licenciado a cargo

  // Auxiliar designado para diligenciamiento
  auxiliarACargoId?: string;
  auxiliarACargoNombre?: string;
  auxiliarCargo?: string; // Cargo asignado al auxiliar para diligenciar el informe

  // Vinculación a Inspección Ocular
  vincularInspeccionOcular?: boolean;
  inspeccionOcularVinculadaId?: string;
  inspeccionOcularNro?: string;

  anexoOficioUrl?: string; // Oficio anexado (dataUrl o base64)
  anexoOficioNombre?: string;
  anexoInformeUrl?: string; // Informe pericial anexado (dataUrl o base64)
  anexoInformeNombre?: string;
  dictamenTexto?: string; // Conclusiones / Dictamen pericial
  fechaElevacion?: string; // Fecha de elevación
  quienRecibio?: string; // Quién recibió en destino
  cargoReceptor?: string;
  estado: 'En Confección' | 'Elevado' | 'Recepcionado';

  // Personal Policial Involucrado
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];

  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface VehiculoSiniestro {
  id: string;
  identificador: string; // "MÓVIL UNO", "MÓVIL DOS", etc.
  dominio?: string;      // Patente / Dominio ej. "AA 123 BB"
  tipo: string;
  marca?: string;
  modelo?: string;
  propietarioOConductor: string;
  choferInvolucradoId?: string; // ID de Persona Involucrada seleccionada como chofer
  choferNombre?: string;        // Nombre del chofer vinculado
  circulacion: string;
  zonaContacto: string;
  lesiones: string; // ej: "Sin lesiones aparentes", "Sí, carácter LEVE", "Grave", "Óbito"
}

export interface TestigoActa {
  id: string;
  apellidoYNombre: string;
  dni: string;
  edad: number | string;
  domicilio?: string;
}

export type TipoLesionPolicial = 'Sin Lesiones' | 'Leves' | 'Graves' | 'Gravísimas' | 'A Determinar';
export type TipoAsistenciaMedica = 'Asistido en el lugar' | 'Trasladado a nosocomio';

export interface InvolucradoIntervencion {
  id: string;
  apellidoYNombre: string;
  dni: string;
  edad: number | string;
  condicion?: string; // "Demorado / Aprehendido", "Denunciante", "Damnificado / Víctima", "Testigo", "Imputado", etc.
  funcionEnHecho: string; // "Demorado", "Denunciante", "Damnificado", "Testigo", etc.
  domicilio?: string;
  telefono?: string;

  // Clasificación de Lesiones obligatoria
  tipoLesion?: TipoLesionPolicial;
  fallecido?: boolean;
  asistenciaMedica?: TipoAsistenciaMedica;
  nosocomioDestino?: string;
  detalleLesiones?: string;

  // Si es personal policial (obligatorio especificar si check activo)
  esPersonalPolicial?: boolean;
  jerarquia?: string;
  plaza?: string;
  unidadRegional?: string;
  destino?: string;
  alcohotest?: string;
}

export type TipoIntervencion = 'Criminalística' | 'Accidentológica';

export interface IntervencionParte {
  id: string;
  parteId: string;
  nroCorrelativo: number; // Ej. 3812
  codigoIntervencion: string; // Ej. "01 INTERVENCIÓN CRIMINALÍSTICA Nº 3812 /2026-DPC."
  tipoIntervencion: TipoIntervencion;
  hecho: string; // "SECUESTRO Y APREHENSION", "CONSTATACIÓN RELACIONADO A SINIESTRO VIAL", etc.
  solicitudHora: string; // "18:28 hs."
  solicitudVia: string; // "telefónica", "radial", "nota escrita", "personal"
  inspeccionFecha: string;
  inspeccionHora: string;
  inspeccionLugar: string;
  direccion?: string; // Lugar de ocurrido
  dependencia: string;
  referencia?: string;
  presentaLesionesLC?: boolean;
  tipoLesionesLC?: string;
  detalleLesionesLC?: string;

  // Inspección Ocular complementaria
  nroIO?: string;
  perito?: string;
  fotografo?: string;
  fotosConformeFotografo?: boolean;
  fotosConfirmadas?: boolean;
  confirmadoPorUsuario?: string;
  fechaConfirmacionFotos?: string;

  // Personal Policial Involucrado en el Hecho
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];

  // Involucrados / Demorados
  involucrados: InvolucradoIntervencion[];

  // Testigos
  testigos: TestigoActa[];

  // Personal Técnico Interviniente
  personalTecnico: {
    peritoAuxiliar: string;
    choferFotografo: string;
    auxiliar: string;
  };

  // En caso de siniestro vial (Accidentológica)
  vehiculosSiniestro?: VehiculoSiniestro[];

  sintesisHecho: string;
  laborCriminalistica: string;
  delegacionId?: string;
  createdAt: string;
}

export interface AsignacionFuncionGuardia {
  id: string;
  funcion: string; // Función primaria (ej: "Oficial de Servicio", "Oficial de Guardia", "Chofer")
  funcionSecundaria?: string; // Función secundaria opcional (ej: "Chofer", "Fotógrafo", "Perito Auxiliar")
  personalNombre: string;
  personalId?: string;
  firmaParte?: boolean; // Si está marcado, este efectivo firma el Parte de Novedades
}

export interface MovilAfectadoGuardia {
  id: string;
  movilId?: string;
  descripcion: string; // Ej. "Móvil 301 - Ford Ranger"
  estado: 'En servicio' | 'Fuera de servicio' | 'En taller';
  kmActual?: number;
  condicionGeneral?: CondicionVehiculo;
  novedadesMecanicas?: string;
  requiereReparacion?: boolean;
  tipoReparacion?: 'Mecánica' | 'Chapa y Pintura' | 'Eléctrica' | 'Neumáticos' | 'Frenos' | 'Service Programado' | 'Otro';
  tallerProveedor?: string;
  costoPresupuesto?: number;
  repuestosCambiados?: string;
}

export interface ForenseEnGuardia {
  id: string;
  medicoNombre: string;
  turno: string;
  horaIngreso: string;
  horaEgreso?: string;
  totalExaminados: number;
  examinadosHastaHs: string;
  observaciones?: string;
}

export interface ParteNovedadesGuardia {
  id: string;
  tipoGuardia?: string; // 'Brigada', 'Servicios - Técnicos', 'Administrativa', 'Pericial', 'Prevención', etc.
  dependencia?: string; // 'Comisaría Seccional Quinta', etc.
  fechaHoraDesde?: string; // e.g. "2026-10-21 08:00:00"
  fechaHoraHasta?: string; // e.g. "2026-10-21 13:00:00"
  fechaInicio: string; // ej. 2026-10-20
  horaInicio: string;  // ej. "19:00"
  fechaFin: string;    // ej. 2026-10-21
  horaFin: string;      // ej. "07:00"
  grupoGuardia: string;
  
  // Tabla de Funciones de Guardia
  funcionesPersonal: AsignacionFuncionGuardia[];

  // Forense de Turno (soporta uno principal para compatibilidad y lista múltiple de relevos)
  forense: {
    medicoNombre: string;
    totalExaminados: number;
    examinadosHastaHs: string;
  };
  forensesTurno?: ForenseEnGuardia[];

  // Móviles Afectados
  movilesAfectados: MovilAfectadoGuardia[];

  // Intervenciones de esta guardia específica
  intervenciones: IntervencionParte[];

  // Tareas de Cibercrimen de guardia (No suman a intervenciones policiales)
  cibercrimenRegistros?: RegistroCibercrimenGuardia[];

  // Conteo de Racionamiento de guardia
  racionamientoCount?: number;

  totalIntervenciones: number;
  observacionesGenerales?: string;
  cerrado: boolean;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegistroCibercrimenGuardia {
  id: string;
  horaRegistro?: string;
  personalACargo: string; // Personal a cargo de la tarea
  dependenciaSolicitante: string; // Dependencia Solicitante
  tareaRealizada: 'Resguardo de Evidencia' | 'Descarga de Filmaciones' | 'Otro' | string; // Tarea realizada
  otraTarea?: string; // Si selecciona otro
  apellidoYNombre?: string; // En caso de Resguardo de Evidencia
  dni?: string; // DNI
  conPersonalPolicialInvolucrado?: boolean; // Especificar si es con personal policial Involucrado
  personalPolicial?: {
    jerarquia?: string;
    plaza?: string;
    unidadRegional?: string;
    destino?: string;
    apellidoYNombre?: string;
    dni?: string;
    rol?: string;
  };
  personalPolicialList?: PersonalPolicialCausa[];
  resumenTarea?: string; // Resumen de la tarea realizada / Síntesis operativa
  observaciones?: string;
}

export interface LineaMembrete {
  id: string;
  texto: string;
  negrita: boolean;
  subrayado: boolean;
  tamano: 'sm' | 'base' | 'lg' | 'xl';
  color: 'azul' | 'negro' | 'gris';
}

export interface ConfiguracionSistema {
  id: string;
  nombreInstitucion: string; // "POLICÍA DE LA PROVINCIA"
  unidadRegional: string;    // "DIRECCIÓN DE POLICÍA CIENTÍFICA"
  dependencia: string;       // "DIVISIÓN CRIMINALÍSTICA Y ACCIDENTOLOGÍA"
  siglasDependencia: string; // "DPC"
  subtituloReportes: string; // "Sistema Integral de Actuaciones y Novedades Operativas"
  logoUrl?: string;
  pieDePagina: string;

  // Membrete Oficial Policial Personalizable (Según Imagen Oficial Formosa / Cibercrimen)
  logoIzquierdoUrl?: string;
  textoDebajoLogoIzquierdo?: string; // ej: '"La seguridad pública es una construcción colectiva"'
  logoDerechoUrl?: string;
  textoDebajoLogoDerecho?: string;   // ej: 'D.G.P.C.'
  lineasMembrete?: LineaMembrete[];
  direccionDependencia?: string;
  contactoDependencia?: string;
  ciudadDependencia?: string;

  // Catálogos configurables
  jerarquias: string[];
  gruposGuardia: string[];
  tiposGuardia?: string[]; // 'Brigada', 'Servicios - Técnicos', 'Administrativa', 'Pericial', 'Prevención'
  medicosForensesCatalogo?: string[]; // Médicos forenses pre-cargados
  tiposRequerimiento: string[];
  tiposOficio: string[];
  juzgadosFiscalias: string[];
  dependenciasPoliciales: string[];
  unidadesRegionales?: string[]; // Catálogo de Unidades Regionales policiales
  destinosPoliciales?: string[]; // Catálogo de Destinos policiales
  hechosCriminalistica: string[];
  hechosAccidentologia?: string[];
  viasSolicitud: string[];
  tiposRecargo: string[];
  condicionesInvolucrado?: string[]; // "Demorado / Aprehendido", "Denunciante", "Damnificado / Víctima", "Testigo", "Imputado", "Conductor", "Acompañante"
  funcionesGuardiaCatalogo?: string[]; // "Oficial de servicio – Perito de turno", "Chofer – Fotógrafo", etc.
  causasReferencia?: string[]; // "S/ Robo Calificado", "S/ Siniestro Vial Grave", "S/ Averiguación de Causal de Muerte", etc.
  tiposLesionCatalogo?: string[]; // "Sin Lesiones", "Leves", "Graves", "Gravísimas", "A Determinar / En Observación"
  ordenColumnasGuardia?: string[]; // Orden personalizable: ['personal', 'moviles', 'lc', 'forense', 'segVial', 'cibercrimen']
  ordenGruposGuardia?: string[]; // Orden personalizable de los grupos/secciones de guardia
  tiposLicenciaCatalogo?: TipoLicenciaConfig[]; // Catálogo de tipos de licencia policial (Anual, Invernal, Extraordinaria, otros)
  tiposMemoCatalogo?: TipoMemoCatalogoItem[]; // Catálogo de tipos de Memos y Notas (Memorándum, Nota V, Nota, personalizados)
  sectoresDependenciaCatalogo?: string[]; // Catálogo de sectores edilicios para Reparaciones y Mantenimiento
  tiposElementosCatalogo?: string[]; // Catálogo de tipos de elementos para Entrega de Elementos
  elementosEntregaCatalogo?: string[]; // Catálogo de elementos/insumos frecuentes para Entrega de Elementos
  elementosPorCategoriaCatalogo?: Record<string, string[]>; // Mapeo Categoría/Tipo -> Elementos/Insumos
  tallasElementosCatalogo?: string[]; // Tallas/talles disponibles para guantes, trajes, indumentaria, etc.
  oficinasInternasCatalogo?: string[]; // Catálogo de oficinas/secciones internas para Entrega de Elementos
  unidadesMedidaCatalogo?: string[]; // Catálogo de unidades de medida para Entrega de Elementos

  // Supabase Sync opcional
  supabaseUrl?: string;
  supabaseAnonKey?: string;
  supabaseSyncHabilitado?: boolean;
  ultimaSincronizacion?: string;

  // Control de Numerador de Intervención Criminalística y Accidentológica
  inicioNroIntervencionCriminalistica?: number; // ej. 3800 o 1
  ultimoNroIntervencionCriminalistica?: number; // ej. 3812
  inicioNroIntervencionAccidentologica?: number; // ej. 2500 o 1
  ultimoNroIntervencionAccidentologica?: number; // ej. 2584
  ultimaHoraIntervencion?: string; // ej. "18:28 hs."

  // Control de Numerador de Inspecciones Oculares (debe comenzar del 1 con opción de reseteo)
  inicioNroIO?: number; // ej. 1
  ultimoNroIO?: number; // ej. 0 (próxima es 1) o número alcanzado

  // Estructura y Orden de Módulos personalizable (Módulos principales y submódulos)
  estructuraModulos?: ModuloEstructuraConfig[];
  estructuraModulosUpdatedAt?: string;

  // Notificaciones y Recordatorios de Mantenimiento de Móviles (RTO y Servis)
  recordatorioRtoDias?: number; // Días previos al vencimiento de RTO para avisar (ej. 30 días)
  intervaloServiceKm?: number; // Cada cuántos km se hace el service (ej. 10000 km)
  recordatorioServiceKm?: number; // A cuántos km antes del service activar aviso (ej. 500 km)

  // Retención y depuración de registros de auditoría (configurable solo por superadmin)
  diasRetencionAuditoria?: number; // ej. 30, 60, 90, 180, 365 días

  // Respaldo automático programado cada X días
  backupAutoHabilitado?: boolean;
  backupIntervaloDias?: number; // ej. 1, 3, 7, 15, 30 días
  backupUltimoFecha?: string; // ISO date string del último respaldo
  backupAutoFormato?: 'json' | 'zip';

  // Delegación a la que pertenece esta configuración
  delegacionId?: string;
}

export type TonalidadModulo = 'azul' | 'esmeralda' | 'violeta' | 'ambar' | 'rojo' | 'cian' | 'slate';

export interface ModuloEstructuraConfig {
  id: string; // ID del módulo / tab o ID del módulo principal agrupador
  label: string; // Título visible del módulo
  desc?: string; // Descripción breve
  orden: number; // Posición numérica de orden
  padreId?: string | null; // ID del módulo padre si es un submódulo (null si es módulo principal)
  visible?: boolean;
  esGrupoPersonalizado?: boolean; // True si es un módulo principal contenedor creado por el usuario (carpeta agrupador)
  iconoPersonalizado?: string; // Icono para la carpeta agrupador (ej. 'folder', 'shield', 'clipboard', 'layers')
  modulosHijosIds?: string[]; // IDs de los submódulos agrupados
  colorTonalidad?: TonalidadModulo; // Tonalidad de color para diferenciación visual
}

export interface GrupoPersonal {
  id: string;
  nombre: string; // ej. "Guardia A", "Guardia B", "Guardia C", "Sección Pericial Norte"
  descripcion?: string;
  color?: string; // clase o color hex
  jefeGrupo?: string; // Oficial / Perito a cargo
  personalIds: string[]; // IDs de miembros asignados
  funcionesSugeridas?: Array<{ funcion: string; personalNombre: string }>;
  activo: boolean;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AccionesRol {
  // Operaciones de Datos / CRUD
  puedeCrear: boolean;            // Crear nuevos registros (expedientes, intervenciones, personal, etc.)
  puedeVer: boolean;              // Visualizar registros y reportes
  puedeModificar: boolean;        // Editar registros existentes
  puedeEliminar: boolean;         // Eliminar registros o datos sensibles

  // Exportación e Impresión
  puedeExportarPdf: boolean;      // Imprimir o exportar documentos oficiales a PDF
  puedeExportarCsv: boolean;      // Exportar planillas a Excel / CSV

  // Privilegios Especiales / Administrativos
  puedeVerOtrasDelegaciones: boolean;        // Conmutar y visualizar datos de otras delegaciones
  puedeModificarActuacionesCargadas: boolean;// Modificar actuaciones/partes/intervenciones ya guardadas/cerradas
  puedeAdministrarModulos: boolean;          // Ordenar y jerarquizar estructura de menú / submódulos
  puedeResetearContadores: boolean;          // Visualizar, ajustar y resetear contadores y numeradores oficiales (LC, SV, IO)
  puedeRecargarOtrasDelegaciones: boolean;   // Asignar recargos operativos a delegaciones ajenas
  puedeGestionarUsuarios: boolean;           // Crear, editar y administrar usuarios y roles
  puedeConfirmarFotografias?: boolean;       // Validar y confirmar cantidad de fotografías en Inspecciones Oculares
  puedeCambiarPasswordOtros?: boolean;       // Cambiar contraseñas de otros usuarios
  puedeGestionar2faOtros?: boolean;          // Activar o desactivar Google Authenticator (2FA) de otros usuarios
  puedeEntregarElementos?: boolean;          // Emitir entregas de elementos (por defecto exclusivo de Dirección General)
  puedeEmitirNovedades?: boolean;            // Emitir avisos o novedades inter-delegaciones

  // Permisos granulares de Nómina de Personal y Grupos de Guardia
  puedeVerDetallePersonal?: boolean;         // Ver legajos completos, DNI, armamento, chalecos y reportes de Personal
  puedeEditarPersonal?: boolean;             // Crear, editar, trasladar y eliminar efectivos en Nómina de Personal
  puedeVerDetalleGrupos?: boolean;           // Ver integrantes detallados, DNI, funciones sugeridas y estadísticas de Grupos
  puedeEditarGrupos?: boolean;               // Crear, editar, asignar efectivos y eliminar Grupos de Guardia
}

export type ColorRol = 'blue' | 'purple' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'cyan' | 'slate';

export interface RolSistema {
  id: string;
  nombre: string;
  descripcion: string;
  color: ColorRol;
  esSistema?: boolean; // Roles predeterminados protegidos contra eliminación involuntaria
  modulosPermitidos: string[]; // Módulos a los que otorga acceso
  acciones: AccionesRol;
  activo: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type RolUsuario =
  | 'Operador'
  | 'Administrador'
  | 'superusuario'
  | 'Jefe'
  | 'Mayoría / Judicial'
  | 'Oficial de Guardia'
  | 'Carga / Editor'
  | 'Solo Lectura (Auditor / Consulta)'
  | string;

export type PerfilAccesoFolio = 'comun' | 'jefe' | 'mayoria_judicial';

export type PrioridadNovedad = 'Normal' | 'Alta' | 'Urgente' | 'Informativa';

export interface AdjuntoArchivo {
  id: string;
  nombre: string;
  tipo: string;
  dataUrl: string;
  tamanoBytes?: number;
  extension?: string;
  contenidoExtraido?: string;
  fecha?: string;
  integrityHash?: string;
}

export interface AvisoNovedad {
  id: string;
  mensaje: string;
  destinatarioDelegacionId: string; // ID de delegación o 'TODAS'
  destinatarioNombre?: string;
  destinatarioDelegacionNombre?: string;
  destinoDelegacionId?: string;
  destinoDelegacionNombre?: string;
  prioridad: PrioridadNovedad;
  origenDelegacionId: string;
  origenDelegacionNombre: string;
  usuarioEmisorId?: string;
  usuarioEmisorNombre?: string;
  remitenteUsuarioId?: string;
  remitenteUsuarioNombre?: string;
  emisorNombre?: string;
  emisorUsername?: string;
  tipo?: string;
  fechaHora?: string;
  leidoPor?: string[];
  leidoPorUsuarios?: string[];
  esTrasladoPersonal?: boolean;
  personalTrasladadoId?: string;
  personalTrasladadoNombre?: string;
  adjuntos?: AdjuntoArchivo[];
  integrityHash?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DelegacionPolicial {
  id: string; // ej: 'del-laguna-blanca', 'del-clorinda'
  nombre: string; // ej: 'DELEGACIÓN POLICÍA CIENTÍFICA LAGUNA BLANCA'
  siglas: string; // ej: 'DPC-LB'
  unidadRegional: string; // ej: 'DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA'
  ciudad: string; // ej: 'Laguna Blanca'
  direccion?: string;
  telefono?: string;
  email?: string;
  logoIzquierdoUrl?: string;
  textoDebajoLogoIzquierdo?: string;
  logoDerechoUrl?: string;
  textoDebajoLogoDerecho?: string;
  lineasMembrete?: LineaMembrete[];
  pieDePagina?: string;
  activo: boolean;
  esPrincipal?: boolean;
  createdAt: string;
}

export interface DispositivoConfiableInfo {
  id: string;
  label: string;
  userAgent?: string;
  ipOrigen?: string;
  createdAt: string;
  lastUsedAt: string;
  expiresAt?: string;
}

export interface UsuarioSistema {
  id: string;
  apellidoYNombre: string;
  email: string;
  username: string; // Nombre de usuario para login
  password?: string; // Solo se envía desde formularios al crear/cambiar; nunca se persiste ni retorna en claro
  passwordHash?: string; // Hash scrypt almacenado exclusivamente en servidor
  offlineVerifier?: string; // Verificador salado local para acceso PWA offline
  totpEnabled?: boolean; // Autenticación en 2 pasos (Google Authenticator)
  totpSecret?: string; // Solo en servidor
  totpPendingSecret?: string; // Solo en servidor durante configuración
  totpBackupCodesHashes?: string[]; // Solo en servidor
  totpActivatedAt?: string;
  trustedDevices?: DispositivoConfiableInfo[]; // Dispositivos de confianza registrados (sin tokenHash en cliente)
  delegacionId: string; // Delegación primaria asignada
  rol: RolUsuario; // 'Operador' | 'Administrador' | 'superusuario' | 'Oficial de Guardia' | 'Carga / Editor' | 'Solo Lectura (Auditor / Consulta)'
  rolId?: string; // ID del RolSistema vinculado
  puedeVerOtrasDelegaciones: boolean;
  delegacionesPermitidas?: string[]; // IDs de delegaciones adicionales que puede ver
  modulosPermitidos: string[]; // Módulos a los que tiene acceso
  configSeccionesPermitidas?: string[]; // Secciones específicas visibles dentro de Configuración
  puedeEliminar: boolean; // Si tiene permisos para borrar registros
  puedeCrear?: boolean; // Permiso para carga de registros nuevos
  puedeModificar?: boolean; // Permiso para editar registros
  esSoloLectura?: boolean; // Si es usuario de solo lectura / consulta

  // Acciones / permisos granulares
  accionesPersonalizadas?: Partial<AccionesRol>;

  // Permiso específico: Modificar actuaciones/intervenciones ya cargadas en Parte de Novedades, Inspecciones Oculares e Intervenciones
  puedeModificarActuacionesCargadas?: boolean;

  // Permiso específico: Administrar módulos, ordenarlos y definirlos como submódulos
  puedeAdministrarModulos?: boolean;

  // Permiso específico: Resetear o modificar contadores oficiales
  puedeResetearContadores?: boolean;

  // Permiso específico: Cargar o asignar recargos a otras delegaciones
  puedeRecargarOtrasDelegaciones?: boolean;

  // Permiso específico: Administrar cuentas de usuarios y roles
  puedeGestionarUsuarios?: boolean;

  // Permiso específico: Validar y confirmar cantidad de fotografías en Inspecciones Oculares
  puedeConfirmarFotografias?: boolean;

  // Permiso específico: Emitir avisos o novedades inter-delegaciones
  puedeEmitirNovedades?: boolean;

  // Permiso específico: Cambiar contraseñas de otros usuarios
  puedeCambiarPasswordOtros?: boolean;

  // Permiso específico: Activar o desactivar 2FA (Google Authenticator) de otros usuarios
  puedeGestionar2faOtros?: boolean;

  // Permiso específico: Emitir entregas de elementos a Delegaciones u Oficinas (por defecto solo Dirección General)
  puedeEntregarElementos?: boolean;

  // Permisos granulares de Nómina de Personal y Grupos de Guardia
  puedeVerDetallePersonal?: boolean;
  puedeEditarPersonal?: boolean;
  puedeVerDetalleGrupos?: boolean;
  puedeEditarGrupos?: boolean;

  // Tipos o series de folios ocultos/quitados en Memos y Notas para este usuario
  tiposMemosOcultos?: string[];

  // Perfil de acceso para visibilidad de Tipo / Serie de Folio ('comun' | 'jefe' | 'mayoria_judicial')
  perfilFolio?: PerfilAccesoFolio;

  activo: boolean;
  debeCambiarPassword?: boolean;
  dni?: string;
  nombre?: string; // Compatibilidad
  ultimoAcceso?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface RegistroAuditoria {
  id: string;
  fechaHora: string; // ISO string
  usuarioId: string;
  username: string;
  apellidoYNombre: string;
  rol: RolUsuario | string;
  delegacionId: string;
  delegacionNombre?: string;
  modulo: string; // "Recargos", "Guardias", "Inspecciones", "Contadores", "Usuarios", "Expedientes", etc.
  accion: 'CREAR' | 'MODIFICAR' | 'ELIMINAR' | 'LOGIN' | 'RESETEO_CONTADOR' | 'CAMBIO_PASSWORD' | 'TRASLADO' | 'OTRO';
  descripcion: string;
  detalles?: string;
  ipOrigen?: string;
  integrityHash?: string;
}

export interface SerieNumerario {
  id: string;
  nombre: string; // ej: "Memorandum", "Nota V", "Oficio J", "Oficio V", "Memorandum R", "Radiograma"
  prefijo: string; // ej: "Memorandum N°", "Nota V N°", "Oficio J N°"
  orden?: number; // Orden personalizable por usuarios Jefe
  anio: number; // ej: 2026
  limiteFolios: number; // ej: 1000, ampliable +100
  columnas: number; // 20
  color: string; // ej: "blue", "indigo", "emerald", "amber", "purple", "rose"
  delegacionId?: string;
  descripcion?: string;
  perfilesVisibles?: PerfilAccesoFolio[];
  createdAt: string;
  updatedAt?: string;
}

export interface FolioAsignado {
  id: string;
  serieId: string;
  numero: number; // ej: 15
  codigoCaratula: string; // ej: "Oficio J N° 15/2026"
  caratulaPersonalizada?: string;
  categoriaDocumento: string; // "Oficio Judicial", "Memorándum", "Nota Interna", "Expediente", "Circular", etc.
  anio: number;
  asunto: string;
  destinatario: string;
  solicitante?: string;
  observaciones?: string;
  esRango?: boolean;
  rangoGrupoId?: string;
  rangoDesde?: number;
  rangoHasta?: number;
  usuarioRegistro?: string;
  fechaAsignacion: string; // YYYY-MM-DD
  horaAsignacion?: string;
  delegacionId?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface AccidentologiaRegistro {
  id: string;
  codigo: string; // ej: "Ene-01", "Feb-02", "Oct-01"
  delegacionId?: string;
  intervencionId?: string; // Vinculación a intervención si fue autogenerada
  parteId?: string;

  // 1° Módulo: Siniestros Viales con Personal Policial Involucrado
  fecha: string; // YYYY-MM-DD
  dia: string; // "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
  localidad: string;
  lugarOcurrido: string;
  horarioOcurrido: string; // "08:30" o "08:30 hs."
  dependenciaInterviniente: string;
  tipoSiniestro: string; // "Colisión", "Despiste", "Vuelco", "Caída", "Atropello"
  zona: string; // "Urbana", "Suburbana", "Rural", "Ruta"
  tipoVia: 'RECTA' | 'INTERSECCIÓN' | 'ROTONDA' | string;
  tipoCalzada: 'Asfalto' | 'Tierra' | 'Ripio' | string;
  estadoCalzada: 'Bueno' | 'Regular' | 'Malo' | string;
  senalizacion: 'SI' | 'NO' | string;
  anguloVisual: 'Bueno' | 'Regular' | 'Malo' | string;
  iluminacion: 'Bueno' | 'Regular' | 'Malo' | string;
  estadoClima: string; // "Despejado", "Lluvia", "Neblina", "Viento fuerte", etc.
  observacionesSiniestro?: string;

  // 2° Módulo: Datos Generales
  jerarquia: string;
  apellidoYNombre: string;
  edad: number | string;
  destino: string;
  unidadRegional: string;
  situacionLaboral: 'LIC.' | 'ACTIVO' | 'RETIRO' | 'A DISP. D1' | string;
  situacionServicio: 'ENTRANTE' | 'SALIENTE' | 'LICENCIA' | 'FRANCO' | string;
  tipoServicio: 'ENTRANTE' | 'SALIENTE' | 'FRANCO' | string;
  vestimenta: 'UNIFORMADO' | 'CIVIL' | string;
  tipoLesiones: string; // "Sin Lesiones", "Leves", "Graves", "Gravísimas", "Óbito"
  alcohotest: string; // "0.00 g/l (Negativo)", "Positivo 0.45 g/l", "No se realizó"
  observacionesPersonal?: string;
  personalPolicialAdicional?: PersonalPolicialCausa[];

  // 3° Módulo: Rodados
  tipoRodadoPolicial: string;
  tipoRodadoOtros: string;
  otrosInvolucrados: string; // "Ninguno", "Animales", "Postes", etc.
  cascoPolicial: string; // "Colocado", "No colocado", "No aplica"
  cascoOtro: string; // "Colocado", "No colocado", "No aplica"
  resultadoPolicial: 'EMBESTIDO' | 'EMBISTENTE' | string;
  persPolHuellas: 'FRENADA' | 'DERRAPE' | 'SIN HUELLAS' | string;
  personalPolicialDinamica: 'CAIDA' | 'ARRASTRE' | 'IMPACTO DIRECTO' | string;
  evidencias: string;

  // Estado de completitud: si falta tipo de lesiones o alcohotest
  faltaDatos?: boolean;
  datosPendientes?: string[]; // ej: ['tipoLesiones', 'alcohotest']

  createdAt: string;
  updatedAt: string;
}

export type EstadoCharlaPrevencion = 'Programada' | 'Realizada' | 'Reprogramada' | 'Suspendida';

export interface CharlaPrevencion {
  id: string;
  fecha: string; // YYYY-MM-DD (mostrado como DD/MM/AAAA)
  hora: string; // HH:mm
  localidad: string;
  lugarInstitucion: string;
  tema: string;
  disertantePersonalId?: string;
  disertanteNombre: string;
  disertanteJerarquia?: string;
  delegacionId: string;
  delegacionNombre?: string;
  observaciones?: string;
  estado: EstadoCharlaPrevencion;
  adjuntos?: AdjuntoArchivo[];
  creadoPorUsuario?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface DisertanteAcademia {
  id: string;
  personalId?: string;
  nombre: string;
  jerarquia?: string;
  dependencia?: string;
  esManual?: boolean;
}

export interface CharlaAcademia {
  id: string;
  fecha: string; // YYYY-MM-DD (mostrado como DD/MM/AAAA)
  hora: string; // HH:mm
  tema: string;
  participantesGrupos: string[]; // Ej: ["Dirección General", "Delegación Nueva Formosa"]
  disertantes: DisertanteAcademia[]; // Uno o más disertantes
  informeReunion: string; // Desarrollo / acta / informe de la reunión
  delegacionId: string;
  delegacionNombre?: string;
  adjuntos?: AdjuntoArchivo[];
  creadoPorUsuario?: string;
  createdAt: string;
  updatedAt?: string;
}

export type TipoTrabajoDependencia =
  | 'Reparación'
  | 'Mantenimiento'
  | 'Mejora / Ampliación'
  | 'Instalación / Servicio';

export type EstadoReparacionDependencia =
  | 'Finalizada'
  | 'En Ejecución'
  | 'Pendiente / Solicitada';

export interface ReparacionDependencia {
  id: string;
  fecha: string; // YYYY-MM-DD (mostrado como DD/MM/AAAA)
  tipoTrabajo: TipoTrabajoDependencia | string;
  sectorArea: string; // Ej: Guardia de Prevención, Sala de Pericias, Sanitarios, Instalación Eléctrica, Patio, Techos, etc.
  tareaRealizada: string;
  responsableEjecucion?: string; // Personal policial o prestador/contratista externo
  personalResponsableId?: string;
  materialesUtilizados?: string;
  costoEstimado?: number;
  estado: EstadoReparacionDependencia | string;
  observaciones?: string;
  imagenes?: AdjuntoArchivo[]; // Evidencia fotográfica / comprobantes adjuntos
  delegacionId: string;
  delegacionNombre?: string;
  creadoPorUsuario?: string;
  createdAt: string;
  updatedAt?: string;
}

export type DestinoTipoEntrega = 'Delegación Policial' | 'Oficina / Sección Interna';

export type EstadoEntregaElemento = 'Entregado' | 'Recibido Conforme' | 'Pendiente';

export interface EntregaElemento {
  id: string;
  fecha: string; // YYYY-MM-DD (mostrado como DD/MM/AAAA)
  hora: string; // HH:mm
  tipo: string; // Ej: Descartables / Bioseguridad, Higiene y Desinfección, Soportes Ópticos CD/DVD, etc.
  elemento: string; // Ej: Guantes de Látex, Alcohol Etílico, Discos CD-R / DVD-R, etc.
  cantidad: number;
  unidad: string; // Ej: Unidades, Cajas, Paquetes, Litros, Resmas, Kits
  destinoTipo: DestinoTipoEntrega;
  destinoDelegacionId?: string;
  destinoDelegacionNombre?: string;
  destinoOficina?: string; // Cuando se entrega a una oficina/sección interna de la Delegación Central
  personalRecibeId?: string;
  personalRecibeNombre: string;
  personalRecibeJerarquia?: string;
  personalRecibeDni?: string;
  personalEntregaNombre?: string;
  nroRemito?: string;
  estadoEntrega: EstadoEntregaElemento | string;
  observaciones?: string;
  elementoDisponibleId?: string; // Vínculo opcional con módulo Elementos Disponibles
  cantidadDescontadaStock?: number; // Unidades descontadas automáticamente del stock
  delegacionId: string; // Delegación emisora (por defecto Dirección General)
  delegacionOrigenNombre?: string;
  creadoPorUsuario?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ElementoDisponible {
  id: string;
  codigo?: string; // Código interno / SKU opcional
  tipo: string; // Categoría (Bioseguridad, Librería, Higiene, etc.)
  elemento: string; // Nombre del elemento / insumo
  talla?: string; // Talla / talle opcional (ej: XS, S, M, L, XL, XXL)
  variante?: string; // Subtipo / variante opcional (ej: Líquido 70%, En Gel, Sin polvo)
  marcaPresentacion?: string; // Ej: "Caja x 100 un.", "Bidón 5L"
  lote?: string; // Número de lote opcional
  stockTotalIngresado: number; // Acumulado histórico ingresado
  stockDisponible: number; // Stock real actual disponible para entregar
  unidad: string; // Unidades, Cajas, Paquetes, Litros, Resmas, etc.
  stockMinimo?: number; // Alerta de reposición
  fechaIngreso?: string; // YYYY-MM-DD
  fechaVencimiento?: string; // YYYY-MM-DD (opcional)
  ubicacionDeposito?: string; // Ej: "Estante A2 - Depósito Central"
  proveedorOrigen?: string; // Proveedor o dependencia remitente
  observaciones?: string;
  delegacionId: string;
  delegacionNombre?: string;
  creadoPorUsuario?: string;
  createdAt: string;
  updatedAt?: string;
}

// --- CONFIGURACIÓN GLOBAL DE PDF (ORIENTACIÓN, PAPEL Y VISTA PREVIA) ---
export type PdfOrientation = 'portrait' | 'landscape';
export type PdfPaperSize = 'a4' | 'oficio' | 'legal' | 'letter';

export interface PdfExportOptions {
  orientation: PdfOrientation;
  paperSize: PdfPaperSize;
}

// --- MÓDULO: RÉGIMEN DE LICENCIAS POLICIALES ---
export interface TipoLicenciaConfig {
  id: string;
  nombre: string; // "Anual", "Invernal", "Extraordinaria", "Excepcional", etc.
  esDefault?: boolean;
  descuentaSaldoAnual: boolean; // Si imputa días contra los saldos disponibles por año (Anual = true)
  modoComputo?: 'habiles' | 'corridos'; // 'habiles' (Art. 7 / Invernal / Matrimonio) o 'corridos' (resto Extraord./Excepc.)
  diasSugeridos?: number;
  articuloReglamento?: string;
  activo: boolean;
}

export interface ImputacionAnioLicencia {
  anio: number;
  dias: number;
}

export interface LicenciaPolicial {
  id: string;
  personalId: string;
  // Campos estrictamente heredados de Personal y Legajo:
  jerarquia: string;
  apellidoYNombre: string;
  dni: string;
  fechaIngreso?: string;
  antiguedadAnios: number; // Solamente años (sin meses)

  tipoLicencia: string; // 'Anual' | 'Invernal' | 'Extraordinaria' | 'Excepcional' | personalizado
  subtipoLicencia?: string; // ej. 'matrimonio', 'fallecimiento', 'maternidad', 'asuntos_personales', etc.
  subtipoEtiqueta?: string; // Etiqueta legible del causal (ej. 'Fallecimiento (Art. 47 inc. a)')
  articuloReglamento?: string; // ej. 'Art. 7', 'Art. 47 inc. a', 'Art. 62'
  modoComputo?: 'habiles' | 'corridos'; // Hábiles administrativos vs Días corridos
  parentescoFallecimiento?: string; // Art. 47: Cónyuge, Padre/Madre, Hermano/a, etc.
  opcionReglamentaria?: string; // Modalidad específica (ej. '45 pre / 105 post', 'Inc. a) No Policial', etc.)
  autoridadConcesion?: string; // Jefe de Dependencia, Sanidad Policial, Jefatura de Policía, Poder Ejecutivo Provincial
  esSinGoceHaberes?: boolean; // Art. 62 (no computable para antigüedad, retiro o ascenso)

  fechaSalida: string; // YYYY-MM-DD
  diasHabilesSolicitados: number; // Cantidad de días de licencia (hábiles o corridos según modoComputo)
  // Viaje / traslado por vía terrestre (Art. 11)
  incluyeViajeTerrestre?: boolean;
  distanciaKm?: number;
  diasViajeArt11: number; // 0, 1..5 días según Art. 11

  // Calculados automáticamente teniendo en cuenta feriados y días hábiles (o días corridos)
  fechaFinLicencia: string; // YYYY-MM-DD (último día de licencia)
  fechaReanudacion: string; // YYYY-MM-DD (día de reintegro)
  horaReanudacion: string; // "08:00"

  // Lógica de imputación multi-año
  imputacionAnios: ImputacionAnioLicencia[];
  anioReferenciaDefault?: number;

  // Interrupción Art. 15
  fueInterrumpida: boolean;
  fechaInterrupcion?: string; // YYYY-MM-DD
  motivoInterrupcion?: string; // Art. 15
  diasEfectivamenteGozados?: number;
  diasRestituidos?: number;

  observaciones?: string;
  disposicionNro?: string;
  delegacionId?: string;
  usuarioRegistro?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SaldoLicenciaAnio {
  id: string; // `${personalId}_${anio}`
  personalId: string;
  anio: number;
  diasCorrespondientes: number; // Calculado según Art. 7 (14 a 49 días hábiles) o ajustado
  diasUsados: number;
  vencido: boolean;
  fechaVencimiento?: string;
  motivoVencimiento?: string;
  observaciones?: string;
  delegacionId?: string;
  createdAt: string;
  updatedAt: string;
}

export type TipoFeriado = 'Nacional' | 'Provincial' | 'No Laborable' | 'Asueto';

export interface FeriadoDiaNoLaborable {
  id: string;
  fecha: string; // YYYY-MM-DD
  nombre: string;
  tipo: TipoFeriado | string;
  origen?: 'Manual' | 'Sistema' | 'URL' | 'Imagen';
  urlFuente?: string;
  delegacionId?: string;
  createdAt: string;
  updatedAt?: string;
}

// --- MÓDULO: MEMOS Y NOTAS ---
export type MemoNotaEstado = 'Borrador' | 'Emitido' | 'Enviado' | 'Recepcionado' | 'Archivado';

export interface TipoMemoCatalogoItem {
  id: string;
  nombre: string; // ej. "Memorándum", "Nota V", "Nota", "Nota Interna", "Circular"
  prefijo?: string; // ej. "Mem. N°", "Nota V N°", "Nota N°"
  esDefault?: boolean;
  activo: boolean;
  perfilesVisibles?: PerfilAccesoFolio[];
}

export interface MemoNota {
  id: string;
  tipo: string; // Memorándum, Nota V, Nota, serie de Control de Folios, o personalizado
  serieFolioId?: string; // Vinculación con SerieNumerario de Control de Folios
  serieFolioNombre?: string;
  folioId?: string; // Vinculación opcional con FolioAsignado de Control de Folios
  nroFolioMemo: string; // N° Folio / Memo (ej. "Mem. N° 015/2026")
  anio?: number;
  fecha: string; // YYYY-MM-DD
  asunto: string;
  destino: string;
  remitenteArea?: string;
  estado: MemoNotaEstado | string;
  prioridad?: 'Normal' | 'Urgente' | 'Reservado' | string;
  archivoNombre?: string;
  archivoMimeType?: string;
  archivoExtension?: string;
  archivoTamanoBytes?: number;
  archivoDataUrl?: string;
  adjuntos?: AdjuntoArchivo[];
  contenidoExtraido?: string; // Texto extraído de .docx / .txt / .pdf para búsqueda por contenido
  observaciones?: string;
  ocultoParaUsuariosIds?: string[]; // Usuarios específicos que no deben visualizar este registro
  delegacionId?: string;
  delegacionNombre?: string;
  usuarioRegistroId?: string;
  usuarioRegistroNombre?: string;
  integrityHash?: string;
  createdAt: string;
  updatedAt: string;
}

// --- MÓDULO: INVENTARIO Y CAMBIO DE JEFE ---
export type CategoriaInventarioBien =
  | 'Equipamiento Pericial y Criminalístico'
  | 'Informática y Comunicaciones'
  | 'Mobiliario y Oficina'
  | 'Armamento y Protección'
  | 'Vehículos y Movilidad'
  | 'Instrumental Forense / Laboratorio'
  | 'Documentación y Libros Oficiales'
  | 'Infraestructura e Inmuebles'
  | 'Otros Bienes';

export type EstadoConservacionBien =
  | 'Muy Bueno'
  | 'Bueno'
  | 'Regular'
  | 'Malo / Deteriorado'
  | 'Fuera de Servicio'
  | 'En Reparación';

export type SituacionPatrimonialBien =
  | 'En Uso / Operativo'
  | 'En Depósito / Resguardo'
  | 'Asignado a Personal'
  | 'En Reparación / Taller'
  | 'Baja Patrimonial';

export interface InventarioBien {
  id: string;
  nroInventario: string;
  categoria: CategoriaInventarioBien | string;
  denominacion: string;
  marcaModelo?: string;
  nroSerie?: string;
  cantidad: number;
  unidad?: string;
  estadoConservacion: EstadoConservacionBien | string;
  situacionPatrimonial: SituacionPatrimonialBien | string;
  ubicacionSector: string;
  responsableId?: string;
  responsableNombre?: string;
  fechaAlta: string;
  ultimaVerificacionFecha?: string;
  verificadoOk?: boolean;
  valorEstimado?: number;
  origenModulo?: 'manual' | 'moviles' | 'personal_armamento' | 'personal_chalecos' | 'control_folios';
  origenModuloRefId?: string;
  observaciones?: string;
  adjuntos?: AdjuntoArchivo[];
  delegacionId: string;
  delegacionNombre?: string;
  usuarioRegistro?: string;
  createdAt: string;
  updatedAt: string;
}

export type EstadoRecepcionActaItem = 'Conforme' | 'Con Observación' | 'Faltante';

export interface ActaCambioJefeItemSnapshot {
  bienId: string;
  nroInventario: string;
  categoria: string;
  denominacion: string;
  marcaModeloSerie?: string;
  cantidad: number;
  unidad?: string;
  estadoConservacion: string;
  ubicacionSector: string;
  estadoRecepcion: EstadoRecepcionActaItem;
  observacion?: string;
}

export type TipoCambioJefe =
  | 'Cambio de Jefatura Titular'
  | 'Relevo Interino / Licencia'
  | 'Entrega Parcial / Auditoría'
  | 'Apertura de Inventario';

export type EstadoActaCambioJefe =
  | 'Borrador / En Preparación'
  | 'Cerrada y Firmada'
  | 'Anulada';

export interface PersonaActaAutoridad {
  personalId?: string;
  jerarquia: string;
  apellidoYNombre: string;
  dni?: string;
  cargo?: string;
}

export interface SituacionOperativaActa {
  efectivosActivos: number;
  efectivosLicencia: number;
  movilesOperativos: number;
  movilesTallerFueraServicio: number;
  expedientesPendientes: number;
  casosFaltaOficioPendientes: number;
  librosFoliosActivos: number;
  llavesSellosYValores?: string;
}

export interface ActaCambioJefe {
  id: string;
  nroActa: string;
  fecha: string;
  hora: string;
  tipoCambio: TipoCambioJefe | string;
  estado: EstadoActaCambioJefe | string;
  dependenciaNombre: string;
  jefeSaliente: PersonaActaAutoridad;
  jefeEntrante: PersonaActaAutoridad;
  veedorSuperior?: PersonaActaAutoridad;
  situacionOperativa: SituacionOperativaActa;
  itemsVerificados: ActaCambioJefeItemSnapshot[];
  totalBienesActa: number;
  totalConformes: number;
  totalObservados: number;
  totalFaltantes: number;
  observacionesGenerales?: string;
  adjuntos?: AdjuntoArchivo[];
  delegacionId: string;
  delegacionNombre?: string;
  creadoPorUsuario?: string;
  fechaCierre?: string;
  integrityHash?: string;
  createdAt: string;
  updatedAt: string;
}

