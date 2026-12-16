import React, { useState, useMemo } from 'react';
import {
  IntervencionParte,
  ParteNovedadesGuardia,
  AccidentologiaRegistro,
  InspeccionOcular,
  ExpedienteJudicial,
  CasoFaltaOficio,
  InformeTecnico,
  PersonalPolicialCausa,
  ConfiguracionSistema,
  Personal,
} from '../../types/police';
import { esTipoLesionADeterminar } from '../../utils/lesionesUtils';
import {
  ShieldAlert,
  Search,
  Filter,
  Download,
  Calendar,
  Building,
  User,
  Eye,
  FileText,
  BadgeAlert,
  Shield,
  Car,
  FileSpreadsheet,
  Camera,
  AlertTriangle,
  Scale,
  GraduationCap,
  Sparkles,
  MapPin,
  CheckCircle,
  BarChart3,
  Users,
} from 'lucide-react';
import {
  formatEfectivoDetallado,
  formatResumenPersonalPolicialReporte,
  getAccidentologiaEfectivos,
  getPersonalPolicialEfectivos,
} from '../../utils/personalPolicialUtils';
import { mergeIntervencionesSources } from '../../utils/accidentologiaSync';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderBarChartPng,
  renderDonutChartPng,
} from '../../utils/pdfChartUtils';

export type OrigenCausaPolicial =
  | 'intervencion-lc'
  | 'intervencion-vial'
  | 'inspeccion-ocular'
  | 'expediente'
  | 'falta-oficio'
  | 'informe-tecnico';

export interface ItemCausaPolicial {
  id: string;
  origen: OrigenCausaPolicial;
  origenLabel: string;
  codigoRef: string;
  fecha: string;
  hora?: string;
  caratulaOHecho: string;
  lugar?: string;
  dependenciaInterviniente: string;
  juzgadoOFiscalia?: string;
  personalPolicial: PersonalPolicialCausa;
  efectivosCausa: PersonalPolicialCausa[];
  totalEfectivosEnCausa: number;
  tipoLesion?: string;
  fallecido?: boolean;
  detallesExtra?: string;
  rawItem: any;
}

interface CausasPolicialesViewProps {
  intervencionesList: IntervencionParte[];
  partesGuardiaList?: ParteNovedadesGuardia[];
  accidentologiaList?: AccidentologiaRegistro[];
  inspeccionesList: InspeccionOcular[];
  expedientesList: ExpedienteJudicial[];
  casosFaltaOficioList: CasoFaltaOficio[];
  informesTecnicosList: InformeTecnico[];
  personalList?: Personal[];
  config: ConfiguracionSistema;
}

