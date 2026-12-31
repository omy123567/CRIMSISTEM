import React, { useState, useMemo } from 'react';
import {
  X,
  Calendar,
  FileText,
  Download,
  Users,
  UserCheck,
  ShieldAlert,
  SlidersHorizontal,
  CheckSquare,
  Square,
  Search,
  Building2,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ConfiguracionSistema,
  DelegacionPolicial,
  LicenciaPolicial,
  PdfPaperSize,
  Personal,
  TipoLicenciaConfig,
  UsuarioSistema,
} from '../../types/police';
import { formatFechaDisplay } from '../../services/licenciaService';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import {
  requestPdfExport,
  resolveJsPdfFormat,
  resolveJsPdfOrientation,
} from '../../services/pdfExportBus';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  drawReportFilterBanner,
  renderHorizontalBarChartPng,
  renderDonutChartPng,
} from '../../utils/pdfChartUtils';
import { SearchableSelect } from '../common/SearchableSelect';

export type PeriodoReporteLicencia = 'semana' | 'mes' | 'anio' | 'personalizado' | 'todo';

export interface ColumnasReporteLicencia {
  delegacion: boolean;
  jerarquia: boolean;
  apellidoYNombre: boolean;
  dni: boolean;
  antiguedad: boolean;
  fechaSalida: boolean;
  tipoLicencia: boolean;
  dias: boolean;
  reanudacion: boolean;
  imputacion: boolean;
  estado: boolean;
  disposicion: boolean;
  observaciones: boolean;
}

const COLUMN_DEFS: Array<{ key: keyof ColumnasReporteLicencia; label: string }> = [
  { key: 'delegacion', label: 'Delegación' },
  { key: 'jerarquia', label: 'Jerarquía' },
  { key: 'apellidoYNombre', label: 'Apellido y Nombre' },
  { key: 'dni', label: 'DNI' },
  { key: 'antiguedad', label: 'Antigüedad / Ingreso' },
  { key: 'fechaSalida', label: 'Fecha de Salida' },
  { key: 'tipoLicencia', label: 'Tipo de Licencia' },
  { key: 'dias', label: 'Días (+ Art. 11)' },
  { key: 'reanudacion', label: 'Reanudación' },
  { key: 'imputacion', label: 'Imputación Multi-Año' },
  { key: 'estado', label: 'Estado' },
  { key: 'disposicion', label: 'Disposición N°' },
  { key: 'observaciones', label: 'Observaciones' },
];

const DEFAULT_COLUMNS: ColumnasReporteLicencia = {
  delegacion: true,
  jerarquia: true,
  apellidoYNombre: true,
  dni: true,
  antiguedad: false,
  fechaSalida: true,
  tipoLicencia: true,
  dias: true,
  reanudacion: true,
  imputacion: false,
  estado: true,
  disposicion: false,
  observaciones: false,
};

const MINIMAL_COLUMNS: ColumnasReporteLicencia = {
  delegacion: true,
  jerarquia: true,
  apellidoYNombre: true,
  dni: false,
  antiguedad: false,
  fechaSalida: true,
  tipoLicencia: true,
  dias: false,
  reanudacion: true,
  imputacion: false,
  estado: false,
  disposicion: false,
  observaciones: false,
};

const ALL_TRUE_COLUMNS: ColumnasReporteLicencia = {
  delegacion: true,
  jerarquia: true,
  apellidoYNombre: true,
  dni: true,
  antiguedad: true,
  fechaSalida: true,
  tipoLicencia: true,
  dias: true,
  reanudacion: true,
  imputacion: true,
  estado: true,
  disposicion: true,
  observaciones: true,
};

const ALL_FALSE_COLUMNS: ColumnasReporteLicencia = {
  delegacion: false,
  jerarquia: false,
  apellidoYNombre: false,
  dni: false,
  antiguedad: false,
  fechaSalida: false,
  tipoLicencia: false,
  dias: false,
  reanudacion: false,
  imputacion: false,
  estado: false,
  disposicion: false,
  observaciones: false,
};

const MESES_LABEL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

