import React, { useState, useEffect } from 'react';
import {
  AccidentologiaRegistro,
  Personal,
  IntervencionParte,
  ConfiguracionSistema,
  DelegacionPolicial,
  PersonalPolicialCausa,
} from '../../types/police';
import {
  X,
  Car,
  Shield,
  FileText,
  AlertTriangle,
  User,
  Clock,
  MapPin,
  Calendar,
  Sparkles,
  Layers,
  CheckCircle2,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import {
  getPersonalPolicialEfectivos,
  hasEfectivoData,
} from '../../utils/personalPolicialUtils';
import { SearchableSelect } from '../common/SearchableSelect';

interface AccidentologiaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (registro: AccidentologiaRegistro) => void;
  registroEditar?: AccidentologiaRegistro | null;
  personalList?: Personal[];
  intervencionesList?: IntervencionParte[];
  config: ConfiguracionSistema;
  activeDelegacionId?: string;
  delegacionesList?: DelegacionPolicial[];
  registrosExistentes?: AccidentologiaRegistro[];
}

const MESES_ABREV = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const DIAS_SEMANA = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];

// Función para calcular código correlativo mensual ej: Ene-01, Feb-02
export function calcularCodigoMensual(fechaStr: string, registros: AccidentologiaRegistro[], idActual?: string): string {
  const d = fechaStr ? new Date(fechaStr + 'T12:00:00') : new Date();
  const mesIdx = isNaN(d.getTime()) ? new Date().getMonth() : d.getMonth();
  const mesTag = MESES_ABREV[mesIdx] || 'Ene';
  const anio = isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();

  // Filtrar registros del mismo mes y año
  const registrosDelMes = (registros || []).filter((r) => {
    if (idActual && r.id === idActual) return false;
    const rDate = new Date(r.fecha + 'T12:00:00');
    return !isNaN(rDate.getTime()) && rDate.getMonth() === mesIdx && rDate.getFullYear() === anio;
  });

  const correlativo = registrosDelMes.length + 1;
  const numPad = correlativo < 10 ? `0${correlativo}` : `${correlativo}`;
  return `${mesTag}-${numPad}`;
}