export const CausasPolicialesView: React.FC<CausasPolicialesViewProps> = ({
  intervencionesList = [],
  partesGuardiaList = [],
  accidentologiaList = [],
  inspeccionesList = [],
  expedientesList = [],
  casosFaltaOficioList = [],
  informesTecnicosList = [],
  personalList = [],
  config,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroOrigen, setFiltroOrigen] = useState<string>('todos');
  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [filtroJerarquia, setFiltroJerarquia] = useState<string>('todas');
  const [filtroDependencia, setFiltroDependencia] = useState<string>('todas');
  const [filtroTipoLesion, setFiltroTipoLesion] = useState<string>('todas');
  const [soloFallecidos, setSoloFallecidos] = useState<boolean>(false);
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');
  const [selectedItem, setSelectedItem] = useState<ItemCausaPolicial | null>(null);
  const [mostrarStats, setMostrarStats] = useState(false);

  // Consolidar todas las fuentes que involucran Personal Policial
  const todosLosCasos: ItemCausaPolicial[] = useMemo(() => {
    const items: ItemCausaPolicial[] = [];
    const allIntervenciones = mergeIntervencionesSources(intervencionesList, partesGuardiaList);
    const coveredIntervIds = new Set<string>();

    // 1. Intervenciones: LC y Viales (combina involucrados policiales y personalPolicialList)
    allIntervenciones.forEach((int) => {
      const esLC = int.tipoIntervencion === 'Criminalística';
      const efectivos = getPersonalPolicialEfectivos(int);
      if (efectivos.length > 0) {
        coveredIntervIds.add(int.id);
      }
      const polInvolucrados = (int.involucrados || []).filter((i) => i.esPersonalPolicial);

      efectivos.forEach((ef, idx) => {
        const matchedInv = polInvolucrados.find(
          (inv) =>
            (ef.dni && inv.dni && inv.dni.trim() === ef.dni.trim()) ||
            (ef.apellidoYNombre && inv.apellidoYNombre.trim().toLowerCase() === ef.apellidoYNombre.trim().toLowerCase())
        );
        items.push({
          id: `int-${int.id}-pol-${idx}`,
          origen: esLC ? 'intervencion-lc' : 'intervencion-vial',
          origenLabel: esLC ? 'Intervención LC' : 'Siniestro Vial',
          codigoRef: int.codigoIntervencion || `Int. #${int.nroCorrelativo}`,
          fecha: int.inspeccionFecha,
          hora: int.inspeccionHora,
          caratulaOHecho: int.hecho || 'Intervención en Escena',
          lugar: int.inspeccionLugar || int.direccion,
          dependenciaInterviniente: int.dependencia,
          personalPolicial: {
            ...ef,
            plaza: ef.plaza || matchedInv?.plaza || 'S/D',
            rol: ef.rol || matchedInv?.condicion || matchedInv?.funcionEnHecho || 'Involucrado',
            dependenciaRevista: ef.dependenciaRevista || ef.destino || matchedInv?.destino || int.personalPolicial?.dependenciaRevista,
          },
          efectivosCausa: efectivos,
          totalEfectivosEnCausa: efectivos.length,
          tipoLesion: ef.tipoLesion || matchedInv?.tipoLesion || 'Sin Lesiones',
          fallecido: !!matchedInv?.fallecido,
          detallesExtra: int.sintesisHecho || int.laborCriminalistica,
          rawItem: int,
        });
      });
    });

    // 1b. Siniestros de Accidentología cargados manualmente con Personal Policial
    accidentologiaList.forEach((acc) => {
      if (acc.situacionLaboral === 'CIVIL / PARTICULAR') return;
      if (acc.intervencionId && coveredIntervIds.has(acc.intervencionId)) return;
      const efectivos = getAccidentologiaEfectivos(acc);
      efectivos.forEach((ef, idx) => {
        items.push({
          id: `acc-${acc.id}-pol-${idx}`,
          origen: 'intervencion-vial',
          origenLabel: 'Accidentología Vial',
          codigoRef: acc.codigo,
          fecha: acc.fecha,
          hora: acc.horarioOcurrido,
          caratulaOHecho: acc.tipoSiniestro || 'Siniestro Vial con Personal Policial',
          lugar: `${acc.lugarOcurrido || ''} (${acc.localidad || ''})`.trim(),
          dependenciaInterviniente: acc.dependenciaInterviniente || 'Delegación Accidentológica',
          personalPolicial: {
            ...ef,
            plaza: ef.plaza || 'S/D',
            rol: ef.rol || acc.resultadoPolicial || 'Involucrado',
            dependenciaRevista: ef.dependenciaRevista || ef.destino || acc.destino,
          },
          efectivosCausa: efectivos,
          totalEfectivosEnCausa: efectivos.length,
          tipoLesion: ef.tipoLesion || acc.tipoLesiones || 'Sin Lesiones',
          fallecido: (ef.tipoLesion || acc.tipoLesiones || '').toLowerCase().includes('óbito'),
          detallesExtra: acc.observacionesSiniestro || acc.evidencias,
          rawItem: acc,
        });
      });
    });

    // 2. Inspecciones Oculares
    inspeccionesList.forEach((io) => {
      const efectivos = getPersonalPolicialEfectivos(io);
      if (io.involucraPersonalPolicial || efectivos.length > 0) {
        efectivos.forEach((ef, idx) => {
          items.push({
            id: `io-${io.id}-pol-${idx}`,
            origen: 'inspeccion-ocular',
            origenLabel: 'Inspección Ocular',
            codigoRef: io.nroIO || 'I.O. s/n',
            fecha: io.fecha,
            hora: io.hora,
            caratulaOHecho: io.hecho || 'Inspección Ocular Técnica',
            lugar: io.direccion || io.lugar,
            dependenciaInterviniente: io.dependenciaSolicitante,
            personalPolicial: ef,
            efectivosCausa: efectivos,
            totalEfectivosEnCausa: efectivos.length,
            tipoLesion: ef.tipoLesion,
            detallesExtra: io.resumen || io.conclusiones,
            rawItem: io,
          });
        });
      }
    });

    // 3. Expedientes Judiciales (incluye soporte PPI y personalPolicialList)
    expedientesList.forEach((exp) => {
      const efectivos = getPersonalPolicialEfectivos(exp);
      if (exp.involucraPersonalPolicial || exp.ppi?.tienePPI || efectivos.length > 0) {
        efectivos.forEach((ef, idx) => {
          items.push({
            id: `exp-${exp.id}-pol-${idx}`,
            origen: 'expediente',
            origenLabel: 'Expediente Judicial',
            codigoRef: `Exp. ${exp.nroExpediente || ''} (Of. ${exp.nroOficioLetras || ''})`,
            fecha: exp.fechaRegistro,
            caratulaOHecho: exp.caratulaOrigen || 'Causa Judicial en Trámite',
            dependenciaInterviniente: exp.dependenciaSolicitante,
            juzgadoOFiscalia: exp.juzgadoFiscalia,
            personalPolicial: {
              ...ef,
              observaciones: ef.observaciones || exp.observaciones,
            },
            efectivosCausa: efectivos,
            totalEfectivosEnCausa: efectivos.length,
            detallesExtra: exp.resumen || exp.tareaRealizada,
            rawItem: exp,
          });
        });
      }
    });

    // 4. Casos Falta de Oficio
    casosFaltaOficioList.forEach((cfo) => {
      const efectivos = getPersonalPolicialEfectivos(cfo);
      if (cfo.involucraPersonalPolicial || efectivos.length > 0) {
        efectivos.forEach((ef, idx) => {
          items.push({
            id: `cfo-${cfo.id}-pol-${idx}`,
            origen: 'falta-oficio',
            origenLabel: 'Falta de Oficio',
            codigoRef: `Pendiente #${cfo.id.slice(-4)}`,
            fecha: cfo.fechaRegistro,
            caratulaOHecho: cfo.resumen || 'Intervención preventiva sin oficio inicial',
            dependenciaInterviniente: cfo.dependenciaSolicitante,
            personalPolicial: ef,
            efectivosCausa: efectivos,
            totalEfectivosEnCausa: efectivos.length,
            detallesExtra: cfo.tareaRealizada || cfo.observaciones,
            rawItem: cfo,
          });
        });
      }
    });

    // 5. Informes Técnicos Periciales
    informesTecnicosList.forEach((inf) => {
      const efectivos = getPersonalPolicialEfectivos(inf);
      if (inf.involucraPersonalPolicial || efectivos.length > 0) {
        efectivos.forEach((ef, idx) => {
          items.push({
            id: `inf-${inf.id}-pol-${idx}`,
            origen: 'informe-tecnico',
            origenLabel: 'Informe Técnico',
            codigoRef: `Of. ${inf.oficioNro} - Exp. ${inf.nroExpediente}/${inf.anio}`,
            fecha: inf.fecha,
            caratulaOHecho: inf.caratula,
            dependenciaInterviniente: inf.dependenciaInterviniente,
            juzgadoOFiscalia: inf.juzgado,
            personalPolicial: ef,
            efectivosCausa: efectivos,
            totalEfectivosEnCausa: efectivos.length,
            detallesExtra: inf.dictamenTexto || `Licenciado: ${inf.licenciadoACargoNombre}`,
            rawItem: inf,
          });
        });
      }
    });

    // Ordenar de más reciente a más antiguo
    return items.sort((a, b) => (b.fecha > a.fecha ? 1 : -1));
  }, [
    intervencionesList,
    partesGuardiaList,
    accidentologiaList,
    inspeccionesList,
    expedientesList,
    casosFaltaOficioList,
    informesTecnicosList,
  ]);

  const dependenciasUnicas = useMemo(() => {
    const set = new Set<string>();
    todosLosCasos.forEach((c) => {
      if (c.dependenciaInterviniente) set.add(c.dependenciaInterviniente);
    });
    return Array.from(set).sort();
  }, [todosLosCasos]);

  const lesionesUnicas = useMemo(() => {
    const set = new Set<string>(['Sin Lesiones', 'Leves', 'Graves', 'Gravísimas', 'A Determinar']);
    todosLosCasos.forEach((c) => {
      if (c.tipoLesion) set.add(c.tipoLesion);
    });
    return Array.from(set);
  }, [todosLosCasos]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroOrigen !== 'todos') count++;
    if (filtroRol !== 'todos') count++;
    if (filtroJerarquia !== 'todas') count++;
    if (filtroDependencia !== 'todas') count++;
    if (filtroTipoLesion !== 'todas') count++;
    if (soloFallecidos) count++;
    if (fechaDesde) count++;
    if (fechaHasta) count++;
    return count;
  }, [
    searchTerm,
    filtroOrigen,
    filtroRol,
    filtroJerarquia,
    filtroDependencia,
    filtroTipoLesion,
    soloFallecidos,
    fechaDesde,
    fechaHasta,
  ]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroOrigen('todos');
    setFiltroRol('todos');
    setFiltroJerarquia('todas');
    setFiltroDependencia('todas');
    setFiltroTipoLesion('todas');
    setSoloFallecidos(false);
    setFechaDesde('');
    setFechaHasta('');
  };

  // Filtrado reactivo
  const filteredCasos = useMemo(() => {
    const term = searchTerm.toLowerCase();
    return todosLosCasos.filter((item) => {
      const matchSearch =
        !term ||
        (item.personalPolicial?.plaza || '').toLowerCase().includes(term) ||
        (item.personalPolicial?.apellidoYNombre || '').toLowerCase().includes(term) ||
        Boolean(item.personalPolicial?.dni && item.personalPolicial.dni.includes(searchTerm)) ||
        (item.caratulaOHecho || '').toLowerCase().includes(term) ||
        (item.codigoRef || '').toLowerCase().includes(term) ||
        (item.dependenciaInterviniente || '').toLowerCase().includes(term) ||
        Boolean(
          item.personalPolicial?.dependenciaRevista &&
          item.personalPolicial.dependenciaRevista.toLowerCase().includes(term)
        );

      const matchOrigen = filtroOrigen === 'todos' || item.origen === filtroOrigen;
      const matchRol =
        filtroRol === 'todos' ||
        Boolean(
          item.personalPolicial?.rol &&
          item.personalPolicial.rol.toLowerCase().includes(filtroRol.toLowerCase())
        );
      const matchJerarquia =
        filtroJerarquia === 'todas' || item.personalPolicial?.jerarquia === filtroJerarquia;
      const matchDep =
        filtroDependencia === 'todas' || item.dependenciaInterviniente === filtroDependencia;
      const matchLesion =
        filtroTipoLesion === 'todas' || (item.tipoLesion || 'Sin Lesiones') === filtroTipoLesion;
      const matchFallecido = !soloFallecidos || !!item.fallecido;
      const matchFechaDesde = !fechaDesde || (item.fecha && item.fecha >= fechaDesde);
      const matchFechaHasta = !fechaHasta || (item.fecha && item.fecha <= fechaHasta);

      return (
        matchSearch &&
        matchOrigen &&
        matchRol &&
        matchJerarquia &&
        matchDep &&
        matchLesion &&
        matchFallecido &&
        matchFechaDesde &&
        matchFechaHasta
      );
    });
  }, [
    todosLosCasos,
    searchTerm,
    filtroOrigen,
    filtroRol,
    filtroJerarquia,
    filtroDependencia,
    filtroTipoLesion,
    soloFallecidos,
    fechaDesde,
    fechaHasta,
  ]);

  const causasPagination = usePagination(filteredCasos, 20);

  // Métricas y Contadores KPI
  const metricas = useMemo(() => {
    const total = todosLosCasos.length;
    const enIntervenciones = todosLosCasos.filter(
      (c) => c.origen === 'intervencion-lc' || c.origen === 'intervencion-vial'
    ).length;
    const enInspecciones = todosLosCasos.filter((c) => c.origen === 'inspeccion-ocular').length;
    const enExpedientes = todosLosCasos.filter(
      (c) => c.origen === 'expediente' || c.origen === 'falta-oficio'
    ).length;
    const enInformes = todosLosCasos.filter((c) => c.origen === 'informe-tecnico').length;

    const imputados = todosLosCasos.filter(
      (c) =>
        c.personalPolicial.rol?.toLowerCase().includes('imputado') ||
        c.personalPolicial.rol?.toLowerCase().includes('aprehendido')
    ).length;
    const damnificados = todosLosCasos.filter(
      (c) =>
        c.personalPolicial.rol?.toLowerCase().includes('damnificado') ||
        c.personalPolicial.rol?.toLowerCase().includes('víctima')
    ).length;

    const causasMultiSet = new Set<string>();
    todosLosCasos.forEach((c) => {
      if (c.totalEfectivosEnCausa > 1) {
        causasMultiSet.add(`${c.origen}:${c.codigoRef}:${c.fecha}`);
      }
    });

    return {
      total,
      enIntervenciones,
      enInspecciones,
      enExpedientes,
      enInformes,
      imputados,
      damnificados,
      causasMultiEfectivos: causasMultiSet.size,
    };
  }, [todosLosCasos]);

  const causasStats = useMemo(() => {
    const kpis: StatKpiItem[] = [
      {
        label: 'Total Causas Consolidadas',
        value: metricas.total,
        detail:
          metricas.causasMultiEfectivos > 0
            ? `${filteredCasos.length} en vista • ${metricas.causasMultiEfectivos} causas c/ múltiples efectivos`
            : `${filteredCasos.length} en vista filtrada`,
        tone: 'navy',
      },
      {
        label: 'Intervenciones LC / Viales',
        value: metricas.enIntervenciones,
        detail: `${metricas.enInspecciones} insp. oculares`,
        tone: 'blue',
      },
      {
        label: 'Expedientes / Falta Oficio',
        value: metricas.enExpedientes,
        detail: `${metricas.enInformes} inf. técnicos`,
        tone: 'emerald',
      },
      {
        label: 'Imputados vs Damnificados',
        value: `${metricas.imputados} / ${metricas.damnificados}`,
        detail: 'Condición procesal',
        tone: 'rose',
      },
    ];

    const byOrigen = new Map<string, number>();
    const byRol = new Map<string, number>();
    todosLosCasos.forEach((c) => {
      byOrigen.set(c.origenLabel, (byOrigen.get(c.origenLabel) || 0) + 1);
      const rol = c.personalPolicial.rol || 'Involucrado';
      byRol.set(rol, (byRol.get(rol) || 0) + 1);
    });

    const charts: StatChartConfig[] = [
      {
        id: 'causas-origen',
        title: 'Casos por Módulo de Origen',
        subtitle: 'Distribución de actuaciones con personal policial',
        type: 'bar',
        data: Array.from(byOrigen.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
        valueLabel: 'Casos',
        primaryColor: '#11264d',
      },
      {
        id: 'causas-rol',
        title: 'Condición / Rol en el Hecho',
        subtitle: 'Situación del efectivo involucrado',
        type: 'donut',
        data: Array.from(byRol.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
      },
    ];

    return { kpis, charts };
  }, [metricas, todosLosCasos, filteredCasos.length]);

  // Exportar Libro / Registro Oficial a PDF con selección de papel, gráficos y vista previa
  const handleExportLibroPdf = () => {
    const fileName = `Registro_Causas_Personal_Policial_${new Date().toISOString().slice(0, 10)}.pdf`;
    requestPdfExport({
      title: 'Registro Oficial de Causas con Personal Policial Involucrado',
      fileName,
      defaultOrientation: 'landscape',
      defaultPaperSize: 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF({
          orientation: resolveJsPdfOrientation(opts.orientation),
          unit: 'mm',
          format: resolveJsPdfFormat(opts.paperSize),
        });

        let curY = drawPoliceHeader(
          doc,
          config,
          `REGISTRO OFICIAL DE HECHOS Y CAUSAS CON PERSONAL POLICIAL INVOLUCRADO`,
          10
        );

        const filtImp = filteredCasos.filter(
          (c) =>
            c.personalPolicial.rol?.toLowerCase().includes('imputado') ||
            c.personalPolicial.rol?.toLowerCase().includes('aprehendido')
        ).length;
        const filtDam = filteredCasos.filter(
          (c) =>
            c.personalPolicial.rol?.toLowerCase().includes('damnificado') ||
            c.personalPolicial.rol?.toLowerCase().includes('víctima')
        ).length;
        const filtFall = filteredCasos.filter((c) => c.fallecido).length;
        const multiCausasMap = new Map<string, ItemCausaPolicial>();
        filteredCasos.forEach((c) => {
          if (c.totalEfectivosEnCausa > 1) {
            const key = `${c.origen}:${c.codigoRef}:${c.fecha}`;
            if (!multiCausasMap.has(key)) {
              multiCausasMap.set(key, c);
            }
          }
        });

        curY = drawExecutiveKpiStrip(
          doc,
          curY + 1,
          [
            {
              label: 'Registros Listados',
              value: filteredCasos.length,
              subtitle:
                multiCausasMap.size > 0
                  ? `${multiCausasMap.size} causas c/ múltiples efectivos`
                  : 'Registro consolidado',
              accentColor: [17, 38, 77],
            },
            { label: 'Imputados / Apreh.', value: filtImp, subtitle: 'Condición procesal', accentColor: [220, 38, 38] },
            { label: 'Damnificados', value: filtDam, subtitle: 'Víctimas / afectados', accentColor: [15, 118, 110] },
            { label: 'Fallecidos', value: filtFall, subtitle: 'Óbitos registrados', accentColor: [71, 85, 105] },
          ],
          10
        );

        const mapOrig = new Map<string, number>();
        const mapRol = new Map<string, number>();
        filteredCasos.forEach((c) => {
          mapOrig.set(c.origenLabel, (mapOrig.get(c.origenLabel) || 0) + 1);
          const rol = c.personalPolicial.rol || 'Involucrado';
          mapRol.set(rol, (mapRol.get(rol) || 0) + 1);
        });
        const imgOrig = renderBarChartPng(
          Array.from(mapOrig.entries()).map(([label, value]) => ({ label, value })),
          { barColor: '#11264d' }
        );
        const imgRol = renderDonutChartPng(
          Array.from(mapRol.entries()).map(([label, value]) => ({ label, value })),
          { centerLabel: 'CASOS' }
        );
        curY = drawChartSectionGrid(
          doc,
          curY,
          [
            { title: 'Actuaciones por Módulo de Origen', subtitle: 'Fuente del registro', imageDataUrl: imgOrig },
            { title: 'Rol / Condición del Efectivo', subtitle: 'Distribución procesal', imageDataUrl: imgRol },
          ],
          10
        );

        const headers = [
          [
            'N°',
            'FECHA',
            'ORIGEN / REF.',
            'PLAZA',
            'JERARQUÍA Y NOMBRE',
            'ROL / CONDICIÓN',
            'HECHO / CARÁTULA',
            'DEP. REVISTA',
            'DEP. SOLICITANTE / JUZGADO',
          ],
        ];

        const bodyData = filteredCasos.map((item, idx) => [
          (idx + 1).toString(),
          item.hora ? `${item.fecha}\n${item.hora} hs` : item.fecha,
          `${item.origenLabel}\n${item.codigoRef}`,
          item.personalPolicial.plaza || 's/p',
          `${item.personalPolicial.jerarquia}\n${item.personalPolicial.apellidoYNombre}${
            item.personalPolicial.dni ? `\nDNI: ${item.personalPolicial.dni}` : ''
          }`,
          item.personalPolicial.rol || 'Involucrado',
          item.totalEfectivosEnCausa > 1
            ? `${item.caratulaOHecho}\n[CAUSA CON MÚLTIPLES EFECTIVOS POLICIALES INVOLUCRADOS: ${item.totalEfectivosEnCausa} efectivos]`
            : item.caratulaOHecho,
          item.personalPolicial.dependenciaRevista || 'No consignada',
          `${item.dependenciaInterviniente}${
            item.juzgadoOFiscalia ? `\nJuzg: ${item.juzgadoOFiscalia}` : ''
          }`,
        ]);

        autoTable(doc, {
          startY: Math.max(curY + 2, 46),
          head: headers,
          body: bodyData,
          theme: 'grid',
          styles: {
            fontSize: 7.5,
            cellPadding: 2,
            valign: 'middle',
          },
          headStyles: {
            fillColor: [15, 23, 42],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
          },
          columnStyles: {
            0: { cellWidth: 10, halign: 'center' },
            1: { cellWidth: 20, halign: 'center' },
            2: { cellWidth: 32 },
            3: { cellWidth: 18, halign: 'center', fontStyle: 'bold' },
            4: { cellWidth: 42, fontStyle: 'bold' },
            5: { cellWidth: 28, halign: 'center' },
            6: { cellWidth: 50 },
            7: { cellWidth: 32 },
            8: { cellWidth: 'auto' },
          },
          didDrawPage: () => {
            drawPoliceFooter(doc, config);
          },
        });

        if (multiCausasMap.size > 0) {
          const afterTableY = (doc as any).lastAutoTable.finalY + 6;
          const multiRows = Array.from(multiCausasMap.values()).map((c, mIdx) => [
            (mIdx + 1).toString(),
            c.hora ? `${c.fecha}\n${c.hora} hs` : c.fecha,
            `${c.origenLabel}\n${c.codigoRef}`,
            c.caratulaOHecho,
            formatResumenPersonalPolicialReporte(c.efectivosCausa),
          ]);

          autoTable(doc, {
            startY: afterTableY,
            head: [
              [
                {
                  content: `DETALLE DE CAUSAS CON MÚLTIPLES EFECTIVOS POLICIALES INVOLUCRADOS (${multiCausasMap.size} causas)`,
                  colSpan: 5,
                  styles: {
                    fillColor: [153, 27, 27],
                    textColor: [255, 255, 255],
                    fontStyle: 'bold',
                    halign: 'left',
                  },
                },
              ],
              ['N°', 'FECHA', 'ORIGEN / REF.', 'HECHO / CARÁTULA', 'EFECTIVOS POLICIALES INVOLUCRADOS EN LA CAUSA'],
            ],
            body: multiRows,
            theme: 'grid',
            styles: { fontSize: 7.4, cellPadding: 2, valign: 'top' },
            headStyles: { fillColor: [30, 41, 59], textColor: [255, 255, 255], fontStyle: 'bold' },
            columnStyles: {
              0: { cellWidth: 10, halign: 'center' },
              1: { cellWidth: 22, halign: 'center' },
              2: { cellWidth: 36 },
              3: { cellWidth: 58 },
              4: { cellWidth: 'auto' },
            },
            didDrawPage: () => {
              drawPoliceFooter(doc, config);
            },
          });
        }

        return doc;
      },
    });
  };

  // Helper para badge de origen
  const getOrigenBadge = (origen: OrigenCausaPolicial) => {
    switch (origen) {
      case 'intervencion-lc':
        return {
          bg: 'bg-indigo-100 text-indigo-900 border-indigo-200',
          icon: Shield,
          text: 'Intervención LC',
        };
      case 'intervencion-vial':
        return {
          bg: 'bg-blue-100 text-blue-900 border-blue-200',
          icon: Car,
          text: 'Siniestro Vial',
        };
      case 'inspeccion-ocular':
        return {
          bg: 'bg-amber-100 text-amber-900 border-amber-200',
          icon: Camera,
          text: 'Inspección Ocular',
        };
      case 'expediente':
        return {
          bg: 'bg-emerald-100 text-emerald-900 border-emerald-200',
          icon: Scale,
          text: 'Expediente Judicial',
        };
      case 'falta-oficio':
        return {
          bg: 'bg-rose-100 text-rose-900 border-rose-200',
          icon: AlertTriangle,
          text: 'Falta de Oficio',
        };
      case 'informe-tecnico':
        return {
          bg: 'bg-purple-100 text-purple-900 border-purple-200',
          icon: GraduationCap,
          text: 'Informe Técnico',
        };
      default:
        return {
          bg: 'bg-slate-100 text-slate-800 border-slate-200',
          icon: FileText,
          text: 'Actuación',
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Encabezado Principal */}
      <div className="bg-gradient-to-r from-red-950 via-slate-900 to-blue-950 p-6 rounded-2xl shadow-xl text-white border border-red-900/40 relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-10 -translate-y-10 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Módulo de Control y Seguimiento Institucional</span>
            </div>
            <h1 className="text-2xl font-black tracking-tight flex items-center gap-2">
              <span>Causas y Hechos con Personal Policial</span>
              <span className="text-xs bg-red-600/80 text-white px-2.5 py-0.5 rounded-full font-mono border border-red-400">
                {metricas.total} Registros
              </span>
              {metricas.causasMultiEfectivos > 0 && (
                <span className="text-xs bg-amber-400/20 text-amber-200 px-2.5 py-0.5 rounded-full font-bold border border-amber-400/40">
                  {metricas.causasMultiEfectivos} causas c/ múltiples efectivos
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-300 max-w-2xl">
              Consolidación automática y centralizada de todos los hechos, inspecciones oculares,
              siniestros viales, expedientes judiciales e informes técnicos que involucran a
              efectivos policiales (requiriendo obligatoriamente Jerarquía, Plaza N° y Apellido y Nombre).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
            <button
              type="button"
              onClick={() => setMostrarStats((prev) => !prev)}
              className={`flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-bold rounded-xl border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mostrarStats
                  ? 'bg-white text-slate-900 border-white'
                  : 'bg-slate-800/80 hover:bg-slate-800 text-white border-slate-700'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Estadísticas</span>
            </button>

            <button
              onClick={handleExportLibroPdf}
              className="flex items-center gap-2 px-4 py-2.5 bg-red-700 hover:bg-red-600 text-white text-xs font-bold rounded-xl shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-red-500"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Libro Oficial PDF</span>
            </button>
          </div>
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Causas con Personal Policial"
          subtitle="Consolidado de intervenciones, expedientes, roles procesales y lesiones"
          kpis={causasStats.kpis}
          charts={causasStats.charts}
          onExportPdf={handleExportLibroPdf}
          exportPdfLabel="Exportar Libro Oficial (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Tarjetas KPI */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-500 uppercase block">Total Causas</span>
          <div className="text-2xl font-black text-slate-900 mt-0.5">{metricas.total}</div>
          <span className="text-[10px] text-slate-400">En toda la Delegación</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-indigo-200 bg-indigo-50/20 shadow-2xs">
          <span className="text-[11px] font-bold text-indigo-700 uppercase block">Intervenciones</span>
          <div className="text-2xl font-black text-indigo-900 mt-0.5">{metricas.enIntervenciones}</div>
          <span className="text-[10px] text-indigo-500">LC y Siniestros Viales</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-amber-200 bg-amber-50/20 shadow-2xs">
          <span className="text-[11px] font-bold text-amber-700 uppercase block">Insp. Oculares</span>
          <div className="text-2xl font-black text-amber-900 mt-0.5">{metricas.enInspecciones}</div>
          <span className="text-[10px] text-amber-500">I.O. en el lugar</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/20 shadow-2xs">
          <span className="text-[11px] font-bold text-emerald-700 uppercase block">Expedientes</span>
          <div className="text-2xl font-black text-emerald-900 mt-0.5">{metricas.enExpedientes}</div>
          <span className="text-[10px] text-emerald-500">Sumarios / Falta Oficio</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-purple-200 bg-purple-50/20 shadow-2xs">
          <span className="text-[11px] font-bold text-purple-700 uppercase block">Inf. Técnicos</span>
          <div className="text-2xl font-black text-purple-900 mt-0.5">{metricas.enInformes}</div>
          <span className="text-[10px] text-purple-500">Pericias elevadas</span>
        </div>

        <div className="bg-white p-3.5 rounded-xl border border-red-200 bg-red-50/30 shadow-2xs">
          <span className="text-[11px] font-bold text-red-700 uppercase block">Condición</span>
          <div className="text-xs font-bold text-slate-800 mt-1">
            <span className="text-red-700 font-black text-sm">{metricas.imputados}</span> Imputados
          </div>
          <div className="text-[10px] text-slate-500">
            <span className="text-emerald-700 font-bold">{metricas.damnificados}</span> Damnificados
          </div>
        </div>
      </div>

      {/* Barra de Filtros y Búsqueda Colapsable */}
      <CollapsibleFilterBar
        title="Búsqueda y Filtros de Causas Policiales"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span className="text-[11px] text-slate-500">
            Mostrando <strong>{filteredCasos.length}</strong> de {todosLosCasos.length} causas
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Buscar Plaza N°, Apellido, DNI, Hecho, Exp..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-red-600 focus:bg-white"
            />
          </div>

          <SearchableSelect
            size="sm"
            value={filtroOrigen}
            onChange={setFiltroOrigen}
            options={[
              { value: 'todos', label: 'Todos los Orígenes' },
              { value: 'intervencion-lc', label: 'Intervenciones LC' },
              { value: 'intervencion-vial', label: 'Siniestros Viales' },
              { value: 'inspeccion-ocular', label: 'Inspecciones Oculares' },
              { value: 'expediente', label: 'Expedientes Judiciales' },
              { value: 'falta-oficio', label: 'Falta de Oficio' },
              { value: 'informe-tecnico', label: 'Informes Técnicos' },
            ]}
            placeholder="Origen..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroRol}
            onChange={setFiltroRol}
            options={[
              { value: 'todos', label: 'Todas las Condiciones / Roles' },
              { value: 'imputado', label: 'Imputado' },
              { value: 'damnificado', label: 'Damnificado / Víctima' },
              { value: 'conductor', label: 'Conductor' },
              { value: 'testigo', label: 'Testigo' },
              { value: 'aprehendido', label: 'Aprehendido / Demorado' },
              { value: 'denunciante', label: 'Denunciante' },
              { value: 'franco', label: 'Franco de Servicio' },
              { value: 'sumariado', label: 'Sumariado Administrativo' },
              { value: 'disponibilidad', label: 'Disponibilidad / Pasiva' },
              { value: 'retirado', label: 'Retirado' },
            ]}
            placeholder="Condición / Rol..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroJerarquia}
            onChange={setFiltroJerarquia}
            options={[
              { value: 'todas', label: 'Todas las Jerarquías' },
              ...config.jerarquias.map((j) => ({ value: j, label: j })),
            ]}
            placeholder="Jerarquía..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroDependencia}
            onChange={setFiltroDependencia}
            options={[
              { value: 'todas', label: 'Todas las Dependencias' },
              ...dependenciasUnicas.map((d) => ({ value: d, label: d })),
            ]}
            placeholder="Dependencia..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroTipoLesion}
            onChange={setFiltroTipoLesion}
            options={[
              { value: 'todas', label: 'Tipo de Lesiones: Todas' },
              ...lesionesUnicas.map((l) => ({ value: l, label: l })),
            ]}
            placeholder="Lesiones..."
            allowCustom={false}
          />

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              title="Fecha Desde"
              className="w-full text-xs px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
            <span className="text-slate-400 text-[11px]">a</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              title="Fecha Hasta"
              className="w-full text-xs px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
          </div>

          <button
            type="button"
            onClick={() => setSoloFallecidos(!soloFallecidos)}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
              soloFallecidos
                ? 'bg-rose-700 text-white border-rose-800'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Solo Fallecidos
          </button>
        </div>
      </CollapsibleFilterBar>

      {/* Tabla Principal */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {filteredCasos.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ShieldAlert className="w-12 h-12 text-slate-300 mx-auto" />
            <h3 className="font-bold text-slate-800 text-sm">
              No se encontraron causas o hechos con Personal Policial
            </h3>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cuando en los módulos de Intervenciones, Inspecciones Oculares, Expedientes, Falta de Oficio o
              Informes Técnicos se marque la opción de hecho con personal policial (indicando Jerarquía,
              Plaza y Nombre), aparecerán automáticamente consolidados aquí.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Plaza N°</th>
                  <th className="py-2.5 px-3 min-w-[200px]">Efectivo Policial</th>
                  <th className="py-2.5 px-3">Rol en Hecho</th>
                  <th className="py-2.5 px-3">Origen / Código Ref.</th>
                  <th className="py-2.5 px-3">Fecha</th>
                  <th className="py-2.5 px-3 min-w-[220px]">Hecho / Carátula</th>
                  <th className="py-2.5 px-3">Unidad Revista</th>
                  <th className="py-2.5 px-3">Dependencia Solicitante</th>
                  <th className="py-2.5 px-3 text-right">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {causasPagination.paginatedItems.map((item) => {
                  const badge = getOrigenBadge(item.origen);
                  const Icon = badge.icon;
                  const esImputado =
                    item.personalPolicial.rol?.toLowerCase().includes('imputado') ||
                    item.personalPolicial.rol?.toLowerCase().includes('aprehendido');

                  return (
                    <tr key={item.id} className="hover:bg-amber-50/40 transition-colors">
                      {/* Plaza N° */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="font-mono font-bold text-xs bg-slate-900 text-amber-300 px-2 py-0.5 rounded shadow-2xs">
                          {item.personalPolicial.plaza || 's/p'}
                        </span>
                      </td>

                      {/* Efectivo Policial */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 text-xs uppercase">
                          {item.personalPolicial.apellidoYNombre}
                        </div>
                        <div className="text-[11px] font-semibold text-blue-900">
                          {item.personalPolicial.jerarquia}
                        </div>
                        {item.personalPolicial.dni && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            DNI: {item.personalPolicial.dni}
                          </div>
                        )}
                        {item.totalEfectivosEnCausa > 1 && (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-red-100 text-red-900 border border-red-300">
                              <Users className="w-2.5 h-2.5 text-red-700" />
                              <span>Múltiples efectivos ({item.totalEfectivosEnCausa} en causa)</span>
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Rol */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold border ${
                              esImputado
                                ? 'bg-red-50 text-red-800 border-red-300'
                                : 'bg-emerald-50 text-emerald-800 border-emerald-300'
                            }`}
                          >
                            {item.personalPolicial.rol || 'Involucrado'}
                          </span>
                          {item.tipoLesion && item.tipoLesion !== 'Sin Lesiones' && (
                            <span
                              className={`inline-block px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                esTipoLesionADeterminar(item.tipoLesion)
                                  ? 'bg-amber-100 text-amber-950 border-amber-400'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {esTipoLesionADeterminar(item.tipoLesion) ? `⚠ ${item.tipoLesion}` : item.tipoLesion}
                            </span>
                          )}
                          {item.fallecido && (
                            <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-slate-900 text-rose-200 border border-rose-500">
                              FALLECIDO
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Origen */}
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded border ${badge.bg}`}
                        >
                          <Icon className="w-3 h-3" />
                          <span>{badge.text}</span>
                        </span>
                        <div className="text-[10px] font-mono text-slate-500 mt-0.5 truncate max-w-[150px]">
                          {item.codigoRef}
                        </div>
                      </td>

                      {/* Fecha */}
                      <td className="py-2.5 px-3 whitespace-nowrap font-mono text-slate-800">
                        <div>{item.fecha}</div>
                        {item.hora && (
                          <div className="text-[10px] text-slate-400">{item.hora} hs.</div>
                        )}
                      </td>

                      {/* Hecho / Carátula */}
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900 line-clamp-2">
                          {item.caratulaOHecho}
                        </div>
                        {item.lugar && (
                          <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5 truncate max-w-[200px]">
                            <MapPin className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                            <span>{item.lugar}</span>
                          </div>
                        )}
                      </td>

                      {/* Unidad de Revista */}
                      <td className="py-2.5 px-3 text-[11px] text-slate-800">
                        {item.personalPolicial.dependenciaRevista || (
                          <span className="text-slate-400 italic">No consignada</span>
                        )}
                      </td>

                      {/* Dependencia Solicitante / Juzgado */}
                      <td className="py-2.5 px-3 text-[11px]">
                        <span className="font-semibold text-slate-800 block truncate max-w-[160px]">
                          {item.dependenciaInterviniente}
                        </span>
                        {item.juzgadoOFiscalia && (
                          <span className="text-[10px] text-slate-500 block truncate max-w-[160px]">
                            {item.juzgadoOFiscalia}
                          </span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        <button
                          onClick={() => setSelectedItem(item)}
                          className="p-1.5 text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          title="Ver Ficha Completa del Caso"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaginationBar
        totalItems={causasPagination.totalItems}
        currentPage={causasPagination.currentPage}
        pageSize={causasPagination.pageSize}
        totalPages={causasPagination.totalPages}
        onPageChange={causasPagination.setCurrentPage}
        onPageSizeChange={causasPagination.setPageSize}
        itemLabel="causas policiales"
      />

      {/* Modal Ficha Completa de la Causa con Personal Policial */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 border-b border-slate-200 bg-red-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShieldAlert className="w-5 h-5 text-amber-400" />
                <div>
                  <h3 className="font-bold text-sm">
                    Ficha de Caso con Personal Policial Involucrado
                  </h3>
                  <span className="text-[11px] text-slate-300 font-mono">
                    Plaza N° {selectedItem.personalPolicial.plaza} • {selectedItem.origenLabel}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              {/* Recuadro Destacado del Efectivo */}
              <div className="p-4 rounded-xl border border-amber-300 bg-amber-50/60 space-y-2">
                <span className="text-[10px] font-bold text-amber-900 uppercase tracking-wider block">
                  Datos del Efectivo Policial
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block text-[10px]">Jerarquía:</span>
                    <span className="font-bold text-blue-950 text-sm">
                      {selectedItem.personalPolicial.jerarquia}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Plaza Policial N°:</span>
                    <span className="font-mono font-bold text-amber-900 bg-white px-2 py-0.5 rounded border border-amber-200 text-sm">
                      {selectedItem.personalPolicial.plaza}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Apellido y Nombre:</span>
                    <span className="font-bold text-slate-900 uppercase text-sm">
                      {selectedItem.personalPolicial.apellidoYNombre}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">D.N.I.:</span>
                    <span className="font-mono text-slate-800">
                      {selectedItem.personalPolicial.dni || 'No consignado'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Rol / Condición en la Causa:</span>
                    <span className="font-bold text-red-800 text-xs">
                      {selectedItem.personalPolicial.rol || 'Involucrado'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[10px]">Dependencia de Revista:</span>
                    <span className="font-semibold text-slate-800">
                      {selectedItem.personalPolicial.dependenciaRevista || 'No consignada'}
                    </span>
                  </div>
                </div>

                {selectedItem.personalPolicial.observaciones && (
                  <div className="mt-2 pt-2 border-t border-amber-200 text-[11px] text-amber-950 italic">
                    <strong>Observaciones del efectivo:</strong> {selectedItem.personalPolicial.observaciones}
                  </div>
                )}
              </div>

              {selectedItem.totalEfectivosEnCausa > 1 && (
                <div className="p-4 rounded-xl border-2 border-red-300 bg-red-50/70 space-y-2">
                  <div className="flex items-center gap-2 font-extrabold text-red-950 text-xs">
                    <Users className="w-4 h-4 text-red-700" />
                    <span>
                      Causa con múltiples efectivos policiales involucrados ({selectedItem.totalEfectivosEnCausa} efectivos)
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {selectedItem.efectivosCausa.map((ef, idx) => (
                      <div
                        key={idx}
                        className="p-2 bg-white rounded-lg border border-red-200 text-[11px] text-slate-800 flex items-start gap-2"
                      >
                        <span className="font-mono font-bold text-red-800 shrink-0">{idx + 1}.</span>
                        <span>{formatEfectivoDetallado(ef)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Datos de la Causa / Actuación */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2.5">
                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">
                  Detalles de la Causa / Actuación Origen
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-400 block text-[10px]">Módulo de Origen:</span>
                    <span className="font-bold text-slate-900">{selectedItem.origenLabel}</span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Código / Oficio de Ref.:</span>
                    <span className="font-mono font-bold text-blue-900">
                      {selectedItem.codigoRef}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Fecha del Hecho / Causa:</span>
                    <span className="font-semibold text-slate-800">
                      {selectedItem.fecha} {selectedItem.hora ? `a las ${selectedItem.hora} hs.` : ''}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block text-[10px]">Dependencia Solicitante:</span>
                    <span className="font-semibold text-slate-800">
                      {selectedItem.dependenciaInterviniente}
                    </span>
                  </div>
                  {selectedItem.juzgadoOFiscalia && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block text-[10px]">Juzgado / Fiscalía:</span>
                      <span className="font-semibold text-slate-800">
                        {selectedItem.juzgadoOFiscalia}
                      </span>
                    </div>
                  )}
                  {selectedItem.lugar && (
                    <div className="sm:col-span-2">
                      <span className="text-slate-400 block text-[10px]">Lugar de Ocurrido:</span>
                      <span className="font-semibold text-slate-800">{selectedItem.lugar}</span>
                    </div>
                  )}
                </div>

                <div>
                  <span className="text-slate-400 block text-[10px] mb-0.5">Carátula / Hecho:</span>
                  <div className="p-2.5 bg-white rounded border border-slate-200 font-bold text-slate-900">
                    {selectedItem.caratulaOHecho}
                  </div>
                </div>

                {selectedItem.detallesExtra && (
                  <div>
                    <span className="text-slate-400 block text-[10px] mb-0.5">
                      Síntesis / Tarea / Dictamen:
                    </span>
                    <div className="p-2.5 bg-white rounded border border-slate-200 text-slate-700 whitespace-pre-line">
                      {selectedItem.detallesExtra}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 border-t border-slate-200 bg-slate-50 flex items-center justify-between">
              <span className="text-[11px] text-slate-500 font-mono">
                ID del Registro: {selectedItem.id}
              </span>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-bold text-xs cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
