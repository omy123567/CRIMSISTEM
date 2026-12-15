import React, { useState, useMemo } from 'react';
import {
  CharlaAcademia,
  DisertanteAcademia,
  Personal,
  GrupoPersonal,
  DelegacionPolicial,
  ConfiguracionSistema,
  UsuarioSistema,
  AdjuntoArchivo,
} from '../../types/police';
import {
  X,
  Calendar,
  Clock,
  GraduationCap,
  Users,
  UserCheck,
  FileText,
  Upload,
  Eye,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Paperclip,
  Plus,
} from 'lucide-react';
import { FilePreviewModal, PreviewAttachmentItem } from '../common/FilePreviewModal';
import { formatFechaDDMMAAAA } from './CharlaModal';

interface AcademiaModalProps {
  academia?: CharlaAcademia | null;
  personalList: Personal[];
  gruposList?: GrupoPersonal[];
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  config: ConfiguracionSistema;
  onSave: (academia: CharlaAcademia) => Promise<void> | void;
  onClose: () => void;
}

interface DisertanteDraft {
  id: string;
  personalId: string;
  nombreManual: string;
  jerarquiaManual: string;
  dependenciaManual: string;
  esManual: boolean;
}

const TEMAS_ACADEMIA_SUGERIDOS = [
  'Actualización de Protocolos Criminalísticos y Cadena de Custodia',
  'Coordinación Operativa entre Delegaciones y Dirección General',
  'Procedimientos en Siniestros Viales con Personal Policial',
  'Uso de Sistemas Informáticos Policiales y Carga de Actuaciones',
  'Directivas Institucionales, Régimen Disciplinario y Guardia',
  'Pericias Documentológicas, Balísticas y Levantamiento de Rastros',
  'Capacitación en Seguridad Vial y Normativa Vigente',
];

const GRUPOS_BASE_SUGERIDOS = [
  'Dirección General',
  'Delegación Nueva Formosa',
  'Plana Mayor / Jefatura',
  'Todo el Personal de la Delegación',
  'Oficiales de Guardia',
  'Sección Criminalística / Peritos',
  'Sección Accidentología Vial',
  'Área Judicial / Mayoría',
];