export const AccidentologiaModal: React.FC<AccidentologiaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  registroEditar,
  personalList = [],
  intervencionesList = [],
  config,
  activeDelegacionId = 'del-laguna-blanca',
  delegacionesList = [],
  registrosExistentes = [],
}) => {
  const hoyStr = new Date().toISOString().slice(0, 10);
  const diaHoy = DIAS_SEMANA[new Date().getDay()];

  // Form state inicial
  const [formData, setFormData] = useState<AccidentologiaRegistro>(() => {
    if (registroEditar) return { ...registroEditar };
    return {
      id: `acc-${Date.now()}`,
      codigo: calcularCodigoMensual(hoyStr, registrosExistentes),
      delegacionId: activeDelegacionId,
      fecha: hoyStr,
      dia: diaHoy,
      localidad: config.ciudadDependencia || 'Laguna Blanca',
      lugarOcurrido: '',
      horarioOcurrido: '08:00 hs.',
      dependenciaInterviniente: config.dependencia || 'Comisaría Seccional Laguna Blanca',
      tipoSiniestro: 'Colisión por alcance',
      zona: 'Urbana',
      tipoVia: 'RECTA',
      tipoCalzada: 'Asfalto',
      estadoCalzada: 'Bueno',
      senalizacion: 'SI',
      anguloVisual: 'Bueno',
      iluminacion: 'Bueno',
      estadoClima: 'Despejado',
      observacionesSiniestro: '',

      // 2° Módulo
      jerarquia: 'Oficial Principal',
      apellidoYNombre: '',
      edad: 32,
      destino: config.dependencia || 'Delegación Policía Científica',
      unidadRegional: config.unidadRegional || 'UR-4',
      situacionLaboral: 'ACTIVO',
      situacionServicio: 'ENTRANTE',
      tipoServicio: 'ENTRANTE',
      vestimenta: 'UNIFORMADO',
      tipoLesiones: 'Sin Lesiones',
      alcohotest: '0.00 g/l (Negativo)',
      observacionesPersonal: '',

      // 3° Módulo
      tipoRodadoPolicial: 'Motocicleta oficial',
      tipoRodadoOtros: 'Automóvil particular',
      otrosInvolucrados: 'Ninguno',
      cascoPolicial: 'Colocado',
      cascoOtro: 'No aplica',
      resultadoPolicial: 'EMBESTIDO',
      persPolHuellas: 'FRENADA',
      personalPolicialDinamica: 'CAIDA',
      evidencias: '',

      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const [activeTabSub, setActiveTabSub] = useState<'modulo1' | 'modulo2' | 'modulo3'>('modulo1');
  const [selectedIntervId, setSelectedIntervId] = useState<string>('');

  // Actualizar día y código si cambia la fecha y es nuevo registro
  const handleFechaChange = (newFecha: string) => {
    const d = new Date(newFecha + 'T12:00:00');
    const nuevoDia = !isNaN(d.getTime()) ? DIAS_SEMANA[d.getDay()] : formData.dia;
    const nuevoCod = !registroEditar
      ? calcularCodigoMensual(newFecha, registrosExistentes, formData.id)
      : formData.codigo;

    setFormData((prev) => ({
      ...prev,
      fecha: newFecha,
      dia: nuevoDia,
      codigo: nuevoCod,
    }));
  };

  // Autocompletar desde intervención seleccionada
  const handleImportFromIntervencion = (intervId: string) => {
    setSelectedIntervId(intervId);
    const interv = intervencionesList.find((i) => i.id === intervId);
    if (!interv) return;

    const fechaInterv = interv.inspeccionFecha || formData.fecha;
    const horaInterv = interv.inspeccionHora ? `${interv.inspeccionHora} hs.` : formData.horarioOcurrido;
    const lugarInterv = interv.inspeccionLugar || interv.direccion || '';
    const depInterv = interv.dependencia || formData.dependenciaInterviniente;

    // Detectar todos los efectivos policiales involucrados en la intervención
    const efectivosInterv = getPersonalPolicialEfectivos(interv);
    const pol = efectivosInterv[0] || interv.personalPolicial;
    const polExtras = efectivosInterv.slice(1);
    const veh = interv.vehiculosSiniestro?.[0];

    setFormData((prev) => ({
      ...prev,
      intervencionId: interv.id,
      fecha: fechaInterv,
      dia: !isNaN(new Date(fechaInterv + 'T12:00:00').getTime())
        ? DIAS_SEMANA[new Date(fechaInterv + 'T12:00:00').getDay()]
        : prev.dia,
      codigo: !registroEditar
        ? calcularCodigoMensual(fechaInterv, registrosExistentes, prev.id)
        : prev.codigo,
      lugarOcurrido: lugarInterv || prev.lugarOcurrido,
      horarioOcurrido: horaInterv,
      dependenciaInterviniente: depInterv,
      tipoSiniestro: interv.hecho || prev.tipoSiniestro,
      observacionesSiniestro: interv.sintesisHecho || prev.observacionesSiniestro,
      // Si tiene datos del personal policial principal
      jerarquia: pol?.jerarquia || prev.jerarquia,
      apellidoYNombre: pol?.apellidoYNombre || prev.apellidoYNombre,
      destino: pol?.destino || pol?.dependenciaRevista || prev.destino,
      unidadRegional: pol?.unidadRegional || prev.unidadRegional,
      tipoLesiones: pol?.tipoLesion || prev.tipoLesiones,
      alcohotest: pol?.alcohotest || prev.alcohotest,
      personalPolicialAdicional: polExtras.length > 0 ? polExtras : prev.personalPolicialAdicional,
      // Si tiene rodados
      tipoRodadoPolicial: pol?.tipoRodado || veh?.tipo || prev.tipoRodadoPolicial,
      tipoRodadoOtros: veh ? `${veh.marca || ''} ${veh.modelo || ''} (${veh.tipo})`.trim() : prev.tipoRodadoOtros,
      evidencias: interv.laborCriminalistica || prev.evidencias,
    }));
  };

  // Autocompletar desde nómina de personal
  const handleSelectPersonal = (persId: string) => {
    const p = personalList.find((it) => it.id === persId);
    if (!p) return;
    setFormData((prev) => ({
      ...prev,
      jerarquia: p.jerarquia,
      apellidoYNombre: p.apellidoYNombre,
      destino: p.seccionGrupo || prev.destino,
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.lugarOcurrido.trim()) {
      alert('Debe ingresar el Lugar de Ocurrido (Calle / Ruta / Altura)');
      setActiveTabSub('modulo1');
      return;
    }
    if (!formData.apellidoYNombre.trim()) {
      alert('Debe ingresar el Apellido y Nombre del Personal Policial Involucrado');
      setActiveTabSub('modulo2');
      return;
    }
    const adicionalesValidos = (formData.personalPolicialAdicional || []).filter((p) =>
      hasEfectivoData(p)
    );
    onSave({
      ...formData,
      personalPolicialAdicional:
        adicionalesValidos.length > 0 ? adicionalesValidos : undefined,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col my-4 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Encabezado del Modal con Código y Delegación */}
        <div className="bg-gradient-to-r from-blue-950 via-slate-900 to-indigo-950 text-white p-4 flex items-center justify-between border-b border-blue-900 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/30 rounded-xl border border-blue-400/30">
              <Car className="w-5 h-5 text-blue-300" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold tracking-tight">
                  {registroEditar ? 'Editar Registro de Accidentología' : 'Nuevo Registro de Accidentología Vial'}
                </h2>
                <span className="bg-amber-400 text-slate-950 px-2.5 py-0.5 rounded-full text-xs font-black font-mono shadow-xs">
                  CÓDIGO: {formData.codigo}
                </span>
              </div>
              <p className="text-xs text-blue-200 mt-0.5">
                Una intervención completa simultáneamente los tres módulos de investigación pericial.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Autocompletado rápido desde Intervención */}
        {intervencionesList.length > 0 && (
          <div className="bg-blue-50/80 px-4 py-2.5 border-b border-blue-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-1.5 text-blue-950 font-semibold shrink-0">
              <Sparkles className="w-4 h-4 text-blue-700" />
              <span>Autocompletar desde Intervención de Guardia:</span>
            </div>
            <SearchableSelect
              size="sm"
              value={selectedIntervId}
              onChange={(val) => handleImportFromIntervencion(val)}
              options={intervencionesList.map((iv) => ({
                value: iv.id,
                label: `#${iv.nroCorrelativo || 'S/N'} (${iv.inspeccionFecha}) - ${iv.hecho}`,
                sublabel: iv.direccion || iv.inspeccionLugar || iv.dependencia,
              }))}
              placeholder="Buscar intervención por N°, fecha, hecho o lugar..."
              allowCustom={false}
              className="w-full sm:w-[430px]"
            />
          </div>
        )}

        {/* Pestañas de Navegación de los 3 Módulos */}
        <div className="flex border-b border-slate-200 bg-slate-100/70 p-1.5 gap-1 shrink-0 text-xs font-bold">
          <button
            type="button"
            onClick={() => setActiveTabSub('modulo1')}
            className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTabSub === 'modulo1'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>1° Módulo: Siniestro Vial</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTabSub('modulo2')}
            className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTabSub === 'modulo2'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>2° Módulo: Datos Generales (Efectivo)</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTabSub('modulo3')}
            className={`flex-1 py-2 px-3 rounded-lg flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              activeTabSub === 'modulo3'
                ? 'bg-blue-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-white/60 hover:text-slate-900'
            }`}
          >
            <Car className="w-3.5 h-3.5" />
            <span>3° Módulo: Rodados & Dinámica</span>
          </button>
        </div>

        {/* Contenido scrolleable del formulario */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-6 text-xs space-y-4">
          {/* ======================================================== */}
          {/* PRIMER MÓDULO: SINIESTROS VIALES CON PERS. POLICIAL */}
          {/* ======================================================== */}
          {activeTabSub === 'modulo1' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="border-b pb-2 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-blue-950 uppercase tracking-wide">
                    SINIESTROS VIALES CON PERSONAL POLICIAL INVOLUCRADO
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Datos cronológicos, topográficos, condiciones de la vía, calzada y clima del lugar del hecho.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <label className="font-bold text-slate-600 text-[11px]">Código Asignado:</label>
                  <input
                    type="text"
                    value={formData.codigo}
                    onChange={(e) => setFormData({ ...formData, codigo: e.target.value })}
                    className="w-24 px-2 py-1 font-mono font-bold bg-amber-50 border border-amber-300 rounded text-center text-slate-900"
                    title="Código correlativo por mes ej. Ene-01, Feb-02"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha del Hecho *</label>
                  <input
                    type="date"
                    value={formData.fecha}
                    onChange={(e) => handleFechaChange(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-600 outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Día</label>
                  <input
                    type="text"
                    value={formData.dia}
                    onChange={(e) => setFormData({ ...formData, dia: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-medium"
                    placeholder="Lunes, Martes..."
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Horario de Ocurrido *</label>
                  <input
                    type="text"
                    value={formData.horarioOcurrido}
                    onChange={(e) => setFormData({ ...formData, horarioOcurrido: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-600 outline-none"
                    placeholder="ej: 07:45 hs."
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Localidad *</label>
                  <input
                    type="text"
                    value={formData.localidad}
                    onChange={(e) => setFormData({ ...formData, localidad: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-600 outline-none"
                    placeholder="Laguna Blanca, Clorinda..."
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Lugar de Ocurrido (Calle / Ruta / Altura) *</label>
                  <input
                    type="text"
                    value={formData.lugarOcurrido}
                    onChange={(e) => setFormData({ ...formData, lugarOcurrido: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-600 outline-none"
                    placeholder="ej. Av. San Martín e Hipólito Irigoyen / Ruta Nac. 86 Km 1320"
                    required
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Dependencia Interviniente</label>
                  <input
                    type="text"
                    value={formData.dependenciaInterviniente}
                    onChange={(e) => setFormData({ ...formData, dependenciaInterviniente: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 focus:ring-1 focus:ring-blue-600 outline-none"
                    placeholder="Comisaría Laguna Blanca..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <SearchableSelect
                    label="Tipo de Siniestro"
                    size="sm"
                    value={formData.tipoSiniestro}
                    onChange={(val) => setFormData({ ...formData, tipoSiniestro: val })}
                    options={[
                      'Colisión por alcance',
                      'Colisión frontal',
                      'Colisión lateral',
                      'Despiste',
                      'Vuelco',
                      'Despiste, Vuelco',
                      'Caída de ocupante',
                      'Atropello de peatón',
                      'Atropello de animal',
                      'Impacto contra objeto fijo',
                      'Otro siniestro vial',
                    ]}
                    placeholder="Seleccione o escriba tipo..."
                    allowCustom={true}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Zona"
                    size="sm"
                    value={formData.zona}
                    onChange={(val) => setFormData({ ...formData, zona: val })}
                    options={['Urbana', 'Suburbana', 'Rural', 'Ruta']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Tipo de Vía"
                    size="sm"
                    value={formData.tipoVia}
                    onChange={(val) => setFormData({ ...formData, tipoVia: val })}
                    options={['RECTA', 'INTERSECCIÓN', 'ROTONDA']}
                    allowCustom={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 md:grid-cols-6 gap-3">
                <div className="md:col-span-2">
                  <SearchableSelect
                    label="Tipo de Calzada"
                    size="sm"
                    value={formData.tipoCalzada}
                    onChange={(val) => setFormData({ ...formData, tipoCalzada: val })}
                    options={['Asfalto', 'Tierra', 'Ripio', 'Hormigón', 'Adoquinado']}
                    placeholder="Asfalto, Tierra, Ripio..."
                    allowCustom={true}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Estado Calzada"
                    size="sm"
                    value={formData.estadoCalzada}
                    onChange={(val) => setFormData({ ...formData, estadoCalzada: val })}
                    options={['Bueno', 'Regular', 'Malo']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Señalización"
                    size="sm"
                    value={formData.senalizacion}
                    onChange={(val) => setFormData({ ...formData, senalizacion: val })}
                    options={['SI', 'NO']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Ángulo Visual"
                    size="sm"
                    value={formData.anguloVisual}
                    onChange={(val) => setFormData({ ...formData, anguloVisual: val })}
                    options={['Bueno', 'Regular', 'Malo']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Iluminación"
                    size="sm"
                    value={formData.iluminacion}
                    onChange={(val) => setFormData({ ...formData, iluminacion: val })}
                    options={['Bueno', 'Regular', 'Malo']}
                    allowCustom={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <SearchableSelect
                    label="Estado Clima"
                    size="sm"
                    value={formData.estadoClima}
                    onChange={(val) => setFormData({ ...formData, estadoClima: val })}
                    options={[
                      'Despejado',
                      'Nublado',
                      'Lluvia tenue',
                      'Lluvia torrencial',
                      'Neblina densa',
                      'Viento fuerte con polvo',
                    ]}
                    placeholder="Despejado, Lluvia, Neblina..."
                    allowCustom={true}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Observaciones del Siniestro</label>
                  <input
                    type="text"
                    value={formData.observacionesSiniestro || ''}
                    onChange={(e) => setFormData({ ...formData, observacionesSiniestro: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="Detalles complementarios de la visibilidad, semáforos, huellas o impacto..."
                  />
                </div>
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* SEGUNDO MÓDULO: DATOS GENERALES (PERSONAL POLICIAL) */}
          {/* ======================================================== */}
          {activeTabSub === 'modulo2' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="border-b pb-2 flex items-center justify-between">
                <div>
                  <h3 className="font-extrabold text-sm text-blue-950 uppercase tracking-wide">
                    SEGUNDO MÓDULO: DATOS GENERALES DEL PERSONAL POLICIAL
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    Filiación, revista, situación laboral, tipo de servicio, vestimenta y resultado médico/alcohotest.
                  </p>
                </div>
                {personalList.length > 0 && (
                  <div className="flex items-center gap-2">
                    <label className="font-semibold text-slate-600 text-[11px] shrink-0">Cargar de Nómina:</label>
                    <SearchableSelect
                      size="sm"
                      value=""
                      onChange={(val) => val && handleSelectPersonal(val)}
                      options={personalList.map((p) => ({
                        value: p.id,
                        label: `${p.jerarquia} ${p.apellidoYNombre}`,
                        sublabel: p.dni ? `DNI ${p.dni}` : undefined,
                      }))}
                      placeholder="Buscar efectivo..."
                      allowCustom={false}
                      className="w-60"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Jerarquía *</label>
                  <input
                    type="text"
                    value={formData.jerarquia}
                    onChange={(e) => setFormData({ ...formData, jerarquia: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="Sargento, Oficial, Cabo..."
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Apellido y Nombre *</label>
                  <input
                    type="text"
                    value={formData.apellidoYNombre}
                    onChange={(e) => setFormData({ ...formData, apellidoYNombre: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-bold"
                    placeholder="Apellido y Nombre completo del efectivo"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Edad</label>
                  <input
                    type="number"
                    min="18"
                    max="80"
                    value={formData.edad}
                    onChange={(e) => setFormData({ ...formData, edad: parseInt(e.target.value) || '' })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="35"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Destino</label>
                  <input
                    type="text"
                    value={formData.destino}
                    onChange={(e) => setFormData({ ...formData, destino: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="Sección / Dependencia donde presta servicio"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Unidad Regional</label>
                  <input
                    type="text"
                    value={formData.unidadRegional}
                    onChange={(e) => setFormData({ ...formData, unidadRegional: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="UR-1, UR-4 Laguna Blanca..."
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div>
                  <SearchableSelect
                    label="Situación Laboral"
                    size="sm"
                    value={formData.situacionLaboral}
                    onChange={(val) => setFormData({ ...formData, situacionLaboral: val })}
                    options={['ACTIVO', 'LIC.', 'RETIRO', 'A DISP. D1', 'CIVIL / PARTICULAR']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Serv. Entrante / Saliente / Lic."
                    size="sm"
                    value={formData.situacionServicio}
                    onChange={(val) => setFormData({ ...formData, situacionServicio: val })}
                    options={['ENTRANTE', 'SALIENTE', 'LICENCIA', 'FRANCO']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Tipo de Servicio"
                    size="sm"
                    value={formData.tipoServicio}
                    onChange={(val) => setFormData({ ...formData, tipoServicio: val })}
                    options={['ENTRANTE', 'SALIENTE', 'FRANCO']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Vestimenta"
                    size="sm"
                    value={formData.vestimenta}
                    onChange={(val) => setFormData({ ...formData, vestimenta: val })}
                    options={['UNIFORMADO', 'CIVIL']}
                    allowCustom={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SearchableSelect
                    label="Tipo de Lesiones"
                    size="sm"
                    value={formData.tipoLesiones}
                    onChange={(val) => setFormData({ ...formData, tipoLesiones: val })}
                    options={[
                      'Sin Lesiones',
                      'Leves (escoriaciones y politraumatismos)',
                      'Graves (fractura de miembro)',
                      'Gravísimas con riesgo vital',
                      'A Determinar',
                      'Óbito',
                    ]}
                    placeholder="Sin Lesiones, Leves, Graves..."
                    allowCustom={true}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Alcohotest"
                    size="sm"
                    value={formData.alcohotest}
                    onChange={(val) => setFormData({ ...formData, alcohotest: val })}
                    options={[
                      '0.00 g/l (Negativo)',
                      'Positivo (especificar dosaje)',
                      'No se realizó por urgencia médica',
                      'En espera de resultado bioquímico',
                    ]}
                    placeholder="0.00 g/l (Negativo)..."
                    allowCustom={true}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Observaciones del Personal</label>
                <textarea
                  rows={2}
                  value={formData.observacionesPersonal || ''}
                  onChange={(e) => setFormData({ ...formData, observacionesPersonal: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                  placeholder="Nosocomio donde fue asistido, médico forense interviniente, reposo médico..."
                />
              </div>

              {/* Otros Efectivos Policiales Involucrados en el mismo siniestro */}
              <div className="p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-bold text-indigo-950 flex items-center gap-1.5 text-xs">
                      <Users className="w-4 h-4 text-indigo-700" />
                      <span>Otros Efectivos Policiales Involucrados en el mismo Siniestro</span>
                    </h4>
                    <p className="text-[11px] text-indigo-800">
                      Si en este siniestro participó más de un efectivo policial, agréguelos aquí. Se especificará en todos los reportes.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const nuevoExtra: PersonalPolicialCausa = {
                        jerarquia: config.jerarquias?.[0] || 'Oficial Principal',
                        plaza: '',
                        apellidoYNombre: '',
                        rol: 'Acompañante / Involucrado',
                        destino: config.dependencia || '',
                        dependenciaRevista: config.dependencia || '',
                        unidadRegional: config.unidadRegional || '',
                        tipoLesion: 'Sin Lesiones',
                        alcohotest: '0.00 g/l (Negativo)',
                        tipoRodado: formData.tipoRodadoPolicial || '',
                      };
                      setFormData((prev) => ({
                        ...prev,
                        personalPolicialAdicional: [
                          ...(prev.personalPolicialAdicional || []),
                          nuevoExtra,
                        ],
                      }));
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar otro efectivo</span>
                  </button>
                </div>

                {(formData.personalPolicialAdicional || []).length > 0 && (
                  <div className="px-3 py-1.5 rounded-lg bg-indigo-100 border border-indigo-300 text-indigo-950 text-[11px] font-bold">
                    Causa con múltiples efectivos policiales involucrados ({1 + (formData.personalPolicialAdicional || []).length} efectivos en total).
                  </div>
                )}

                {(formData.personalPolicialAdicional || []).map((extra, idx) => {
                  const updateExtra = (patch: Partial<PersonalPolicialCausa>) => {
                    setFormData((prev) => ({
                      ...prev,
                      personalPolicialAdicional: (prev.personalPolicialAdicional || []).map((it, i) =>
                        i === idx ? { ...it, ...patch } : it
                      ),
                    }));
                  };
                  return (
                    <div key={idx} className="p-3 bg-white rounded-lg border border-indigo-200 space-y-2.5">
                      <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                        <span className="text-[11px] font-extrabold text-indigo-900 uppercase">
                          Efectivo Policial Adicional #{idx + 2}
                        </span>
                        <div className="flex items-center gap-2">
                          {personalList.length > 0 && (
                            <SearchableSelect
                              size="sm"
                              value=""
                              onChange={(val) => {
                                const p = personalList.find((it) => it.id === val);
                                if (p) {
                                  updateExtra({
                                    jerarquia: p.jerarquia,
                                    plaza: p.plaza || extra.plaza || '',
                                    apellidoYNombre: p.apellidoYNombre,
                                    dni: p.dni,
                                    destino: p.seccionGrupo || extra.destino || '',
                                    dependenciaRevista: p.seccionGrupo || extra.dependenciaRevista || '',
                                  });
                                }
                              }}
                              options={personalList.map((p) => ({
                                value: p.id,
                                label: `${p.jerarquia} ${p.apellidoYNombre}`,
                                sublabel: p.dni ? `DNI ${p.dni}` : undefined,
                              }))}
                              placeholder="Autocompletar nómina..."
                              allowCustom={false}
                              className="w-56"
                            />
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                personalPolicialAdicional: (prev.personalPolicialAdicional || []).filter(
                                  (_, i) => i !== idx
                                ),
                              }))
                            }
                            className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded cursor-pointer"
                            title="Quitar efectivo adicional"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Jerarquía</label>
                          <input
                            type="text"
                            value={extra.jerarquia || ''}
                            onChange={(e) => updateExtra({ jerarquia: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                            placeholder="Oficial, Sargento..."
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="block font-semibold text-slate-700 mb-1">Apellido y Nombre *</label>
                          <input
                            type="text"
                            value={extra.apellidoYNombre || ''}
                            onChange={(e) => updateExtra({ apellidoYNombre: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 font-bold"
                            placeholder="Apellido y Nombre completo"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Destino</label>
                          <input
                            type="text"
                            value={extra.destino || ''}
                            onChange={(e) =>
                              updateExtra({ destino: e.target.value, dependenciaRevista: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                            placeholder="Dependencia de revista"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Unidad Regional</label>
                          <input
                            type="text"
                            value={extra.unidadRegional || ''}
                            onChange={(e) => updateExtra({ unidadRegional: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                            placeholder="UR-4"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-700 mb-1">Rol / Condición</label>
                          <input
                            type="text"
                            value={extra.rol || ''}
                            onChange={(e) => updateExtra({ rol: e.target.value })}
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300"
                            placeholder="Acompañante, Conductor..."
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <div>
                          <SearchableSelect
                            label="Tipo de Lesiones"
                            size="sm"
                            value={extra.tipoLesion || ''}
                            onChange={(val) => updateExtra({ tipoLesion: val })}
                            options={[
                              'Sin Lesiones',
                              'Leves (escoriaciones y politraumatismos)',
                              'Graves (fractura de miembro)',
                              'Gravísimas con riesgo vital',
                              'A Determinar',
                              'Óbito',
                            ]}
                            placeholder="Sin Lesiones..."
                            allowCustom={true}
                          />
                        </div>
                        <div>
                          <SearchableSelect
                            label="Alcohotest"
                            size="sm"
                            value={extra.alcohotest || ''}
                            onChange={(val) => updateExtra({ alcohotest: val })}
                            options={[
                              '0.00 g/l (Negativo)',
                              'Positivo (especificar dosaje)',
                              'No se realizó por urgencia médica',
                              'En espera de resultado bioquímico',
                            ]}
                            placeholder="0.00 g/l (Negativo)"
                            allowCustom={true}
                          />
                        </div>
                        <div>
                          <SearchableSelect
                            label="Tipo de Rodado"
                            size="sm"
                            value={extra.tipoRodado || ''}
                            onChange={(val) => updateExtra({ tipoRodado: val })}
                            options={[
                              'Motocicleta oficial Honda Tornado 250cc',
                              'Motocicleta particular 110cc',
                              'Móvil patrullero Toyota Hilux',
                              'Automóvil particular',
                              'Bicicleta',
                              'Peatón',
                            ]}
                            placeholder="Motocicleta / Móvil..."
                            allowCustom={true}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ======================================================== */}
          {/* TERCER MÓDULO: RODADOS & DINÁMICA */}
          {/* ======================================================== */}
          {activeTabSub === 'modulo3' && (
            <div className="space-y-4 animate-in fade-in duration-150">
              <div className="border-b pb-2">
                <h3 className="font-extrabold text-sm text-blue-950 uppercase tracking-wide">
                  TERCER MÓDULO: RODADOS, ELEMENTOS DE SEGURIDAD Y DINÁMICA DEL HECHO
                </h3>
                <p className="text-[11px] text-slate-500">
                  Rodados involucrados, uso de casco reglamentario, rol de impacto, huellas de frenada/derrape y evidencias periciales.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SearchableSelect
                    label="Tipo de Rodado del Personal Policial"
                    size="sm"
                    value={formData.tipoRodadoPolicial}
                    onChange={(val) => setFormData({ ...formData, tipoRodadoPolicial: val })}
                    options={[
                      'Motocicleta oficial Honda Tornado 250cc',
                      'Motocicleta particular 110cc',
                      'Móvil patrullero Toyota Hilux',
                      'Automóvil particular',
                      'Bicicleta',
                      'Peatón',
                    ]}
                    placeholder="Motocicleta oficial / Móvil / Particular..."
                    allowCustom={true}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Tipo de Rodado Otro/s Conductores"
                    size="sm"
                    value={formData.tipoRodadoOtros}
                    onChange={(val) => setFormData({ ...formData, tipoRodadoOtros: val })}
                    options={[
                      'Automóvil particular',
                      'Camioneta / Pick-up',
                      'Camión de carga',
                      'Motocicleta',
                      'Bicicleta',
                      'Sin otro rodado',
                    ]}
                    placeholder="Automóvil, Camioneta, Sin otro rodado..."
                    allowCustom={true}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Otros Involucrados</label>
                  <input
                    type="text"
                    value={formData.otrosInvolucrados}
                    onChange={(e) => setFormData({ ...formData, otrosInvolucrados: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300"
                    placeholder="Animales, postes, guardarraíl, ninguno..."
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Casco Protector Personal Policial"
                    size="sm"
                    value={formData.cascoPolicial}
                    onChange={(val) => setFormData({ ...formData, cascoPolicial: val })}
                    options={['Colocado', 'No colocado', 'No aplica']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Casco Protector Otro"
                    size="sm"
                    value={formData.cascoOtro}
                    onChange={(val) => setFormData({ ...formData, cascoOtro: val })}
                    options={['Colocado', 'No colocado', 'No aplica']}
                    allowCustom={false}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <SearchableSelect
                    label="Personal Policial Resultó"
                    size="sm"
                    value={formData.resultadoPolicial}
                    onChange={(val) => setFormData({ ...formData, resultadoPolicial: val as any })}
                    options={['EMBESTIDO', 'EMBISTENTE']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Pers. Pol. (Huellas)"
                    size="sm"
                    value={formData.persPolHuellas}
                    onChange={(val) => setFormData({ ...formData, persPolHuellas: val as any })}
                    options={['FRENADA', 'DERRAPE', 'SIN HUELLAS']}
                    allowCustom={false}
                  />
                </div>
                <div>
                  <SearchableSelect
                    label="Personal Policial (Dinámica)"
                    size="sm"
                    value={formData.personalPolicialDinamica}
                    onChange={(val) => setFormData({ ...formData, personalPolicialDinamica: val as any })}
                    options={['CAIDA', 'ARRASTRE', 'IMPACTO DIRECTO']}
                    allowCustom={false}
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Evidencias Levantadas / Relevadas</label>
                <textarea
                  rows={3}
                  value={formData.evidencias}
                  onChange={(e) => setFormData({ ...formData, evidencias: e.target.value })}
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-300 font-mono text-[11px]"
                  placeholder="Improntas de arrastre, longitud de huella de frenada, transferencia de pintura, desprendimiento de piezas plásticas, sentido de circulación..."
                />
              </div>
            </div>
          )}

          {/* Barra inferior de acciones */}
          <div className="pt-3 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-1.5 text-slate-500 text-[11px]">
              <span className="font-semibold">Módulo Activo:</span>
              <span className="font-bold text-blue-900 uppercase">
                {activeTabSub === 'modulo1' ? '1. Siniestro Vial' : activeTabSub === 'modulo2' ? '2. Datos Generales' : '3. Rodados'}
              </span>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              {activeTabSub !== 'modulo3' ? (
                <button
                  type="button"
                  onClick={() => {
                    if (activeTabSub === 'modulo1') setActiveTabSub('modulo2');
                    else if (activeTabSub === 'modulo2') setActiveTabSub('modulo3');
                  }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg cursor-pointer transition-colors"
                >
                  Siguiente Módulo &rarr;
                </button>
              ) : null}

              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold rounded-lg cursor-pointer transition-colors"
              >
                Cancelar
              </button>

              <button
                type="submit"
                className="px-5 py-2 bg-blue-900 hover:bg-blue-950 text-white font-bold rounded-lg shadow-sm cursor-pointer transition-colors flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Guardar Registro Integral</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