function toYmd(dt: Date): string {
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
    dt.getDate()
  ).padStart(2, '0')}`;
}

function computePeriodBounds(
  periodo: PeriodoReporteLicencia,
  semanaRef: string,
  mesNum: number,
  anioNum: number,
  customDesde: string,
  customHasta: string
): { desde: string; hasta: string; label: string } {
  if (periodo === 'semana') {
    const ref = semanaRef ? new Date(`${semanaRef}T12:00:00`) : new Date();
    const safe = isNaN(ref.getTime()) ? new Date() : ref;
    const day = safe.getDay();
    const diffToMon = safe.getDate() - day + (day === 0 ? -6 : 1);
    const mon = new Date(safe.getFullYear(), safe.getMonth(), diffToMon);
    const sun = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + 6);
    const desde = toYmd(mon);
    const hasta = toYmd(sun);
    return {
      desde,
      hasta,
      label: `Semanal (${formatFechaDisplay(desde)} al ${formatFechaDisplay(hasta)})`,
    };
  }
  if (periodo === 'mes') {
    const mIdx = Math.max(0, Math.min(11, mesNum - 1));
    const mStr = String(mIdx + 1).padStart(2, '0');
    const lastDay = new Date(anioNum, mIdx + 1, 0).getDate();
    const desde = `${anioNum}-${mStr}-01`;
    const hasta = `${anioNum}-${mStr}-${String(lastDay).padStart(2, '0')}`;
    return {
      desde,
      hasta,
      label: `Mensual (${MESES_LABEL[mIdx]} ${anioNum})`,
    };
  }
  if (periodo === 'anio') {
    const desde = `${anioNum}-01-01`;
    const hasta = `${anioNum}-12-31`;
    return {
      desde,
      hasta,
      label: `Anual (${anioNum})`,
    };
  }
  if (periodo === 'personalizado') {
    return {
      desde: customDesde || '',
      hasta: customHasta || '',
      label:
        customDesde || customHasta
          ? `Período (${customDesde ? formatFechaDisplay(customDesde) : 'Inicio'} al ${
              customHasta ? formatFechaDisplay(customHasta) : 'Hoy'
            })`
          : 'Período Personalizado',
    };
  }
  return { desde: '', hasta: '', label: 'Todo el Historial' };
}

interface ResumenSaldoRow {
  personalId?: string;
  delegacionId?: string;
  jerarquia: string;
  apellidoYNombre: string;
  dni: string;
  antiguedadAnios: number;
  escalaArt7: number;
  totalDisponibles: number;
  totalUsados: number;
  aniosVencidos: string;
}

interface ReporteLicenciasModalProps {
  isOpen: boolean;
  onClose: () => void;
  licencias: LicenciaPolicial[];
  personalList: Personal[];
  saldosResumen: ResumenSaldoRow[];
  delegacionesPermitidas: DelegacionPolicial[];
  initialDelegacionFilter: string;
  tiposLicencia: TipoLicenciaConfig[];
  config: ConfiguracionSistema;
  currentUser?: UsuarioSistema;
}

interface ReportRow {
  key: string;
  enLicencia: boolean;
  personalId: string;
  delegacion: string;
  jerarquia: string;
  apellidoYNombre: string;
  dni: string;
  antiguedad: string;
  fechaSalida: string;
  tipoLicencia: string;
  dias: string;
  reanudacion: string;
  imputacion: string;
  estado: string;
  disposicion: string;
  observaciones: string;
  rawLicencia?: LicenciaPolicial;
}

export const ReporteLicenciasModal: React.FC<ReporteLicenciasModalProps> = ({
  isOpen,
  onClose,
  licencias,
  personalList,
  saldosResumen,
  delegacionesPermitidas,
  initialDelegacionFilter,
  tiposLicencia,
  config,
  currentUser,
}) => {
  const now = new Date();
  const todayYmd = toYmd(now);

  const [periodo, setPeriodo] = useState<PeriodoReporteLicencia>('mes');
  const [semanaRef, setSemanaRef] = useState<string>(todayYmd);
  const [mesNum, setMesNum] = useState<number>(now.getMonth() + 1);
  const [anioNum, setAnioNum] = useState<number>(now.getFullYear());
  const [customDesde, setCustomDesde] = useState<string>('');
  const [customHasta, setCustomHasta] = useState<string>('');
  const [incluirSuperposicion, setIncluirSuperposicion] = useState<boolean>(true);

  const puedeVerMultiples = Boolean(
    currentUser?.rol === 'superusuario' || currentUser?.puedeVerOtrasDelegaciones
  );
  const [filtroDelegacion, setFiltroDelegacion] = useState<string>(initialDelegacionFilter || 'todas');
  const [filtroTipo, setFiltroTipo] = useState<string>('todos');
  const [filtroEstado, setFiltroEstado] = useState<string>('todos');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const [columnas, setColumnas] = useState<ColumnasReporteLicencia>(DEFAULT_COLUMNS);
  const [soloEnLicencia, setSoloEnLicencia] = useState<boolean>(true);
  const [incluirResumenCantidades, setIncluirResumenCantidades] = useState<boolean>(true);
  const [incluirGraficos, setIncluirGraficos] = useState<boolean>(true);
  const [incluirSaldos, setIncluirSaldos] = useState<boolean>(false);

  const [orientacion, setOrientacion] = useState<'p' | 'l'>('l');
  const [tamanoPapel, setTamanoPapel] = useState<PdfPaperSize>('a4');

  const delegacionNameMap = useMemo(() => {
    const map = new Map<string, string>();
    delegacionesPermitidas.forEach((d) => {
      map.set(d.id, d.ciudad ? `${d.siglas} (${d.ciudad})` : d.nombre);
    });
    return map;
  }, [delegacionesPermitidas]);

  const personalMap = useMemo(() => {
    const map = new Map<string, Personal>();
    personalList.forEach((p) => map.set(p.id, p));
    return map;
  }, [personalList]);

  const bounds = useMemo(
    () => computePeriodBounds(periodo, semanaRef, mesNum, anioNum, customDesde, customHasta),
    [periodo, semanaRef, mesNum, anioNum, customDesde, customHasta]
  );

  const getEstadoLicencia = (lic: LicenciaPolicial): string => {
    if (lic.fueInterrumpida) return 'Interrumpida (Art. 15)';
    if (todayYmd >= lic.fechaSalida && todayYmd <= lic.fechaFinLicencia) return 'En Curso';
    if (todayYmd < lic.fechaSalida) return 'Programada';
    return 'Finalizada';
  };

  // Personal comprendido en el filtro de delegación y búsqueda
  const scopedPersonal = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return personalList.filter((p) => {
      if (p.estado === 'Pasiva' || p.estado === 'Retirado') return false;
      const delId = p.delegacionId || 'del-laguna-blanca';
      if (puedeVerMultiples && filtroDelegacion !== 'todas' && delId !== filtroDelegacion) {
        return false;
      }
      if (q) {
        const match =
          (p.apellidoYNombre || '').toLowerCase().includes(q) ||
          (p.dni || '').includes(q) ||
          (p.jerarquia || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [personalList, puedeVerMultiples, filtroDelegacion, searchTerm]);

  // Licencias filtradas por período, delegación, tipo, estado y búsqueda
  const filteredLicencias = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return licencias
      .filter((l) => {
        const owner = personalMap.get(l.personalId);
        const delId = l.delegacionId || owner?.delegacionId || 'del-laguna-blanca';
        if (puedeVerMultiples && filtroDelegacion !== 'todas' && delId !== filtroDelegacion) {
          return false;
        }
        if (filtroTipo !== 'todos' && l.tipoLicencia !== filtroTipo) return false;
        const est = getEstadoLicencia(l);
        if (filtroEstado !== 'todos') {
          if (filtroEstado === 'vigente' && est !== 'En Curso') return false;
          if (filtroEstado === 'programada' && est !== 'Programada') return false;
          if (filtroEstado === 'finalizada' && est !== 'Finalizada') return false;
          if (filtroEstado === 'interrumpida' && !l.fueInterrumpida) return false;
        }
        if (q) {
          const match =
            (l.apellidoYNombre || '').toLowerCase().includes(q) ||
            (l.dni || '').includes(q) ||
            (l.jerarquia || '').toLowerCase().includes(q) ||
            (l.subtipoEtiqueta || '').toLowerCase().includes(q) ||
            (l.disposicionNro || '').toLowerCase().includes(q);
          if (!match) return false;
        }
        if (periodo !== 'todo') {
          const salida = (l.fechaSalida || '').slice(0, 10);
          const fin = (l.fechaFinLicencia || l.fechaReanudacion || salida).slice(0, 10);
          if (incluirSuperposicion) {
            if (bounds.desde && fin && fin < bounds.desde) return false;
            if (bounds.hasta && salida && salida > bounds.hasta) return false;
          } else {
            if (bounds.desde && salida && salida < bounds.desde) return false;
            if (bounds.hasta && salida && salida > bounds.hasta) return false;
          }
        }
        return true;
      })
      .sort((a, b) => (a.fechaSalida || '').localeCompare(b.fechaSalida || ''));
  }, [
    licencias,
    personalMap,
    puedeVerMultiples,
    filtroDelegacion,
    filtroTipo,
    filtroEstado,
    searchTerm,
    periodo,
    bounds,
    incluirSuperposicion,
    todayYmd,
  ]);

  // Resumen de cantidades
  const resumen = useMemo(() => {
    const idsEnLicencia = new Set(filteredLicencias.map((l) => l.personalId));
    const totalDotacion = scopedPersonal.length;
    const cantidadPersonalEnLicencia = idsEnLicencia.size;
    const cantidadDisponible = Math.max(0, totalDotacion - cantidadPersonalEnLicencia);
    const interrumpidas = filteredLicencias.filter((l) => l.fueInterrumpida).length;
    const totalDias = filteredLicencias.reduce(
      (acc, l) => acc + (l.diasHabilesSolicitados || 0) + (l.diasViajeArt11 || 0),
      0
    );

    const porTipo = new Map<string, number>();
    const porDelegacion = new Map<string, number>();
    filteredLicencias.forEach((l) => {
      const t = l.tipoLicencia || 'Otra';
      porTipo.set(t, (porTipo.get(t) || 0) + 1);
      const owner = personalMap.get(l.personalId);
      const delId = l.delegacionId || owner?.delegacionId || 'del-laguna-blanca';
      const delNom = delegacionNameMap.get(delId) || delId;
      porDelegacion.set(delNom, (porDelegacion.get(delNom) || 0) + 1);
    });

    return {
      totalDotacion,
      cantidadPersonalEnLicencia,
      cantidadDisponible,
      totalLicencias: filteredLicencias.length,
      interrumpidas,
      totalDias,
      porTipo: Array.from(porTipo.entries()).map(([label, value]) => ({ label, value })),
      porDelegacion: Array.from(porDelegacion.entries()).map(([label, value]) => ({ label, value })),
    };
  }, [filteredLicencias, scopedPersonal, personalMap, delegacionNameMap]);

  // Filas del reporte (solo en licencia o toda la dotación)
  const reportRows: ReportRow[] = useMemo(() => {
    const licRows: ReportRow[] = filteredLicencias.map((l) => {
      const owner = personalMap.get(l.personalId);
      const delId = l.delegacionId || owner?.delegacionId || 'del-laguna-blanca';
      const delName = delegacionNameMap.get(delId) || delId;
      return {
        key: l.id,
        enLicencia: true,
        personalId: l.personalId,
        delegacion: delName,
        jerarquia: l.jerarquia || '',
        apellidoYNombre: l.apellidoYNombre || '',
        dni: l.dni || '',
        antiguedad: l.fechaIngreso
          ? `${formatFechaDisplay(l.fechaIngreso)} (${l.antiguedadAnios} a.)`
          : `${l.antiguedadAnios} a.`,
        fechaSalida: formatFechaDisplay(l.fechaSalida),
        tipoLicencia: l.subtipoEtiqueta ? `${l.tipoLicencia} — ${l.subtipoEtiqueta}` : l.tipoLicencia,
        dias: `${l.diasHabilesSolicitados} ${l.modoComputo === 'corridos' ? 'd. corr.' : 'd. háb.'}${
          l.diasViajeArt11 > 0 ? ` (+${l.diasViajeArt11} Art. 11)` : ''
        }`,
        reanudacion: `${formatFechaDisplay(l.fechaReanudacion)} ${l.horaReanudacion || '08:00'} hs`,
        imputacion:
          (l.imputacionAnios || []).map((i) => `${i.anio}: ${i.dias}d`).join(', ') ||
          'No descuenta Anual',
        estado: getEstadoLicencia(l),
        disposicion: l.disposicionNro || '—',
        observaciones: l.fueInterrumpida
          ? `${l.motivoInterrupcion ? `Interrup.: ${l.motivoInterrupcion}. ` : ''}${l.observaciones || ''}`.trim() || '—'
          : l.observaciones || '—',
        rawLicencia: l,
      };
    });

    if (soloEnLicencia) return licRows;

    const idsEnLic = new Set(filteredLicencias.map((l) => l.personalId));
    const sinLicRows: ReportRow[] = scopedPersonal
      .filter((p) => !idsEnLic.has(p.id))
      .map((p) => {
        const delId = p.delegacionId || 'del-laguna-blanca';
        return {
          key: `sin-${p.id}`,
          enLicencia: false,
          personalId: p.id,
          delegacion: delegacionNameMap.get(delId) || delId,
          jerarquia: p.jerarquia || '',
          apellidoYNombre: p.apellidoYNombre || '',
          dni: p.dni || '',
          antiguedad: p.fechaIngreso ? formatFechaDisplay(p.fechaIngreso) : '—',
          fechaSalida: '—',
          tipoLicencia: 'Sin licencia en período',
          dias: '—',
          reanudacion: '—',
          imputacion: '—',
          estado: 'Disponible',
          disposicion: '—',
          observaciones: '—',
        };
      });

    return [...licRows, ...sinLicRows];
  }, [filteredLicencias, soloEnLicencia, scopedPersonal, personalMap, delegacionNameMap, todayYmd]);

  const activeColumns = useMemo(
    () => COLUMN_DEFS.filter((c) => columnas[c.key]),
    [columnas]
  );

  const toggleColumn = (key: keyof ColumnasReporteLicencia) => {
    setColumnas((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const delegacionLabelFiltro =
    filtroDelegacion === 'todas'
      ? 'Todas las Delegaciones'
      : delegacionNameMap.get(filtroDelegacion) || filtroDelegacion;

  const handleExportPdf = () => {
    if (activeColumns.length === 0) return;

    const filteredSaldos = saldosResumen.filter((s) => {
      if (puedeVerMultiples && filtroDelegacion !== 'todas' && s.delegacionId && s.delegacionId !== filtroDelegacion) {
        return false;
      }
      return true;
    });

    requestPdfExport({
      title: `Reporte de Licencias Policiales — ${bounds.label}`,
      fileName: `Reporte_Licencias_${periodo}_${todayYmd}.pdf`,
      defaultOrientation: orientacion === 'l' ? 'landscape' : 'portrait',
      defaultPaperSize: tamanoPapel,
      buildDoc: ({ orientation, paperSize }) => {
        const doc = new jsPDF({
          orientation: resolveJsPdfOrientation(orientation),
          unit: 'mm',
          format: resolveJsPdfFormat(paperSize),
        });

        let currentY = drawPoliceHeader(
          doc,
          config,
          `REPORTE DE LICENCIAS POLICIALES — ${bounds.label.toUpperCase()}`,
          10
        );

        currentY = drawReportFilterBanner(
          doc,
          currentY,
          [
            `Período: ${bounds.label}`,
            `Delegación: ${delegacionLabelFiltro}`,
            `Tipo: ${filtroTipo === 'todos' ? 'Todos' : filtroTipo}`,
            `Criterio: ${incluirSuperposicion ? 'Vigentes en el período' : 'Solo salidas del período'}`,
            `Alcance: ${soloEnLicencia ? 'Solo personal en licencia' : 'Toda la dotación'}`,
          ].join('  •  '),
          10
        );

        if (incluirResumenCantidades) {
          currentY = drawExecutiveKpiStrip(
            doc,
            currentY,
            [
              {
                label: 'Personal en Licencia',
                value: resumen.cantidadPersonalEnLicencia,
                subtitle: `de ${resumen.totalDotacion} efectivos activos`,
                accentColor: [29, 78, 216],
              },
              {
                label: 'Personal Disponible',
                value: resumen.cantidadDisponible,
                subtitle: 'Sin licencia en el período',
                accentColor: [15, 118, 110],
              },
              {
                label: 'Total Licencias',
                value: resumen.totalLicencias,
                subtitle: `${resumen.interrumpidas} interrumpidas (Art. 15)`,
                accentColor: [17, 38, 77],
              },
              {
                label: 'Días Otorgados',
                value: resumen.totalDias,
                subtitle: 'Incluye traslado Art. 11',
                accentColor: [180, 83, 9],
              },
            ],
            10
          );
        }

        if (incluirGraficos && resumen.totalLicencias > 0) {
          const chartTipos = renderDonutChartPng(resumen.porTipo, {
            width: 560,
            height: 230,
            centerLabel: 'LICENCIAS',
          });
          const chartDels = renderHorizontalBarChartPng(resumen.porDelegacion, {
            width: 560,
            height: 230,
            barColor: '#1e3a8a',
            emptyMessage: 'Sin datos',
          });
          currentY = drawChartSectionGrid(
            doc,
            currentY,
            [
              {
                title: 'Distribución por Tipo de Licencia',
                subtitle: bounds.label,
                imageDataUrl: chartTipos,
              },
              {
                title: 'Licencias por Delegación',
                subtitle: 'Cantidad de registros en el período',
                imageDataUrl: chartDels,
              },
            ],
            10
          );
        }

        const headRow = ['N°', ...activeColumns.map((c) => c.label)];
        const bodyRows =
          reportRows.length > 0
            ? reportRows.map((row, idx) => [
                String(idx + 1),
                ...activeColumns.map((c) => row[c.key]),
              ])
            : [
                [
                  '—',
                  ...activeColumns.map((_, idx) =>
                    idx === 0 ? 'Sin registros de licencias para el período seleccionado' : ''
                  ),
                ],
              ];

        autoTable(doc, {
          startY: currentY,
          head: [
            [
              {
                content: soloEnLicencia
                  ? `PERSONAL EN LICENCIA (${resumen.cantidadPersonalEnLicencia} efectivos — ${resumen.totalLicencias} licencias)`
                  : `NÓMINA DE DOTACIÓN Y LICENCIAS (${reportRows.length} filas)`,
                colSpan: headRow.length,
                styles: { fillColor: [17, 38, 77], textColor: 255, fontStyle: 'bold' },
              },
            ],
            headRow,
          ],
          body: bodyRows,
          theme: 'grid',
          styles: { fontSize: 7.2, cellPadding: 1.8, overflow: 'linebreak' },
          headStyles: { fillColor: [219, 234, 254], textColor: [17, 38, 77], fontStyle: 'bold' },
          margin: { left: 10, right: 10 },
        });

        currentY = (doc as any).lastAutoTable.finalY + 6;

        if (incluirSaldos && filteredSaldos.length > 0) {
          autoTable(doc, {
            startY: currentY,
            head: [
              [
                {
                  content: `DÍAS DISPONIBLES POR PERSONAL (ESCALA ART. 7 — ${filteredSaldos.length} efectivos)`,
                  colSpan: 6,
                  styles: { fillColor: [15, 118, 110], textColor: 255, fontStyle: 'bold' },
                },
              ],
              ['Jerarquía', 'Apellido y Nombre', 'DNI', 'Antigüedad', 'Escala Art. 7', 'Disponibles / Usados'],
            ],
            body: filteredSaldos.map((s) => [
              s.jerarquia,
              s.apellidoYNombre,
              s.dni,
              `${s.antiguedadAnios} años`,
              `${s.escalaArt7} d.`,
              `Disp: ${s.totalDisponibles} d. | Usados: ${s.totalUsados} d.`,
            ]),
            theme: 'grid',
            styles: { fontSize: 7.2, cellPadding: 1.7 },
            headStyles: { fillColor: [209, 250, 229], textColor: [6, 95, 70], fontStyle: 'bold' },
            margin: { left: 10, right: 10 },
          });
        }

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  const handleExportCsv = () => {
    if (activeColumns.length === 0) return;
    const headers = ['N°', ...activeColumns.map((c) => c.label)];
    const rows = reportRows.map((row, idx) => [
      String(idx + 1),
      ...activeColumns.map((c) => row[c.key]),
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Reporte_Licencias_${periodo}_${todayYmd}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!isOpen) return null;

  const currentYear = now.getFullYear();
  const yearOptions = Array.from({ length: 8 }, (_, i) => currentYear - 4 + i);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden text-xs">
        {/* Header */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-800 rounded-lg text-blue-100">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">
                Generador de Reporte de Licencias Policiales
              </h2>
              <p className="text-[11px] text-slate-300">
                Seleccione período (semanal, mensual, anual), cantidades de personal y elija exactamente qué datos mostrar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 flex-1">
          {/* 1. Período y Filtros */}
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <Calendar className="w-4 h-4 text-blue-900" />
                <span>1. Período del Reporte</span>
              </span>
              <span className="text-[11px] font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full">
                {bounds.label}
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'semana', label: 'Semanal' },
                  { id: 'mes', label: 'Mensual' },
                  { id: 'anio', label: 'Anual' },
                  { id: 'personalizado', label: 'Rango Personalizado' },
                  { id: 'todo', label: 'Todo el Historial' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPeriodo(opt.id)}
                  className={`px-3 py-1.5 rounded-lg font-bold border transition-colors cursor-pointer ${
                    periodo === opt.id
                      ? 'bg-blue-900 text-white border-blue-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              {periodo === 'semana' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Fecha de referencia de la semana
                  </label>
                  <input
                    type="date"
                    value={semanaRef}
                    onChange={(e) => setSemanaRef(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                  />
                </div>
              )}

              {periodo === 'mes' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Mes</label>
                    <select
                      value={mesNum}
                      onChange={(e) => setMesNum(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                    >
                      {MESES_LABEL.map((m, idx) => (
                        <option key={m} value={idx + 1}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Año</label>
                    <select
                      value={anioNum}
                      onChange={(e) => setAnioNum(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                    >
                      {yearOptions.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                  </div>
                </>
              )}

              {periodo === 'anio' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Año</label>
                  <select
                    value={anioNum}
                    onChange={(e) => setAnioNum(Number(e.target.value))}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white font-medium"
                  >
                    {yearOptions.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {periodo === 'personalizado' && (
                <>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Desde</label>
                    <input
                      type="date"
                      value={customDesde}
                      onChange={(e) => setCustomDesde(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Hasta</label>
                    <input
                      type="date"
                      value={customHasta}
                      onChange={(e) => setCustomHasta(e.target.value)}
                      className="w-full px-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </>
              )}

              {puedeVerMultiples && (
                <div>
                  <SearchableSelect
                    label="Delegación"
                    size="sm"
                    allowCustom={false}
                    value={filtroDelegacion}
                    onChange={(val) => setFiltroDelegacion(val || 'todas')}
                    icon={<Building2 className="w-3.5 h-3.5 text-blue-900" />}
                    options={[
                      { value: 'todas', label: 'Todas las Delegaciones' },
                      ...delegacionesPermitidas.map((d) => ({
                        value: d.id,
                        label: d.ciudad ? `${d.siglas} (${d.ciudad})` : d.nombre,
                      })),
                    ]}
                  />
                </div>
              )}

              <div>
                <SearchableSelect
                  label="Tipo de Licencia"
                  size="sm"
                  allowCustom={false}
                  value={filtroTipo}
                  onChange={(val) => setFiltroTipo(val || 'todos')}
                  options={[
                    { value: 'todos', label: 'Todos los tipos' },
                    ...tiposLicencia.map((t) => ({ value: t.nombre, label: t.nombre })),
                  ]}
                />
              </div>

              <div>
                <SearchableSelect
                  label="Estado"
                  size="sm"
                  allowCustom={false}
                  value={filtroEstado}
                  onChange={(val) => setFiltroEstado(val || 'todos')}
                  options={[
                    { value: 'todos', label: 'Todos los estados' },
                    { value: 'vigente', label: 'En Curso' },
                    { value: 'programada', label: 'Programadas' },
                    { value: 'finalizada', label: 'Finalizadas' },
                    { value: 'interrumpida', label: 'Interrumpidas (Art. 15)' },
                  ]}
                />
              </div>

              <div className="relative">
                <label className="block font-semibold text-slate-700 mb-1">Buscar personal / DNI</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
                  <input
                    type="text"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    placeholder="Apellido, jerarquía o DNI..."
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 bg-white"
                  />
                </div>
              </div>
            </div>

            {periodo !== 'todo' && (
              <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={incluirSuperposicion}
                  onChange={(e) => setIncluirSuperposicion(e.target.checked)}
                  className="w-4 h-4 rounded text-blue-900"
                />
                <span>
                  Incluir licencias vigentes durante el período (aunque hayan salido en una fecha anterior)
                </span>
              </label>
            )}
          </div>

          {/* 2. Selector de Datos a Mostrar / Ocultar */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900 uppercase tracking-wide flex items-center gap-1.5">
                <SlidersHorizontal className="w-4 h-4 text-blue-900" />
                <span>2. Elegir Qué Datos Ver y Cuáles NO ({activeColumns.length}/{COLUMN_DEFS.length})</span>
              </span>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setColumnas(MINIMAL_COLUMNS)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-blue-50 text-slate-700 font-semibold cursor-pointer text-[11px]"
                >
                  Esenciales
                </button>
                <button
                  type="button"
                  onClick={() => setColumnas(ALL_TRUE_COLUMNS)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-blue-50 text-slate-700 font-semibold cursor-pointer text-[11px]"
                >
                  Marcar todos
                </button>
                <button
                  type="button"
                  onClick={() => setColumnas(ALL_FALSE_COLUMNS)}
                  className="px-2.5 py-1 rounded-md border border-slate-300 bg-slate-50 hover:bg-red-50 text-slate-700 font-semibold cursor-pointer text-[11px]"
                >
                  Ninguno
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-2">
              {COLUMN_DEFS.map((col) => {
                const checked = columnas[col.key];
                return (
                  <button
                    key={col.key}
                    type="button"
                    onClick={() => toggleColumn(col.key)}
                    className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-left font-semibold transition-colors cursor-pointer ${
                      checked
                        ? 'bg-blue-50 border-blue-300 text-blue-950'
                        : 'bg-white border-slate-200 text-slate-400 hover:bg-slate-50'
                    }`}
                  >
                    {checked ? (
                      <CheckSquare className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                    ) : (
                      <Square className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                    )}
                    <span className="truncate">{col.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-5 gap-y-2 text-[11px] font-semibold text-slate-700">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={soloEnLicencia}
                  onChange={(e) => setSoloEnLicencia(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-900"
                />
                <span>Mostrar solo personal en licencia</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirResumenCantidades}
                  onChange={(e) => setIncluirResumenCantidades(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-900"
                />
                <span>Incluir resumen de cantidades en PDF</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirGraficos}
                  onChange={(e) => setIncluirGraficos(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-900"
                />
                <span>Incluir gráficos en PDF</span>
              </label>
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={incluirSaldos}
                  onChange={(e) => setIncluirSaldos(e.target.checked)}
                  className="w-3.5 h-3.5 rounded text-blue-900"
                />
                <span>Adjuntar tabla de días disponibles (Art. 7)</span>
              </label>
            </div>
          </div>

          {/* 3. Resumen de Cantidades */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-blue-900">Personal en Licencia</div>
                <div className="text-2xl font-extrabold text-blue-950 tabular-nums">
                  {resumen.cantidadPersonalEnLicencia}
                </div>
                <div className="text-[10px] text-blue-800">
                  de {resumen.totalDotacion} efectivos activos
                </div>
              </div>
              <Users className="w-6 h-6 text-blue-700" />
            </div>

            <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-emerald-900">Personal Disponible</div>
                <div className="text-2xl font-extrabold text-emerald-950 tabular-nums">
                  {resumen.cantidadDisponible}
                </div>
                <div className="text-[10px] text-emerald-800">Sin licencia en período</div>
              </div>
              <UserCheck className="w-6 h-6 text-emerald-700" />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-slate-600">Licencias en Período</div>
                <div className="text-2xl font-extrabold text-slate-900 tabular-nums">
                  {resumen.totalLicencias}
                </div>
                <div className="text-[10px] text-slate-500">{resumen.totalDias} días totales</div>
              </div>
              <Calendar className="w-6 h-6 text-slate-500" />
            </div>

            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-3 flex items-center justify-between">
              <div>
                <div className="text-[11px] font-semibold text-rose-800">Interrumpidas (Art. 15)</div>
                <div className="text-2xl font-extrabold text-rose-900 tabular-nums">
                  {resumen.interrumpidas}
                </div>
                <div className="text-[10px] text-rose-700">En el período filtrado</div>
              </div>
              <ShieldAlert className="w-6 h-6 text-rose-600" />
            </div>
          </div>

          {/* 4. Vista Previa en Tabla */}
          <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
            <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-xs">
                Vista Previa del Reporte ({reportRows.length} filas)
              </span>
              {activeColumns.length === 0 && (
                <span className="text-[11px] text-amber-300 font-semibold">
                  Seleccione al menos un dato para visualizar o exportar.
                </span>
              )}
            </div>
            {activeColumns.length > 0 && (
              <div className="overflow-x-auto max-h-64">
                <table className="w-full text-left text-[11px]">
                  <thead className="bg-slate-100 text-slate-800 font-bold sticky top-0 border-b border-slate-200">
                    <tr>
                      <th className="py-2 px-2.5">#</th>
                      {activeColumns.map((col) => (
                        <th key={col.key} className="py-2 px-2.5 whitespace-nowrap">
                          {col.label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportRows.length === 0 ? (
                      <tr>
                        <td colSpan={activeColumns.length + 1} className="py-6 text-center text-slate-500">
                          No hay personal en licencia para el período y filtros seleccionados.
                        </td>
                      </tr>
                    ) : (
                      reportRows.map((row, idx) => (
                        <tr
                          key={row.key}
                          className={row.enLicencia ? 'hover:bg-blue-50/40' : 'bg-slate-50/50 text-slate-500'}
                        >
                          <td className="py-2 px-2.5 font-mono">{idx + 1}</td>
                          {activeColumns.map((col) => (
                            <td key={col.key} className="py-2 px-2.5 whitespace-nowrap">
                              {col.key === 'estado' ? (
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                    row.enLicencia
                                      ? row.estado.includes('Interrumpida')
                                        ? 'bg-red-100 text-red-800'
                                        : row.estado === 'En Curso'
                                        ? 'bg-blue-100 text-blue-900'
                                        : 'bg-amber-100 text-amber-800'
                                      : 'bg-emerald-100 text-emerald-800'
                                  }`}
                                >
                                  {row[col.key]}
                                </span>
                              ) : (
                                row[col.key]
                              )}
                            </td>
                          ))}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-[11px]">
            <span className="font-semibold text-slate-600">Orientación PDF:</span>
            <button
              type="button"
              onClick={() => setOrientacion('l')}
              className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                orientacion === 'l'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Horizontal
            </button>
            <button
              type="button"
              onClick={() => setOrientacion('p')}
              className={`px-2.5 py-1 rounded border font-bold cursor-pointer ${
                orientacion === 'p'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-300'
              }`}
            >
              Vertical
            </button>
            <select
              value={tamanoPapel}
              onChange={(e) => setTamanoPapel(e.target.value as PdfPaperSize)}
              className="px-2 py-1 rounded border border-slate-300 bg-white font-semibold"
            >
              <option value="a4">A4 (210 × 297 mm)</option>
              <option value="oficio">Oficio (216 × 330 mm)</option>
              <option value="legal">Legal (216 × 356 mm)</option>
              <option value="letter">Carta (216 × 279 mm)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={activeColumns.length === 0}
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-40 text-slate-800 font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              disabled={activeColumns.length === 0}
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 disabled:opacity-40 text-white font-bold shadow-xs cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generar Reporte PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