function createEmptyDisertanteDraft(): DisertanteDraft {
  return {
    id: `dis-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    personalId: '',
    nombreManual: '',
    jerarquiaManual: '',
    dependenciaManual: '',
    esManual: false,
  };
}

export const AcademiaModal: React.FC<AcademiaModalProps> = ({
  academia,
  personalList,
  gruposList = [],
  delegacionesList,
  activeDelegacionId,
  currentUser,
  config,
  onSave,
  onClose,
}) => {
  const isEditing = Boolean(academia);
  const puedeCambiarDelegacion =
    currentUser?.rol === 'superusuario' || Boolean(currentUser?.puedeVerOtrasDelegaciones);

  const delegacionInicial =
    academia?.delegacionId || activeDelegacionId || config.delegacionId || 'del-laguna-blanca';

  const [fecha, setFecha] = useState(
    academia?.fecha || new Date().toISOString().slice(0, 10)
  );
  const [hora, setHora] = useState(academia?.hora || '09:00');
  const [delegacionId, setDelegacionId] = useState(delegacionInicial);
  const [tema, setTema] = useState(academia?.tema || '');
  const [participantesGrupos, setParticipantesGrupos] = useState<string[]>(
    academia?.participantesGrupos || []
  );
  const [nuevoGrupoTexto, setNuevoGrupoTexto] = useState('');
  const [disertantesRows, setDisertantesRows] = useState<DisertanteDraft[]>(() => {
    if (academia?.disertantes && academia.disertantes.length > 0) {
      return academia.disertantes.map((d) => ({
        id: d.id || `dis-${Math.random().toString(36).slice(2, 7)}`,
        personalId: d.personalId || '',
        nombreManual: d.esManual || !d.personalId ? d.nombre || '' : '',
        jerarquiaManual: d.esManual || !d.personalId ? d.jerarquia || '' : '',
        dependenciaManual: d.dependencia || '',
        esManual: Boolean(d.esManual || !d.personalId),
      }));
    }
    return [createEmptyDisertanteDraft()];
  });
  const [informeReunion, setInformeReunion] = useState(academia?.informeReunion || '');
  const [adjuntos, setAdjuntos] = useState<AdjuntoArchivo[]>(academia?.adjuntos || []);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [previewState, setPreviewState] = useState<{
    isOpen: boolean;
    index: number;
  }>({ isOpen: false, index: 0 });

  const delegacionSeleccionada = useMemo(
    () => delegacionesList.find((d) => d.id === delegacionId),
    [delegacionesList, delegacionId]
  );

  // Personal dividido entre delegación activa y otras delegaciones (útil cuando disertan autoridades de Dirección General u otra delegación)
  const { personalLocal, personalOtrasDelegaciones } = useMemo(() => {
    const local: Personal[] = [];
    const otras: Personal[] = [];
    const sorted = [...personalList].sort((a, b) =>
      a.apellidoYNombre.localeCompare(b.apellidoYNombre)
    );
    for (const p of sorted) {
      if ((p.delegacionId || 'del-laguna-blanca') === delegacionId) {
        local.push(p);
      } else {
        otras.push(p);
      }
    }
    return { personalLocal: local, personalOtrasDelegaciones: otras };
  }, [personalList, delegacionId]);

  // Sugerencias dinámicas de grupos participantes (Dirección General, Delegaciones, Grupos de Guardia)
  const sugerenciasGrupos = useMemo(() => {
    const set = new Set<string>();
    GRUPOS_BASE_SUGERIDOS.forEach((g) => set.add(g));
    delegacionesList.forEach((d) => {
      if (d.nombre?.trim()) set.add(d.nombre.trim());
    });
    gruposList
      .filter((g) => g.activo !== false && (!g.delegacionId || g.delegacionId === delegacionId))
      .forEach((g) => {
        if (g.nombre?.trim()) set.add(g.nombre.trim());
      });
    return Array.from(set);
  }, [delegacionesList, gruposList, delegacionId]);

  const botonesRapidosGrupos = useMemo(() => {
    const prioridades = [
      'Dirección General',
      'Delegación Nueva Formosa',
      delegacionSeleccionada?.nombre,
      ...gruposList
        .filter((g) => g.activo !== false && (!g.delegacionId || g.delegacionId === delegacionId))
        .map((g) => g.nombre),
      ...delegacionesList.map((d) => d.nombre),
    ].filter((v): v is string => Boolean(v && v.trim()));
    return Array.from(new Set(prioridades)).slice(0, 10);
  }, [delegacionSeleccionada, gruposList, delegacionesList, delegacionId]);

  const handleToggleGrupoParticipante = (grupoNombre: string) => {
    const trimmed = grupoNombre.trim();
    if (!trimmed) return;
    setParticipantesGrupos((prev) =>
      prev.some((g) => g.toLowerCase() === trimmed.toLowerCase())
        ? prev.filter((g) => g.toLowerCase() !== trimmed.toLowerCase())
        : [...prev, trimmed]
    );
  };

  const handleAddCustomGrupo = () => {
    const val = nuevoGrupoTexto.trim();
    if (!val) return;
    setParticipantesGrupos((prev) => {
      if (prev.some((g) => g.toLowerCase() === val.toLowerCase())) return prev;
      return [...prev, val];
    });
    setNuevoGrupoTexto('');
  };

  const handleAddDisertanteRow = () => {
    setDisertantesRows((prev) => [...prev, createEmptyDisertanteDraft()]);
  };

  const handleRemoveDisertanteRow = (rowId: string) => {
    setDisertantesRows((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((r) => r.id !== rowId);
    });
  };

  const handleUpdateDisertanteRow = (rowId: string, patch: Partial<DisertanteDraft>) => {
    setDisertantesRows((prev) =>
      prev.map((r) => (r.id === rowId ? { ...r, ...patch } : r))
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        const nuevo: AdjuntoArchivo = {
          id: `acad-adj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          nombre: file.name,
          tipo: file.type || 'application/octet-stream',
          dataUrl,
          tamanoBytes: file.size,
          fecha: new Date().toISOString().slice(0, 10),
        };
        setAdjuntos((prev) => [...prev, nuevo]);
      };
      reader.readAsDataURL(file);
    });
    e.target.value = '';
  };

  const handleRemoveAdjunto = (id: string) => {
    setAdjuntos((prev) => prev.filter((a) => a.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!fecha) {
      setErrorMsg('Debe indicar la Fecha de la charla de academia.');
      return;
    }
    if (!hora) {
      setErrorMsg('Debe indicar la Hora de inicio.');
      return;
    }
    if (!tema.trim()) {
      setErrorMsg('Debe ingresar el Tema tratado en la academia.');
      return;
    }

    // Incluir también texto pendiente si el usuario escribió un grupo y no presionó "+"
    const gruposFinales = [...participantesGrupos];
    if (nuevoGrupoTexto.trim()) {
      const extra = nuevoGrupoTexto.trim();
      if (!gruposFinales.some((g) => g.toLowerCase() === extra.toLowerCase())) {
        gruposFinales.push(extra);
      }
    }
    if (gruposFinales.length === 0) {
      setErrorMsg('Debe indicar al menos un grupo o dependencia participante (Ej: Dirección General, Delegación Nueva Formosa).');
      return;
    }

    const disertantesFinales: DisertanteAcademia[] = [];
    for (let i = 0; i < disertantesRows.length; i++) {
      const row = disertantesRows[i];
      if (row.esManual) {
        if (!row.nombreManual.trim()) {
          setErrorMsg(`Complete el nombre del Disertante #${i + 1} o quítelo de la lista.`);
          return;
        }
        disertantesFinales.push({
          id: row.id,
          jerarquia: row.jerarquiaManual.trim() || undefined,
          nombre: row.nombreManual.trim(),
          dependencia: row.dependenciaManual.trim() || undefined,
          esManual: true,
        });
      } else {
        const pers = personalList.find((p) => p.id === row.personalId);
        if (!pers) {
          setErrorMsg(`Seleccione el efectivo correspondiente al Disertante #${i + 1} (o cambie a ingreso manual).`);
          return;
        }
        const delPers = delegacionesList.find((d) => d.id === pers.delegacionId);
        disertantesFinales.push({
          id: row.id,
          personalId: pers.id,
          jerarquia: pers.jerarquia,
          nombre: `${pers.jerarquia} ${pers.apellidoYNombre}`.trim(),
          dependencia: delPers?.nombre,
          esManual: false,
        });
      }
    }

    if (disertantesFinales.length === 0) {
      setErrorMsg('Debe registrar al menos un Disertante.');
      return;
    }

    if (!informeReunion.trim()) {
      setErrorMsg('Debe redactar el Informe de la reunión (desarrollo, directivas o conclusiones).');
      return;
    }

    setIsSaving(true);
    try {
      const now = new Date().toISOString();
      const payload: CharlaAcademia = {
        id: academia?.id || `acad-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fecha,
        hora,
        tema: tema.trim(),
        participantesGrupos: gruposFinales,
        disertantes: disertantesFinales,
        informeReunion: informeReunion.trim(),
        delegacionId,
        delegacionNombre: delegacionSeleccionada?.nombre || config.dependencia,
        adjuntos,
        creadoPorUsuario:
          academia?.creadoPorUsuario ||
          currentUser?.apellidoYNombre ||
          currentUser?.username ||
          'Oficial de Guardia',
        createdAt: academia?.createdAt || now,
        updatedAt: now,
      };
      await onSave(payload);
    } finally {
      setIsSaving(false);
    }
  };

  const previewItems: PreviewAttachmentItem[] = adjuntos.map((a) => ({
    id: a.id,
    nombre: a.nombre,
    tipo: a.tipo,
    dataUrl: a.dataUrl,
  }));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full border border-slate-200 overflow-hidden my-auto animate-in fade-in duration-150">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-emerald-800/80 border border-emerald-600/50 text-emerald-200 shrink-0">
              <GraduationCap className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-bold truncate">
                {isEditing
                  ? 'Editar Charla de Academia en Delegación'
                  : 'Registrar Charla de Academia en Delegación'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Jornada académica interna, grupos participantes, disertantes e informe de reunión
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulario */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-xs max-h-[82vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Fila 1: Fecha, Hora y Delegación */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Fecha (DD/MM/AAAA) *</span>
                </span>
                {fecha && (
                  <span className="font-mono tabular-nums text-[10px] font-bold text-emerald-800">
                    {formatFechaDDMMAAAA(fecha)}
                  </span>
                )}
              </label>
              <input
                type="date"
                required
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono tabular-nums focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-emerald-700" />
                <span>Hora *</span>
              </label>
              <input
                type="time"
                required
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono tabular-nums focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Delegación Sede *
              </label>
              {puedeCambiarDelegacion ? (
                <select
                  value={delegacionId}
                  onChange={(e) => setDelegacionId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-semibold focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                >
                  {delegacionesList.map((del) => (
                    <option key={del.id} value={del.id}>
                      {del.nombre} ({del.ciudad})
                    </option>
                  ))}
                </select>
              ) : (
                <div className="px-3 py-2 rounded-lg border border-slate-200 bg-slate-100 text-slate-800 font-semibold truncate">
                  {delegacionSeleccionada?.nombre || config.dependencia}
                </div>
              )}
            </div>
          </div>

          {/* Fila 2: Tema */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <GraduationCap className="w-3.5 h-3.5 text-emerald-700" />
              <span>Tema de la Academia *</span>
            </label>
            <input
              type="text"
              required
              list="temas-academia-list"
              value={tema}
              onChange={(e) => setTema(e.target.value)}
              placeholder="Ej. Actualización de Protocolos Periciales, Directivas de Guardia, Seguridad Vial..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-emerald-600 focus:outline-none"
            />
            <datalist id="temas-academia-list">
              {TEMAS_ACADEMIA_SUGERIDOS.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
          </div>

          {/* Fila 3: Participantes (Grupos) */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <label className="font-semibold text-slate-800 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-emerald-700" />
                <span>Participantes (Grupos / Dependencias) *</span>
              </label>
              <span className="text-[11px] font-mono tabular-nums text-slate-500">
                {participantesGrupos.length} seleccionado{participantesGrupos.length === 1 ? '' : 's'}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                list="grupos-participantes-sugeridos"
                value={nuevoGrupoTexto}
                onChange={(e) => setNuevoGrupoTexto(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomGrupo();
                  }
                }}
                placeholder="Ej: Dirección General, Delegación Nueva Formosa, Guardia A..."
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
              />
              <datalist id="grupos-participantes-sugeridos">
                {sugerenciasGrupos.map((g) => (
                  <option key={g} value={g} />
                ))}
              </datalist>
              <button
                type="button"
                onClick={handleAddCustomGrupo}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar Grupo</span>
              </button>
            </div>

            {/* Selección rápida de grupos/dependencias frecuentes */}
            {botonesRapidosGrupos.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] text-slate-500 font-medium">
                  Selección rápida de dependencias y secciones:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {botonesRapidosGrupos.map((nombre) => {
                    const selected = participantesGrupos.some(
                      (g) => g.toLowerCase() === nombre.toLowerCase()
                    );
                    return (
                      <button
                        key={nombre}
                        type="button"
                        onClick={() => handleToggleGrupoParticipante(nombre)}
                        className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer ${
                          selected
                            ? 'bg-emerald-800 text-white border-emerald-900'
                            : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                        }`}
                      >
                        {selected ? '✓ ' : '+ '}
                        {nombre}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Grupos seleccionados */}
            {participantesGrupos.length > 0 && (
              <div className="pt-2 border-t border-slate-200 space-y-1.5">
                <div className="text-[11px] font-semibold text-slate-700">
                  Grupos incluidos en la academia:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {participantesGrupos.map((grp) => (
                    <span
                      key={grp}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-emerald-300 text-emerald-950 font-semibold text-[11px]"
                    >
                      <span>{grp}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleGrupoParticipante(grp)}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Quitar grupo"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fila 4: Disertante/s (pudiendo agregar más de uno) */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <label className="font-semibold text-slate-800 flex items-center gap-1.5">
                  <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Disertante/s *</span>
                </label>
                <span className="text-[11px] text-slate-500 block">
                  Puede asignar uno o más disertantes de la nómina o mediante ingreso manual
                </span>
              </div>
              <button
                type="button"
                onClick={handleAddDisertanteRow}
                className="px-3 py-1.5 rounded-lg bg-emerald-800 hover:bg-emerald-900 text-white font-semibold inline-flex items-center gap-1.5 text-xs cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar otro Disertante</span>
              </button>
            </div>

            <div className="space-y-2.5">
              {disertantesRows.map((row, idx) => (
                <div
                  key={row.id}
                  className="p-3 rounded-lg border border-slate-200 bg-white space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono tabular-nums font-bold text-slate-700 text-[11px]">
                      Disertante #{idx + 1}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          handleUpdateDisertanteRow(row.id, { esManual: !row.esManual })
                        }
                        className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                      >
                        {row.esManual ? 'Elegir de nómina' : 'Ingresar manualmente'}
                      </button>
                      {disertantesRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDisertanteRow(row.id)}
                          className="text-rose-600 hover:text-rose-800 p-1 rounded hover:bg-rose-50 cursor-pointer"
                          title="Quitar disertante"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {row.esManual ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <input
                        type="text"
                        value={row.jerarquiaManual}
                        onChange={(e) =>
                          handleUpdateDisertanteRow(row.id, { jerarquiaManual: e.target.value })
                        }
                        placeholder="Jerarquía / Cargo (ej. Crio. Insp.)"
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.nombreManual}
                        onChange={(e) =>
                          handleUpdateDisertanteRow(row.id, { nombreManual: e.target.value })
                        }
                        placeholder="Apellido y Nombre completo *"
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={row.dependenciaManual}
                        onChange={(e) =>
                          handleUpdateDisertanteRow(row.id, { dependenciaManual: e.target.value })
                        }
                        placeholder="Dependencia (ej. Dirección General)"
                        className="px-2.5 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                      />
                    </div>
                  ) : (
                    <select
                      value={row.personalId}
                      onChange={(e) =>
                        handleUpdateDisertanteRow(row.id, { personalId: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white text-slate-900 font-medium focus:ring-2 focus:ring-emerald-600 focus:outline-none"
                    >
                      <option value="">
                        — Seleccione efectivo disertante ({personalList.length} en nómina) —
                      </option>
                      {personalLocal.length > 0 && (
                        <optgroup label={`Nómina de ${delegacionSeleccionada?.nombre || 'la Delegación'}`}>
                          {personalLocal.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.jerarquia} {p.apellidoYNombre} {p.plaza ? `(Plaza ${p.plaza})` : ''}
                            </option>
                          ))}
                        </optgroup>
                      )}
                      {personalOtrasDelegaciones.length > 0 && (
                        <optgroup label="Efectivos de otras Delegaciones">
                          {personalOtrasDelegaciones.map((p) => {
                            const del = delegacionesList.find((d) => d.id === p.delegacionId);
                            return (
                              <option key={p.id} value={p.id}>
                                {p.jerarquia} {p.apellidoYNombre} — {del?.siglas || del?.nombre || 'Otra Del.'}
                              </option>
                            );
                          })}
                        </optgroup>
                      )}
                    </select>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Fila 5: Informe de la reunión */}
          <div>
            <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
              <FileText className="w-3.5 h-3.5 text-emerald-700" />
              <span>Informe de la Reunión *</span>
            </label>
            <textarea
              rows={6}
              required
              value={informeReunion}
              onChange={(e) => setInformeReunion(e.target.value)}
              placeholder="Redacte el desarrollo de la charla de academia, puntos tratados, directivas impartidas, consultas del personal participante y conclusiones de la reunión..."
              className="w-full px-3 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-900 leading-relaxed focus:ring-2 focus:ring-emerald-600 focus:outline-none resize-y"
            />
          </div>

          {/* Fila 6: Documentos e Imágenes Anexas */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-semibold text-slate-800 block">
                  Planillas de Asistencia / Material Adjunto ({adjuntos.length})
                </span>
                <span className="text-[11px] text-slate-500">
                  Acta firmada, planilla de presentes, presentaciones o fotografías (opcional)
                </span>
              </div>
              <label className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer inline-flex items-center gap-1.5 text-xs transition-colors">
                <Upload className="w-3.5 h-3.5" />
                <span>Adjuntar</span>
                <input
                  type="file"
                  multiple
                  accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            {adjuntos.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                {adjuntos.map((adj, idx) => {
                  const isImage =
                    adj.tipo?.startsWith('image/') || adj.dataUrl.startsWith('data:image/');
                  return (
                    <div
                      key={adj.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-lg bg-white border border-slate-200"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isImage ? (
                          <img
                            src={adj.dataUrl}
                            alt={adj.nombre}
                            onClick={() => setPreviewState({ isOpen: true, index: idx })}
                            className="w-9 h-9 rounded object-cover border border-slate-200 shrink-0 cursor-pointer"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 shrink-0">
                            {adj.nombre.toLowerCase().endsWith('.pdf') ? (
                              <FileText className="w-4 h-4 text-rose-600" />
                            ) : (
                              <Paperclip className="w-4 h-4" />
                            )}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-800 truncate" title={adj.nombre}>
                            {adj.nombre}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {isImage ? 'Imagen' : 'Documento'}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => setPreviewState({ isOpen: true, index: idx })}
                          className="p-1.5 text-blue-700 hover:bg-blue-50 rounded cursor-pointer"
                          title="Vista preliminar con zoom"
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveAdjunto(adj.id)}
                          className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                          title="Quitar archivo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pie Modal */}
          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-5 py-2 rounded-lg bg-emerald-800 hover:bg-emerald-900 disabled:bg-slate-400 text-white font-semibold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Guardar Cambios' : 'Registrar Academia'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Visor Preliminar con Zoom */}
      <FilePreviewModal
        isOpen={previewState.isOpen}
        file={previewItems[previewState.index] || null}
        files={previewItems}
        initialIndex={previewState.index}
        onClose={() => setPreviewState({ isOpen: false, index: 0 })}
      />
    </div>
  );
};
