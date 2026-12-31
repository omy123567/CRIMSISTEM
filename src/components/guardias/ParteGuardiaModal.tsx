import React, { useState, useMemo, useEffect } from 'react';
import {
  ParteNovedadesGuardia,
  AsignacionFuncionGuardia,
  MovilAfectadoGuardia,
  ForenseEnGuardia,
  ConfiguracionSistema,
  Personal,
  MovilPolicial,
  GrupoPersonal,
  UsuarioSistema,
  DelegacionPolicial,
  LicenciaPolicial,
} from '../../types/police';
import { getLicenciaActivaPersonal, formatFechaDisplay } from '../../services/licenciaService';
import {
  X,
  ClipboardList,
  Plus,
  Trash2,
  CheckCircle2,
  Stethoscope,
  Car,
  Users,
  Sparkles,
  Calendar,
  Clock,
  Building2,
  Lock,
  UserCheck,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  PenTool,
} from 'lucide-react';
import { db } from '../../db/database';
import { SearchableSelect } from '../common/SearchableSelect';
import {
  dedupeStringList,
  esPersonalAdministrativo,
  normalizeCompareText,
} from '../../utils/personalCatalogUtils';
import {
  OrdenGruposGuardiaModal,
  readStoredGroupOrder,
  sortGruposByOrder,
  sortGroupNamesByOrder,
} from './OrdenGruposGuardiaModal';

interface ParteGuardiaModalProps {
  parte?: ParteNovedadesGuardia | null;
  personalList: Personal[];
  movilesList: MovilPolicial[];
  gruposList?: GrupoPersonal[];
  licenciasPoliciales?: LicenciaPolicial[];
  config: ConfiguracionSistema;
  currentUser?: UsuarioSistema;
  delegacionesList?: DelegacionPolicial[];
  onSave: (parte: ParteNovedadesGuardia) => void;
  onSaveConfig?: (cfg: ConfiguracionSistema) => void;
  onClose: () => void;
}

export const ParteGuardiaModal: React.FC<ParteGuardiaModalProps> = ({
  parte,
  personalList,
  movilesList,
  gruposList = [],
  licenciasPoliciales = [],
  config,
  currentUser,
  delegacionesList: propDelegaciones = [],
  onSave,
  onSaveConfig,
  onClose,
}) => {
  const isEditing = Boolean(parte);

  const [delegaciones, setDelegaciones] = useState<DelegacionPolicial[]>(propDelegaciones);

  useEffect(() => {
    if (propDelegaciones.length > 0) {
      setDelegaciones(propDelegaciones);
    } else {
      db.delegaciones.toArray().then((dels) => {
        setDelegaciones(dels || []);
      }).catch(console.error);
    }
  }, [propDelegaciones]);

  // Delegación asignada al usuario o predeterminada
  const userDelegacionId = currentUser?.delegacionId || 'del-laguna-blanca';
  const puedeCambiarDelegacion = Boolean(
    currentUser?.rol === 'superusuario' ||
    currentUser?.puedeVerOtrasDelegaciones ||
    currentUser?.puedeRecargarOtrasDelegaciones
  );

  const [formData, setFormData] = useState<ParteNovedadesGuardia>(() => {
    const hoy = new Date();
    const hoyStr = hoy.toISOString().slice(0, 10);
    const mañana = new Date();
    mañana.setDate(hoy.getDate() + 1);
    const mañanaStr = mañana.toISOString().slice(0, 10);

    if (parte) {
      return {
        ...parte,
        tipoGuardia: parte.tipoGuardia || 'Pericial - Criminalística',
        dependencia: parte.dependencia || userDelegacionId,
        fechaInicio: parte.fechaInicio || hoyStr,
        horaInicio: parte.horaInicio || '08:00',
        fechaFin: parte.fechaFin || hoyStr,
        horaFin: parte.horaFin || '14:00',
        fechaHoraDesde: parte.fechaHoraDesde || `${parte.fechaInicio || hoyStr} ${parte.horaInicio || '08:00'}:00`,
        fechaHoraHasta: parte.fechaHoraHasta || `${parte.fechaFin || hoyStr} ${parte.horaFin || '14:00'}:00`,
        racionamientoCount: parte.racionamientoCount ?? 2,
        forensesTurno: parte.forensesTurno || [],
      };
    }

    const initialOrder = readStoredGroupOrder(config.ordenGruposGuardia);
    const initialGruposSorted = sortGruposByOrder(
      gruposList.filter((g) => !g.delegacionId || g.delegacionId === userDelegacionId),
      initialOrder
    );
    const initialCfgGruposSorted = sortGroupNamesByOrder(config.gruposGuardia || [], initialOrder);
    const grpInicial = initialGruposSorted[0]?.nombre || initialCfgGruposSorted[0] || 'Guardia A';

    return {
      id: 'parte-' + Date.now(),
      tipoGuardia: 'Brigada',
      dependencia: userDelegacionId,
      fechaHoraDesde: `${hoyStr} 08:00:00`,
      fechaHoraHasta: `${hoyStr} 14:00:00`,
      fechaInicio: hoyStr,
      horaInicio: '08:00',
      fechaFin: hoyStr,
      horaFin: '14:00',
      grupoGuardia: grpInicial,
      funcionesPersonal: (() => {
        const foundGrp = gruposList.find((g) => g.nombre === grpInicial);

        if (foundGrp && foundGrp.funcionesSugeridas && foundGrp.funcionesSugeridas.length > 0) {
          return foundGrp.funcionesSugeridas.map((fs, idx) => ({
            id: 'f-init-' + idx,
            funcion: '',
            personalNombre: fs.personalNombre,
          }));
        }

        if (foundGrp && foundGrp.personalIds.length > 0) {
          const members = personalList.filter((p) => foundGrp.personalIds.includes(p.id));
          return members.map((m, idx) => ({
            id: 'f-init-' + idx,
            funcion: '',
            personalNombre: `${m.jerarquia} ${m.apellidoYNombre}`,
          }));
        }

        return [];
      })(),
      forense: {
        medicoNombre: '',
        totalExaminados: 0,
        examinadosHastaHs: '',
      },
      forensesTurno: [],
      movilesAfectados: movilesList.slice(0, 2).map((m) => ({
        id: 'ma-' + m.id,
        movilId: m.id,
        descripcion: `${m.nroMovilInterno} ${m.marca} ${m.modelo} (${m.dominioPatente})`,
        estado: m.estadoOperativo === 'En Servicio' ? 'En servicio' : 'Fuera de servicio',
      })),
      intervenciones: [],
      racionamientoCount: 2,
      totalIntervenciones: 0,
      cerrado: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  // Delegación actual seleccionada o fijada
  const selectedDelegacionId = formData.dependencia || userDelegacionId;
  const currentDelegacionObj = delegaciones.find(
    (d) => d.id === selectedDelegacionId || d.nombre === selectedDelegacionId
  ) || delegaciones[0];

  // Orden personalizable de grupos de guardia
  const [groupOrder, setGroupOrder] = useState<string[]>(() =>
    readStoredGroupOrder(config.ordenGruposGuardia)
  );
  const [showOrdenGruposModal, setShowOrdenGruposModal] = useState(false);

  // Grupos filtrados y ordenados para esta delegación
  const gruposDeEstaDelegacion = useMemo(() => {
    const filtered = gruposList.filter(
      (g) => !g.delegacionId || g.delegacionId === selectedDelegacionId
    );
    return sortGruposByOrder(filtered, groupOrder);
  }, [gruposList, selectedDelegacionId, groupOrder]);

  const gruposConfigOrdenados = useMemo(() => {
    return sortGroupNamesByOrder(
      config.gruposGuardia || ['Guardia A', 'Guardia B', 'Guardia C'],
      groupOrder
    );
  }, [config.gruposGuardia, groupOrder]);

  const grupoItemsParaOrdenar = useMemo(() => {
    if (gruposDeEstaDelegacion.length > 0) {
      return gruposDeEstaDelegacion.map((g) => ({
        nombre: g.nombre,
        cantidadEfectivos: g.personalIds?.length || 0,
      }));
    }
    return gruposConfigOrdenados.map((nombre) => ({ nombre }));
  }, [gruposDeEstaDelegacion, gruposConfigOrdenados]);

  const handleSaveGroupOrder = (newOrder: string[]) => {
    setGroupOrder(newOrder);
    if (onSaveConfig) {
      onSaveConfig({
        ...config,
        ordenGruposGuardia: newOrder,
      });
    }
  };

  // Grupo activo seleccionado
  const grupoSeleccionadoObj = useMemo(() => {
    return gruposList.find(
      (g) => g.nombre === formData.grupoGuardia || g.id === formData.grupoGuardia
    );
  }, [gruposList, formData.grupoGuardia]);

  // Personal perteneciente EXCLUSIVAMENTE a esa Delegación y grupo
  const personalDelegacionYGrupo = useMemo(() => {
    return personalList.filter((p) => {
      const matchDel = !p.delegacionId || p.delegacionId === selectedDelegacionId;
      if (!matchDel) return false;

      // Si hay un grupo seleccionado, verificar pertenencia
      if (grupoSeleccionadoObj) {
        return (
          grupoSeleccionadoObj.personalIds.includes(p.id) ||
          p.seccionGrupo === grupoSeleccionadoObj.nombre
        );
      }
      return true;
    });
  }, [personalList, selectedDelegacionId, grupoSeleccionadoObj]);

  // Búsqueda individual por DNI, apellido o jerarquía (con filtro por grupo de guardia)
  const [agregarDeOtroGrupo, setAgregarDeOtroGrupo] = useState(true);
  const [filtroGrupoIndividual, setFiltroGrupoIndividual] = useState<string>('__ALL__');
  const [incluirAdministrativos, setIncluirAdministrativos] = useState(false);
  const [avisoIndividual, setAvisoIndividual] = useState<string | null>(null);
  const [habilitarForenses, setHabilitarForenses] = useState(() => {
    return Boolean(parte?.forensesTurno && parte.forensesTurno.length > 0);
  });

  // Catálogo deduplicado de funciones de guardia
  const funcionesCatalogo = useMemo(() => {
    return dedupeStringList([
      ...(config.funcionesGuardiaCatalogo || [
        'Oficial de servicio – Perito de turno',
        'Oficial de guardia – Perito de turno',
        'Chofer – Fotógrafo',
        'Servicio despeje / prevención',
        'Perito auxiliar en Criminalística',
        'Planímetro de turno',
        'Fotógrafo pericial',
        'Técnico de laboratorio',
        'Administrativo / Mesa de Entrada',
      ]),
    ]);
  }, [config.funcionesGuardiaCatalogo]);

  const handleAddFuncionCatalogo = (nuevaFn: string) => {
    const clean = nuevaFn.trim();
    if (!clean || !onSaveConfig) return;
    const base = config.funcionesGuardiaCatalogo || funcionesCatalogo;
    const norm = normalizeCompareText(clean);
    if (base.some((item) => normalizeCompareText(item) === norm)) return;
    onSaveConfig({
      ...config,
      funcionesGuardiaCatalogo: dedupeStringList([...base, clean]),
    });
  };

  // Personal administrativo de la delegación
  const personalAdministrativoDelegacion = useMemo(() => {
    return personalList.filter(
      (p) =>
        (!p.delegacionId || p.delegacionId === selectedDelegacionId) &&
        esPersonalAdministrativo(p)
    );
  }, [personalList, selectedDelegacionId]);

  // Todo el personal para cuando el check está activo
  const personalOtrosGrupos = useMemo(() => {
    return personalList;
  }, [personalList]);

  // Pool de efectivos disponibles para selección en este formulario
  const efectivosDisponibles = useMemo(() => {
    const base = agregarDeOtroGrupo ? personalOtrosGrupos : personalDelegacionYGrupo;
    if (!incluirAdministrativos) return base;
    const seen = new Set<string>();
    const combined: Personal[] = [];
    for (const p of [...base, ...personalAdministrativoDelegacion]) {
      if (!seen.has(p.id)) {
        seen.add(p.id);
        combined.push(p);
      }
    }
    return combined;
  }, [agregarDeOtroGrupo, personalOtrosGrupos, personalDelegacionYGrupo, incluirAdministrativos, personalAdministrativoDelegacion]);

  // Resolver el nombre del grupo de guardia al que pertenece cada efectivo
  const getNombreGrupoPersonal = (p: Personal): string => {
    const grupoPorMiembro = gruposList.find(
      (g) => g.personalIds?.includes(p.id) || g.nombre === p.seccionGrupo || g.id === p.seccionGrupo
    );
    if (grupoPorMiembro) return grupoPorMiembro.nombre;
    if (p.seccionGrupo?.trim()) return p.seccionGrupo.trim();
    if (esPersonalAdministrativo(p)) return 'Administrativos';
    return 'Sin grupo asignado';
  };

  // Resumen de grupos y su nómina para el selector de "+ Cargar Efectivo de Forma Individual"
  const gruposIndividualResumen = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of personalList) {
      const grp = getNombreGrupoPersonal(p);
      map.set(grp, (map.get(grp) || 0) + 1);
    }
    const rawNames = Array.from(map.keys()).filter(
      (k) => k !== 'Administrativos' && k !== 'Sin grupo asignado'
    );
    const ordered = sortGroupNamesByOrder(rawNames, groupOrder);
    if (map.has('Administrativos')) ordered.push('Administrativos');
    if (map.has('Sin grupo asignado')) ordered.push('Sin grupo asignado');
    return ordered.map((nombre) => ({ nombre, count: map.get(nombre) || 0 }));
  }, [personalList, gruposList, groupOrder]);

  // Opciones agrupadas por Grupo de Guardia para el buscador individual
  const opcionesEfectivosAgrupadas = useMemo(() => {
    const pool =
      filtroGrupoIndividual === '__ALL__'
        ? personalList
        : personalList.filter((p) => getNombreGrupoPersonal(p) === filtroGrupoIndividual);

    const orderNames = gruposIndividualResumen.map((g) => g.nombre);
    const sorted = [...pool].sort((a, b) => {
      const ga = getNombreGrupoPersonal(a);
      const gb = getNombreGrupoPersonal(b);
      const ia = orderNames.indexOf(ga);
      const ib = orderNames.indexOf(gb);
      if (ia !== ib) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
      return `${a.apellidoYNombre}`.localeCompare(`${b.apellidoYNombre}`, 'es');
    });

    return sorted.map((p) => {
      const grpName = getNombreGrupoPersonal(p);
      const condOpt = getLicenciaActivaPersonal(
        p.id,
        formData.fechaInicio,
        licenciasPoliciales,
        personalList
      );
      const esAdm = esPersonalAdministrativo(p);
      return {
        value: `${p.jerarquia} ${p.apellidoYNombre}`,
        label: `${p.jerarquia} ${p.apellidoYNombre}`,
        sublabel: `DNI ${p.dni || 's/d'} • ${grpName}${esAdm && grpName !== 'Administrativos' ? ' • Admin.' : ''}${p.plaza ? ` • ${p.plaza}` : ''}`,
        badge: condOpt ? `LICENCIA: ${condOpt.tipoLicencia}` : undefined,
        group: grpName,
      };
    });
  }, [personalList, gruposList, filtroGrupoIndividual, gruposIndividualResumen, formData.fechaInicio, licenciasPoliciales]);

  const handleSumarAdministrativos = () => {
    if (personalAdministrativoDelegacion.length === 0) return;
    setFormData((prev) => {
      const existingNames = new Set(
        prev.funcionesPersonal.map((f) => normalizeCompareText(f.personalNombre))
      );
      const nuevos: AsignacionFuncionGuardia[] = [];
      personalAdministrativoDelegacion.forEach((m, idx) => {
        const nombreCompleto = `${m.jerarquia} ${m.apellidoYNombre}`;
        if (!existingNames.has(normalizeCompareText(nombreCompleto))) {
          nuevos.push({
            id: `f-adm-${Date.now()}-${idx}`,
            funcion: '',
            personalNombre: nombreCompleto,
          });
        }
      });
      if (nuevos.length === 0) return prev;
      return {
        ...prev,
        funcionesPersonal: [...prev.funcionesPersonal, ...nuevos],
      };
    });
  };

  // Personal de la delegación en licencia vigente en la fecha de inicio de guardia
  const personalEnLicenciaFecha = useMemo(() => {
    return personalList
      .filter((p) => !p.delegacionId || p.delegacionId === selectedDelegacionId)
      .map((p) => {
        const cond = getLicenciaActivaPersonal(
          p.id,
          formData.fechaInicio,
          licenciasPoliciales,
          personalList
        );
        return cond ? { personal: p, cond } : null;
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [personalList, selectedDelegacionId, formData.fechaInicio, licenciasPoliciales]);

  // Asignar nueva función / carga individual por DNI, apellido o jerarquía
  const [nuevaFuncion, setNuevaFuncion] = useState({ funcion: '', personalNombre: '', firmaParte: false });

  const handleAddFuncion = () => {
    const raw = nuevaFuncion.personalNombre.trim();
    if (!raw) {
      setAvisoIndividual('Busque e ingrese un efectivo por DNI, apellido o jerarquía.');
      return;
    }
    // Resolver si el usuario escribió un DNI o apellido exacto sin seleccionar de la lista
    const normRaw = normalizeCompareText(raw);
    const digitsOnly = raw.replace(/\D/g, '');
    let resolvedNombre = raw;
    let resolvedId: string | undefined;
    const matchByValue = personalList.find(
      (p) => normalizeCompareText(`${p.jerarquia} ${p.apellidoYNombre}`) === normRaw
    );
    const matchByDni =
      !matchByValue && digitsOnly.length >= 6
        ? personalList.find((p) => (p.dni || '').replace(/\D/g, '') === digitsOnly)
        : undefined;
    const matched = matchByValue || matchByDni;
    if (matched) {
      resolvedNombre = `${matched.jerarquia} ${matched.apellidoYNombre}`;
      resolvedId = matched.id;
    }

    const yaAsignado = formData.funcionesPersonal.some(
      (f) => normalizeCompareText(f.personalNombre) === normalizeCompareText(resolvedNombre)
    );
    if (yaAsignado) {
      setAvisoIndividual(`"${resolvedNombre}" ya se encuentra en la nómina de esta guardia.`);
      return;
    }

    const fnLimpia = nuevaFuncion.funcion.trim();
    if (fnLimpia && onSaveConfig) {
      handleAddFuncionCatalogo(fnLimpia);
    }
    setFormData((prev) => ({
      ...prev,
      funcionesPersonal: [
        ...prev.funcionesPersonal,
        {
          id: 'f-' + Date.now(),
          funcion: fnLimpia,
          personalNombre: resolvedNombre,
          personalId: resolvedId,
          firmaParte: nuevaFuncion.firmaParte,
        },
      ],
    }));
    setNuevaFuncion({ funcion: '', personalNombre: '', firmaParte: false });
    setAvisoIndividual(null);
  };

  const handleRemoveFuncion = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      funcionesPersonal: prev.funcionesPersonal.filter((f) => f.id !== id),
    }));
  };

  const handleMoveFuncion = (index: number, direction: -1 | 1) => {
    setFormData((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.funcionesPersonal.length) return prev;
      const list = [...prev.funcionesPersonal];
      const temp = list[index];
      list[index] = list[target];
      list[target] = temp;
      return { ...prev, funcionesPersonal: list };
    });
  };

  const handleToggleFirmaFuncion = (index: number) => {
    setFormData((prev) => {
      const list = [...prev.funcionesPersonal];
      list[index] = { ...list[index], firmaParte: !list[index].firmaParte };
      return { ...prev, funcionesPersonal: list };
    });
  };

  const cargarNominaDeGrupo = (grupoNombre: string) => {
    const foundGrp = gruposList.find((g) => g.nombre === grupoNombre || g.id === grupoNombre);

    if (foundGrp && foundGrp.funcionesSugeridas && foundGrp.funcionesSugeridas.length > 0) {
      const fns = foundGrp.funcionesSugeridas.map((fs, idx) => ({
        id: 'f-grp-' + Date.now() + '-' + idx,
        funcion: '',
        personalNombre: fs.personalNombre,
      }));
      setFormData((prev) => ({ ...prev, funcionesPersonal: fns }));
      return;
    }

    let members: Personal[] = [];
    if (foundGrp) {
      members = personalList.filter(
        (p) =>
          foundGrp.personalIds.includes(p.id) ||
          p.seccionGrupo === foundGrp.nombre ||
          (foundGrp.id && p.seccionGrupo === foundGrp.id)
      );
    }
    if (members.length === 0) {
      members = personalList.filter((p) => p.seccionGrupo === grupoNombre);
    }

    if (members.length > 0) {
      const fns = members.map((m, idx) => ({
        id: 'f-grp-' + Date.now() + '-' + idx,
        funcion: '',
        personalNombre: `${m.jerarquia} ${m.apellidoYNombre}`,
        personalId: m.id,
      }));
      setFormData((prev) => ({ ...prev, funcionesPersonal: fns }));
    }
  };

  const handleCambiarGrupo = (nuevoGrupo: string) => {
    setFormData((prev) => ({ ...prev, grupoGuardia: nuevoGrupo }));
    cargarNominaDeGrupo(nuevoGrupo);
  };

  // Forenses de turno (Carga simple: únicamente Médico de Turno)

  const handleAddForense = () => {
    const item: ForenseEnGuardia = {
      id: `fg-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      medicoNombre: config.medicosForensesCatalogo?.[0] || '',
      turno: '',
      horaIngreso: formData.horaInicio || '',
      horaEgreso: formData.horaFin || '',
      totalExaminados: 0,
      examinadosHastaHs: '',
    };
    setFormData((prev) => {
      const nextList = [...(prev.forensesTurno || []), item];
      return {
        ...prev,
        forensesTurno: nextList,
        forense: {
          medicoNombre: nextList.map((f) => f.medicoNombre).filter(Boolean).join(' / '),
          totalExaminados: nextList.reduce((acc, f) => acc + (Number(f.totalExaminados) || 0), 0),
          examinadosHastaHs: prev.forense?.examinadosHastaHs || '',
        },
      };
    });
  };

  const handleUpdateForense = (idx: number, campo: keyof ForenseEnGuardia, valor: any) => {
    const list = [...(formData.forensesTurno || [])];
    list[idx] = { ...list[idx], [campo]: valor };
    const totalExaminadosSuma = list.reduce((acc, f) => acc + (Number(f.totalExaminados) || 0), 0);
    setFormData((prev) => ({
      ...prev,
      forensesTurno: list,
      forense: {
        medicoNombre: list.map((f) => f.medicoNombre).filter(Boolean).join(' / '),
        totalExaminados: totalExaminadosSuma,
        examinadosHastaHs: list[0]?.examinadosHastaHs || prev.forense?.examinadosHastaHs || '',
      },
    }));
  };

  const handleRemoveForense = (idx: number) => {
    const list = [...(formData.forensesTurno || [])];
    list.splice(idx, 1);
    const totalExaminadosSuma = list.reduce((acc, f) => acc + (Number(f.totalExaminados) || 0), 0);
    setFormData((prev) => ({
      ...prev,
      forensesTurno: list,
      forense: {
        medicoNombre: list.map((f) => f.medicoNombre).filter(Boolean).join(' / '),
        totalExaminados: totalExaminadosSuma,
        examinadosHastaHs: list[0]?.examinadosHastaHs || '',
      },
    }));
  };

  // Móviles afectados
  const [nuevoMovilDesc, setNuevoMovilDesc] = useState('');
  const [nuevoMovilKm, setNuevoMovilKm] = useState<number | ''>('');

  const handleAddMovilAfectado = () => {
    if (!nuevoMovilDesc.trim()) return;
    const fleetMatch = movilesList.find(
      (m) =>
        `${m.nroMovilInterno} ${m.marca} ${m.modelo} (${m.dominioPatente})`.toLowerCase() === nuevoMovilDesc.trim().toLowerCase() ||
        m.id === nuevoMovilDesc.trim() ||
        m.dominioPatente.toLowerCase() === nuevoMovilDesc.trim().toLowerCase()
    );

    const km = typeof nuevoMovilKm === 'number' && nuevoMovilKm > 0
      ? nuevoMovilKm
      : fleetMatch?.kilometrajeActual || 0;

    setFormData((prev) => ({
      ...prev,
      movilesAfectados: [
        ...prev.movilesAfectados,
        {
          id: 'ma-' + Date.now(),
          movilId: fleetMatch?.id,
          descripcion: nuevoMovilDesc.trim(),
          estado: 'En servicio',
          kmActual: km,
          condicionGeneral: fleetMatch?.condicionGeneral || 'Bueno',
        },
      ],
    }));
    setNuevoMovilDesc('');
    setNuevoMovilKm('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const forensesValidados = habilitarForenses
      ? (formData.forensesTurno || []).filter((f) => f.medicoNombre.trim().length > 0)
      : [];
    const totalExaminados = forensesValidados.reduce(
      (acc, f) => acc + (Number(f.totalExaminados) || 0),
      0
    );

    onSave({
      ...formData,
      forensesTurno: forensesValidados,
      forense: {
        medicoNombre: forensesValidados.map((f) => f.medicoNombre.trim()).join(' / '),
        totalExaminados,
        examinadosHastaHs: forensesValidados[0]?.examinadosHastaHs || '',
      },
      fechaHoraDesde: `${formData.fechaInicio} ${formData.horaInicio}:00`,
      fechaHoraHasta: `${formData.fechaFin} ${formData.horaFin}:00`,
      totalIntervenciones: formData.intervenciones.length,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full border border-slate-300 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-800 rounded-lg text-blue-200">
              <ClipboardList className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                {isEditing ? `Editar Guardia: ${currentDelegacionObj?.nombre || formData.dependencia}` : 'Apertura de Nuevo Turno de Guardia'}
              </h2>
              <p className="text-xs text-slate-300">
                Delegación, grupo de guardia, horarios de inicio/fin con reloj y asignación de personal
              </p>
            </div>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-white p-1">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Identificación de la Guardia: Delegación y Grupo */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <span className="font-bold text-xs block text-slate-900 uppercase tracking-wide">
              1. Identificación del Turno, Delegación y Horarios
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo de Guardia *</label>
                <SearchableSelect
                  allowCustom={true}
                  value={formData.tipoGuardia || ''}
                  onChange={(val) => setFormData({ ...formData, tipoGuardia: val })}
                  options={
                    config.tiposGuardia || [
                      'Brigada',
                      'Servicios - Técnicos',
                      'Administrativa',
                      'Pericial',
                      'Prevención',
                      'Guardia de Prevención y Seguridad',
                    ]
                  }
                  placeholder="Tipo de guardia..."
                />
              </div>

              {/* Cambiado por Delegación: única o marcada para el usuario */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-blue-900" />
                    <span>Delegación *</span>
                  </span>
                  {!puedeCambiarDelegacion && (
                    <span className="text-[10px] text-amber-800 font-semibold flex items-center gap-0.5 bg-amber-100 px-1.5 py-0.5 rounded">
                      <Lock className="w-3 h-3 text-amber-700" />
                      Asignada
                    </span>
                  )}
                </label>

                {puedeCambiarDelegacion ? (
                  <SearchableSelect
                    allowCustom={false}
                    value={selectedDelegacionId}
                    onChange={(val) => setFormData({ ...formData, dependencia: val })}
                    options={delegaciones.map((d) => ({
                      value: d.id,
                      label: `${d.nombre} (${d.ciudad})`,
                    }))}
                    placeholder="Seleccionar delegación..."
                  />
                ) : (
                  <div className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-slate-100 font-bold text-slate-800 flex items-center justify-between">
                    <span>{currentDelegacionObj?.nombre || selectedDelegacionId}</span>
                    <Lock className="w-3.5 h-3.5 text-slate-400" />
                  </div>
                )}
              </div>

              {/* Grupo / Sección */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-semibold text-slate-700">Grupo / Sección *</label>
                  <button
                    type="button"
                    onClick={() => setShowOrdenGruposModal(true)}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 hover:bg-blue-100 border border-blue-200 text-blue-900 font-bold text-[10px] transition-colors cursor-pointer"
                    title="Cambiar el orden de los grupos de guardia"
                  >
                    <ArrowUpDown className="w-3 h-3" />
                    <span>Ordenar</span>
                  </button>
                </div>
                <SearchableSelect
                  allowCustom={true}
                  value={formData.grupoGuardia}
                  onChange={handleCambiarGrupo}
                  options={
                    gruposDeEstaDelegacion.length > 0
                      ? gruposDeEstaDelegacion.map((g) => ({
                          value: g.nombre,
                          label: `${g.nombre} (${g.personalIds?.length || 0} efectivos)`,
                        }))
                      : gruposConfigOrdenados.map((g) => ({
                          value: g,
                          label: g,
                        }))
                  }
                  placeholder="Grupo / Sección..."
                />
              </div>
            </div>


            {/* Fecha y Hora de Inicio y Finalización (Calendario y Reloj) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200">
              <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-800 block text-xs flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-blue-900" />
                  <span>Inicio de Guardia (Calendario y Reloj) *</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Fecha Inicio</label>
                    <input
                      type="date"
                      required
                      value={formData.fechaInicio}
                      onChange={(e) => setFormData({ ...formData, fechaInicio: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Hora Inicio</label>
                    <div className="relative flex items-center">
                      <input
                        type="time"
                        required
                        value={formData.horaInicio}
                        onChange={(e) => setFormData({ ...formData, horaInicio: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-3 bg-white rounded-lg border border-slate-200 space-y-1.5">
                <span className="font-bold text-slate-800 block text-xs flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-blue-900" />
                  <span>Finalización de Guardia (Calendario y Reloj) *</span>
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Fecha Fin</label>
                    <input
                      type="date"
                      required
                      value={formData.fechaFin}
                      onChange={(e) => setFormData({ ...formData, fechaFin: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-500 font-semibold mb-0.5">Hora Fin</label>
                    <div className="relative flex items-center">
                      <input
                        type="time"
                        required
                        value={formData.horaFin}
                        onChange={(e) => setFormData({ ...formData, horaFin: e.target.value })}
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-mono font-bold text-slate-900"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 2. Personal y Funciones de la Guardia */}
          <div className="bg-slate-50/70 p-4 sm:p-5 rounded-2xl border border-slate-200 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/80 pb-2.5">
              <div>
                <span className="font-extrabold text-slate-900 tracking-tight block uppercase text-xs">
                  2. PERSONAL Y FUNCIONES DE ESTA GUARDIA ({formData.funcionesPersonal.length} ASIGNADOS)
                </span>
                <span className="text-[11px] text-slate-500">
                  Mostrando únicamente efectivos correspondientes a <strong>{currentDelegacionObj?.nombre}</strong> - Grupo <strong>{formData.grupoGuardia}</strong>.
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => cargarNominaDeGrupo(formData.grupoGuardia)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-900 text-white font-bold text-xs hover:bg-blue-800 transition-colors shadow-2xs cursor-pointer"
                  title="Cargar y sincronizar la nómina de efectivos desde el módulo Grupos"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>👥 Cargar Nómina de {formData.grupoGuardia} ({personalDelegacionYGrupo.length} efectivos)</span>
                </button>

                {/* Checkbox para permitir agregar efectivo de otro grupo */}
                <label className="flex items-center gap-2 cursor-pointer bg-blue-50 px-3 py-1.5 rounded-lg border border-blue-200 text-blue-950 font-bold text-xs select-none">
                  <input
                    type="checkbox"
                    checked={agregarDeOtroGrupo}
                    onChange={(e) => setAgregarDeOtroGrupo(e.target.checked)}
                    className="w-4 h-4 text-blue-900 rounded cursor-pointer"
                  />
                  <span>¿Agregar efectivo de otro grupo?</span>
                </label>

                {/* Checkbox para incluir personal administrativo */}
                <label className="flex items-center gap-2 cursor-pointer bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-bold text-xs select-none">
                  <input
                    type="checkbox"
                    checked={incluirAdministrativos}
                    onChange={(e) => setIncluirAdministrativos(e.target.checked)}
                    className="w-4 h-4 text-blue-900 rounded cursor-pointer"
                  />
                  <span>Incluir administrativos ({personalAdministrativoDelegacion.length})</span>
                </label>

                {incluirAdministrativos && personalAdministrativoDelegacion.length > 0 && (
                  <button
                    type="button"
                    onClick={handleSumarAdministrativos}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 font-bold text-xs transition-colors cursor-pointer"
                    title="Agregar los efectivos administrativos a la nómina de guardia (luego puede quitar los que no correspondan)"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Sumar Administrativos ({personalAdministrativoDelegacion.length})</span>
                  </button>
                )}
              </div>
            </div>

            {personalEnLicenciaFecha.length > 0 && (
              <div className="bg-amber-50 border border-amber-300 rounded-xl p-3 text-amber-950 space-y-1">
                <div className="font-bold text-[11px] flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-700" />
                  <span>
                    Personal en condición de Licencia Policial el {formatFechaDisplay(formData.fechaInicio)} ({personalEnLicenciaFecha.length}):
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {personalEnLicenciaFecha.map(({ personal, cond }) => (
                    <span
                      key={personal.id}
                      className="inline-flex items-center gap-1 bg-white border border-amber-300 text-amber-950 px-2 py-0.5 rounded-md text-[11px] font-semibold"
                    >
                      <span>{personal.jerarquia} {personal.apellidoYNombre}</span>
                      <span className="text-amber-700 font-bold">
                        — {cond.tipoLicencia}
                        {cond.fechaReanudacion ? ` (Reanuda ${formatFechaDisplay(cond.fechaReanudacion)} 08:00)` : ''}
                      </span>
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Filas de Funciones asignadas */}
            <div className="space-y-2">
              <div className="hidden sm:grid sm:grid-cols-12 gap-2 text-[10px] font-bold text-slate-500 uppercase px-1">
                <div className="col-span-1 text-center">Orden</div>
                <div className="col-span-5">Efectivo Policial</div>
                <div className="col-span-4">Función *</div>
                <div className="col-span-1 text-center">Firma</div>
                <div className="col-span-1 text-center">Acción</div>
              </div>

              {formData.funcionesPersonal.map((f, idx) => {
                const condRow = f.personalNombre
                  ? getLicenciaActivaPersonal(
                      f.personalNombre,
                      formData.fechaInicio,
                      licenciasPoliciales,
                      personalList
                    )
                  : null;
                return (
                <div
                  key={f.id}
                  className={`grid grid-cols-1 sm:grid-cols-12 gap-2 p-2 rounded-xl border shadow-2xs items-center ${
                    condRow
                      ? 'bg-amber-50/70 border-amber-300'
                      : f.firmaParte
                      ? 'bg-blue-50/50 border-blue-300'
                      : 'bg-white border-slate-200'
                  }`}
                >
                  {/* Orden con flechas */}
                  <div className="sm:col-span-1 flex items-center justify-start sm:justify-center gap-0.5">
                    <span className="text-[10px] font-mono font-bold text-slate-400 mr-0.5">
                      {idx + 1}°
                    </span>
                    <div className="flex sm:flex-col gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveFuncion(idx, -1)}
                        className="p-0.5 rounded text-slate-500 hover:text-blue-900 hover:bg-blue-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="Subir en el orden"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === formData.funcionesPersonal.length - 1}
                        onClick={() => handleMoveFuncion(idx, 1)}
                        className="p-0.5 rounded text-slate-500 hover:text-blue-900 hover:bg-blue-50 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                        title="Bajar en el orden"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Efectivo */}
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      list="catalogo-efectivos-guardia-filtrado"
                      value={f.personalNombre}
                      onChange={(e) => {
                        const list = [...formData.funcionesPersonal];
                        list[idx] = { ...list[idx], personalNombre: e.target.value };
                        setFormData({ ...formData, funcionesPersonal: list });
                      }}
                      placeholder="Efectivo policial"
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white font-semibold text-slate-900 text-xs"
                    />
                    {condRow && (
                      <span className="mt-1 inline-block text-[10px] font-bold text-amber-900 bg-amber-100 border border-amber-300 px-1.5 py-0.5 rounded">
                        DE LICENCIA ({condRow.tipoLicencia}
                        {condRow.fechaReanudacion ? ` • Reanuda ${formatFechaDisplay(condRow.fechaReanudacion)} 08:00 hs` : ''})
                      </span>
                    )}
                  </div>

                  {/* Función */}
                  <div className="sm:col-span-4">
                    <SearchableSelect
                      size="sm"
                      allowCustom={true}
                      value={f.funcion}
                      onChange={(val) => {
                        const list = [...formData.funcionesPersonal];
                        list[idx] = { ...list[idx], funcion: val };
                        setFormData({ ...formData, funcionesPersonal: list });
                      }}
                      options={funcionesCatalogo}
                      onAddOption={onSaveConfig ? handleAddFuncionCatalogo : undefined}
                      addOptionLabel="Guardar función en catálogo"
                      placeholder="Seleccionar o escribir función..."
                    />
                  </div>

                  {/* Check firma el parte */}
                  <div className="sm:col-span-1 flex items-center justify-start sm:justify-center">
                    <label
                      className="inline-flex items-center gap-1.5 cursor-pointer select-none"
                      title="Marcar si este efectivo firmará el Parte de Novedades"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(f.firmaParte)}
                        onChange={() => handleToggleFirmaFuncion(idx)}
                        className="w-4 h-4 text-blue-900 rounded border-slate-300 cursor-pointer"
                      />
                      <span className="sm:hidden text-[11px] font-semibold text-slate-700">
                        Firma el parte
                      </span>
                    </label>
                  </div>

                  {/* Eliminar */}
                  <div className="sm:col-span-1 flex justify-end sm:justify-center">
                    <button
                      type="button"
                      onClick={() => handleRemoveFuncion(f.id)}
                      className="p-1.5 text-red-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                      title="Eliminar asignación"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                );
              })}

              {/* Resumen de firmantes seleccionados */}
              {(() => {
                const firmantes = formData.funcionesPersonal.filter(
                  (f) => f.firmaParte && f.personalNombre.trim()
                );
                return (
                  <div className={`px-3 py-1.5 rounded-lg border text-[11px] flex items-center gap-2 ${
                    firmantes.length > 0
                      ? 'bg-blue-50 border-blue-200 text-blue-950 font-semibold'
                      : 'bg-white border-slate-200 text-slate-500'
                  }`}>
                    <PenTool className={`w-3.5 h-3.5 shrink-0 ${firmantes.length > 0 ? 'text-blue-800' : 'text-slate-400'}`} />
                    {firmantes.length > 0 ? (
                      <span>
                        Firmará{firmantes.length > 1 ? 'n' : ''} el parte ({firmantes.length}):{' '}
                        <strong>{firmantes.map((x) => x.personalNombre).join('  •  ')}</strong>
                      </span>
                    ) : (
                      <span>
                        Marque la casilla <strong>Firma</strong> para indicar quién firmará el parte (si no marca ninguno, se imprimirá el bloque genérico de Oficial de Servicio / Oficial de Guardia).
                      </span>
                    )}
                  </div>
                );
              })()}
            </div>

            {/* Carga individual de efectivo (por DNI, apellido o jerarquía) agrupada por grupo de guardia */}
            <div className="pt-3 border-t border-slate-200 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-blue-900" />
                    <span>+ Cargar Efectivo de Forma Individual</span>
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Filtre por <strong>Grupo de Guardia</strong> para ver su nómina, o busque por <strong>DNI</strong>, <strong>apellido</strong> o <strong>jerarquía</strong>.
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <label className="text-[10px] font-bold text-slate-600 uppercase shrink-0">
                    Grupo:
                  </label>
                  <select
                    value={filtroGrupoIndividual}
                    onChange={(e) => {
                      setFiltroGrupoIndividual(e.target.value);
                      setAgregarDeOtroGrupo(e.target.value !== formData.grupoGuardia);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-bold text-slate-800 cursor-pointer"
                  >
                    <option value="__ALL__">
                      Todos los grupos ({personalList.length} efectivos)
                    </option>
                    {gruposIndividualResumen.map((g) => (
                      <option key={g.nombre} value={g.nombre}>
                        {g.nombre} ({g.count} {g.count === 1 ? 'efectivo' : 'efectivos'})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                <div className="sm:col-span-5">
                  <SearchableSelect
                    size="sm"
                    allowCustom={true}
                    value={nuevaFuncion.personalNombre}
                    onChange={(val) => {
                      setNuevaFuncion({ ...nuevaFuncion, personalNombre: val });
                      if (avisoIndividual) setAvisoIndividual(null);
                    }}
                    options={opcionesEfectivosAgrupadas}
                    placeholder="Buscar por DNI, apellido o jerarquía..."
                  />
                </div>
                <div className="sm:col-span-4">
                  <SearchableSelect
                    size="sm"
                    allowCustom={true}
                    value={nuevaFuncion.funcion}
                    onChange={(val) => setNuevaFuncion({ ...nuevaFuncion, funcion: val })}
                    options={funcionesCatalogo}
                    onAddOption={onSaveConfig ? handleAddFuncionCatalogo : undefined}
                    addOptionLabel="Guardar función en catálogo"
                    placeholder="Función (opcional)..."
                  />
                </div>
                <div className="sm:col-span-1 flex items-center justify-start sm:justify-center">
                  <label
                    className="inline-flex items-center gap-1 cursor-pointer select-none text-[11px] font-semibold text-slate-700"
                    title="Marcar si firmará el Parte de Novedades"
                  >
                    <input
                      type="checkbox"
                      checked={nuevaFuncion.firmaParte}
                      onChange={(e) =>
                        setNuevaFuncion({ ...nuevaFuncion, firmaParte: e.target.checked })
                      }
                      className="w-4 h-4 text-blue-900 rounded border-slate-300 cursor-pointer"
                    />
                    <span className="sm:hidden">Firma</span>
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="button"
                    onClick={handleAddFuncion}
                    className="w-full bg-blue-900 hover:bg-blue-950 text-white font-bold px-3 py-1.5 rounded-lg flex items-center justify-center gap-1 cursor-pointer text-xs"
                    title="Agregar efectivo individual a la guardia"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>

              {avisoIndividual && (
                <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  {avisoIndividual}
                </p>
              )}
            </div>

            <datalist id="catalogo-efectivos-guardia-filtrado">
              {efectivosDisponibles.map((p) => (
                <option key={p.id} value={`${p.jerarquia} ${p.apellidoYNombre}`}>
                  {`DNI ${p.dni || 's/d'} - ${getNombreGrupoPersonal(p)}`}
                </option>
              ))}
            </datalist>
          </div>

          {/* 3. Forense Policial de Turno (Simple: solo Médico de Turno, habilitable mediante Checkbox) */}
          <div className="bg-blue-50/60 p-4 rounded-xl border border-blue-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-blue-200/80 pb-2">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-4 h-4 text-blue-900" />
                <span className="font-bold text-blue-950 uppercase text-xs">
                  3. Forense Policial de Turno
                </span>
              </div>

              <label className="flex items-center gap-2 cursor-pointer bg-white px-3 py-1.5 rounded-lg border border-blue-300 text-blue-950 font-bold text-xs select-none shadow-2xs">
                <input
                  type="checkbox"
                  checked={habilitarForenses}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setHabilitarForenses(checked);
                    if (!checked) {
                      setFormData((prev) => ({
                        ...prev,
                        forensesTurno: [],
                        forense: { medicoNombre: '', totalExaminados: 0, examinadosHastaHs: '' },
                      }));
                    } else if (!formData.forensesTurno || formData.forensesTurno.length === 0) {
                      const nombreForense = config.medicosForensesCatalogo?.[0] || '';
                      setFormData((prev) => ({
                        ...prev,
                        forensesTurno: [
                          {
                            id: 'fg-' + Date.now(),
                            medicoNombre: nombreForense,
                            turno: '',
                            horaIngreso: prev.horaInicio || '',
                            horaEgreso: prev.horaFin || '',
                            totalExaminados: 0,
                            examinadosHastaHs: '',
                          },
                        ],
                        forense: {
                          medicoNombre: nombreForense,
                          totalExaminados: 0,
                          examinadosHastaHs: '',
                        },
                      }));
                    }
                  }}
                  className="w-4 h-4 text-blue-900 rounded"
                />
                <span>¿Habilitar Médico de Turno? (Opcional por Delegación)</span>
              </label>
            </div>

            {!habilitarForenses ? (
              <div className="p-3 bg-white/80 border border-blue-200 rounded-lg text-slate-600 text-xs">
                Esta delegación o turno de guardia no requiere médico forense asignado.
              </div>
            ) : (
              <div className="space-y-2.5 animate-in fade-in">
                {(formData.forensesTurno || []).map((f, idx) => {
                  const catalogo = config.medicosForensesCatalogo || [];
                  return (
                    <div
                      key={f.id || idx}
                      className="bg-white p-3 rounded-lg border border-blue-200 flex flex-col sm:flex-row sm:items-end gap-2.5"
                    >
                      <div className="flex-1 space-y-1.5">
                        <label className="block text-[11px] font-bold text-slate-700">
                          Médico de Turno {formData.forensesTurno && formData.forensesTurno.length > 1 ? `#${idx + 1}` : ''}
                        </label>
                        <SearchableSelect
                          size="sm"
                          allowCustom={true}
                          value={f.medicoNombre}
                          onChange={(val) => handleUpdateForense(idx, 'medicoNombre', val)}
                          options={catalogo}
                          placeholder="Seleccionar o escribir Médico de Turno..."
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveForense(idx)}
                        className="px-2.5 py-1.5 text-red-600 hover:text-red-800 hover:bg-red-50 border border-red-200 rounded-lg text-[11px] font-semibold flex items-center gap-1 self-start sm:self-end cursor-pointer"
                        title="Quitar médico"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Quitar</span>
                      </button>
                    </div>
                  );
                })}

                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={handleAddForense}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-blue-100 text-blue-900 border border-blue-300 rounded-lg font-bold text-xs cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar otro Médico de Turno</span>
                  </button>
                  <span className="text-[11px] text-slate-500">
                    La cantidad de examinados se puede cargar desde la columna Forense o el menú Forense Policial.
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* 4. Móviles Afectados al Servicio */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs uppercase flex items-center gap-1.5">
                <Car className="w-4 h-4 text-blue-900" />
                <span>4. Móviles Afectados al Servicio de Guardia ({formData.movilesAfectados.length})</span>
              </span>
              <span className="text-[11px] text-slate-500">
                Sincronización automática de odómetro con Parque Automotor
              </span>
            </div>

            <div className="space-y-2">
              {formData.movilesAfectados.map((m, idx) => {
                const fleetItem = movilesList.find((f) => f.id === m.movilId);
                const proxService = fleetItem?.proximoServiceKm || (fleetItem?.ultimoServiceKm ? fleetItem.ultimoServiceKm + (config.intervaloServiceKm || 10000) : 10000);
                const faltante = proxService - (m.kmActual || fleetItem?.kilometrajeActual || 0);

                return (
                  <div key={m.id || idx} className="bg-white p-2.5 rounded-lg border border-slate-200 shadow-2xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <Car className="w-3.5 h-3.5 text-blue-900 shrink-0" />
                        <span className="font-bold text-slate-800 text-xs truncate">{m.descripcion}</span>
                      </div>

                      <div className="flex items-center gap-2">
                        {/* Estado */}
                        <div className="w-36">
                          <SearchableSelect
                            size="sm"
                            allowCustom={false}
                            value={m.estado}
                            onChange={(val) => {
                              const updated = [...formData.movilesAfectados];
                              updated[idx] = { ...updated[idx], estado: val as any };
                              setFormData({ ...formData, movilesAfectados: updated });
                            }}
                            options={['En servicio', 'Fuera de servicio', 'En taller']}
                            placeholder="Estado..."
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const updated = [...formData.movilesAfectados];
                            updated.splice(idx, 1);
                            setFormData({ ...formData, movilesAfectados: updated });
                          }}
                          className="text-red-500 hover:text-red-700 p-1 cursor-pointer"
                          title="Quitar móvil"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center text-xs pt-1 border-t border-slate-100">
                      <div className="sm:col-span-5 flex items-center gap-1.5">
                        <span className="text-[10px] text-slate-500 font-semibold shrink-0">Odómetro:</span>
                        <input
                          type="number"
                          min="0"
                          value={m.kmActual ?? ''}
                          onChange={(e) => {
                            const updated = [...formData.movilesAfectados];
                            updated[idx] = { ...updated[idx], kmActual: Number(e.target.value) };
                            setFormData({ ...formData, movilesAfectados: updated });
                          }}
                          placeholder="Km actual"
                          className="w-full px-2 py-1 rounded border border-slate-300 font-mono font-bold text-xs"
                        />
                      </div>

                      <div className="sm:col-span-7 flex items-center justify-end text-[11px] text-slate-500">
                        {fleetItem && (
                          <span className={faltante <= 0 ? 'text-red-700 font-bold' : faltante <= (config.recordatorioServiceKm || 500) ? 'text-amber-700 font-bold' : 'text-emerald-700'}>
                            {faltante <= 0 ? `⚠️ Service vencido por ${Math.abs(faltante)} km` : `Próximo service: faltan ${faltante} km`}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2 border-t border-slate-200">
              <div className="sm:col-span-8">
                <input
                  type="text"
                  list="catalogo-moviles-guardia"
                  placeholder="Seleccionar o escribir móvil policial..."
                  value={nuevoMovilDesc}
                  onChange={(e) => setNuevoMovilDesc(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold"
                />
                <datalist id="catalogo-moviles-guardia">
                  {movilesList.map((m) => (
                    <option key={m.id} value={`${m.nroMovilInterno} ${m.marca} ${m.modelo} (${m.dominioPatente})`} />
                  ))}
                </datalist>
              </div>

              <div className="sm:col-span-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Km actual"
                  value={nuevoMovilKm}
                  onChange={(e) => setNuevoMovilKm(e.target.value ? Number(e.target.value) : '')}
                  className="w-full px-2 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-mono font-bold"
                  title="Odómetro al inicio de la guardia"
                />
              </div>

              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={handleAddMovilAfectado}
                  className="w-full px-3 py-1.5 bg-blue-900 hover:bg-blue-950 text-white font-bold rounded-lg text-xs cursor-pointer"
                >
                  + Asignar
                </button>
              </div>
            </div>
          </div>

          {/* Footer Modal */}
          <div className="pt-4 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-100 font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg font-bold flex items-center gap-1.5 shadow-sm"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isEditing ? 'Guardar Cambios' : 'Abrir Turno de Guardia'}</span>
            </button>
          </div>
        </form>
      </div>

      <OrdenGruposGuardiaModal
        isOpen={showOrdenGruposModal}
        items={grupoItemsParaOrdenar}
        currentOrder={groupOrder}
        onSaveOrder={handleSaveGroupOrder}
        onClose={() => setShowOrdenGruposModal(false)}
      />
    </div>
  );
};
