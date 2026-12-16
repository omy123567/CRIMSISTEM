import React, { useState, useMemo } from 'react';
import {
  RecargoOperativo,
  Personal,
  ConfiguracionSistema,
  UsuarioSistema,
  DelegacionPolicial,
  LicenciaPolicial,
} from '../../types/police';
import { getLicenciaActivaPersonal, formatFechaDisplay } from '../../services/licenciaService';
import {
  Clock,
  Plus,
  Download,
  Calendar,
  Search,
  Filter,
  Trash2,
  Edit2,
  FileText,
  UserCheck,
  ShieldAlert,
  Building2,
  Briefcase,
  BarChart3,
} from 'lucide-react';
import { RecargoModal } from './RecargoModal';
import { ConfirmModal } from '../common/ConfirmModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { ModalOpcionesImpresion, OpcionesImpresion } from '../common/ModalOpcionesImpresion';
import { ReporteRecargosModal } from './ReporteRecargosModal';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderDonutChartPng,
  renderHorizontalBarChartPng,
} from '../../utils/pdfChartUtils';
import { getCrudPermissions } from '../../utils/permisosUtils';

interface RecargosViewProps {
  recargosList: RecargoOperativo[];
  personalList: Personal[];
  licenciasPoliciales?: LicenciaPolicial[];
  config: ConfiguracionSistema;
  currentUser?: UsuarioSistema;
  delegacionesList?: DelegacionPolicial[];
  activeDelegacionId?: string;
  onSaveRecargo: (r: RecargoOperativo) => void;
  onDeleteRecargo: (id: string) => void;
}

export const RecargosView: React.FC<RecargosViewProps> = ({
  recargosList,
  personalList,
  licenciasPoliciales = [],
  config,
  currentUser,
  delegacionesList = [],
  activeDelegacionId,
  onSaveRecargo,
  onDeleteRecargo,
}) => {
  const { canCreate, canEdit, canDelete } = getCrudPermissions(currentUser);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroGuardia, setFiltroGuardia] = useState('todos');
  const [filtroDelegacion, setFiltroDelegacion] = useState('todas');
  const [filtroOficina, setFiltroOficina] = useState('todas');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);
  const [isReportModalOpen, setIsReportModalOpen] = useState(false);
  const [mostrarStats, setMostrarStats] = useState(false);
  const [selectedRecargo, setSelectedRecargo] = useState<RecargoOperativo | null>(null);
  const [deleteRecargoConfirm, setDeleteRecargoConfirm] = useState<{
    isOpen: boolean;
    recargo: RecargoOperativo | null;
  }>({ isOpen: false, recargo: null });

  // Map rápido de personal
  const personalMap = useMemo(() => {
    const map = new Map<string, Personal>();
    personalList.forEach((p) => map.set(p.id, p));
    return map;
  }, [personalList]);

  // Map de delegaciones
  const delegacionesMap = useMemo(() => {
    const map = new Map<string, string>();
    delegacionesList.forEach((d) => map.set(d.id, d.nombre));
    return map;
  }, [delegacionesList]);

  const oficinasUnicas = useMemo(() => {
    const set = new Set<string>();
    recargosList.forEach((r) => {
      const ofi = (r.oficina || r.grupoUOficina || '').trim();
      if (ofi) set.add(ofi);
    });
    return Array.from(set).sort();
  }, [recargosList]);

  // Filtrado reactivo de recargos
  const filteredRecargos = useMemo(() => {
    return recargosList.filter((r) => {
      const term = searchTerm.toLowerCase();
      const personalTexto = (
        r.personalDesignado ||
        (r.personalIds
          ? r.personalIds
              .map((id) => {
                const p = personalMap.get(id);
                return p ? `${p.jerarquia} ${p.apellidoYNombre}` : '';
              })
              .join(' ')
          : '')
      ).toLowerCase();

      const delNombre = (delegacionesMap.get(r.delegacionId || '') || '').toLowerCase();
      const oficinaVal = (r.oficina || r.grupoUOficina || '').trim();
      const oficinaTexto = oficinaVal.toLowerCase();

      const matchSearch =
        !term ||
        (r.fecha || '').toLowerCase().includes(term) ||
        (r.hora && r.hora.toLowerCase().includes(term)) ||
        (r.horaPresentacion && r.horaPresentacion.toLowerCase().includes(term)) ||
        (r.tipoRecargo || '').toLowerCase().includes(term) ||
        (r.estado && r.estado.toLowerCase().includes(term)) ||
        (r.observaciones && r.observaciones.toLowerCase().includes(term)) ||
        delNombre.includes(term) ||
        oficinaTexto.includes(term) ||
        personalTexto.includes(term);

      const matchTipo = filtroTipo === 'todos' || r.tipoRecargo === filtroTipo;
      const matchEstado = filtroEstado === 'todos' || r.estado === filtroEstado;
      const matchGuardia =
        filtroGuardia === 'todos'
          ? true
          : filtroGuardia === 'si'
          ? r.seEncuentraDeGuardia === true
          : r.seEncuentraDeGuardia === false;

      const matchDel =
        filtroDelegacion === 'todas' || r.delegacionId === filtroDelegacion;

      const matchOficina = filtroOficina === 'todas' || oficinaVal === filtroOficina;
      const matchDesde = !fechaDesde || (r.fecha && r.fecha >= fechaDesde);
      const matchHasta = !fechaHasta || (r.fecha && r.fecha <= fechaHasta);

      return matchSearch && matchTipo && matchEstado && matchGuardia && matchDel && matchOficina && matchDesde && matchHasta;
    });
  }, [
    recargosList,
    searchTerm,
    filtroTipo,
    filtroEstado,
    filtroGuardia,
    filtroDelegacion,
    filtroOficina,
    fechaDesde,
    fechaHasta,
    personalMap,
    delegacionesMap,
  ]);

  const pagination = usePagination(filteredRecargos, 20);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroTipo !== 'todos') count++;
    if (filtroEstado !== 'todos') count++;
    if (filtroGuardia !== 'todos') count++;
    if (filtroDelegacion !== 'todas') count++;
    if (filtroOficina !== 'todas') count++;
    if (fechaDesde) count++;
    if (fechaHasta) count++;
    return count;
  }, [searchTerm, filtroTipo, filtroEstado, filtroGuardia, filtroDelegacion, filtroOficina, fechaDesde, fechaHasta]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroTipo('todos');
    setFiltroEstado('todos');
    setFiltroGuardia('todos');
    setFiltroDelegacion('todas');
    setFiltroOficina('todas');
    setFechaDesde('');
    setFechaHasta('');
  };

  const recargosStats = useMemo(() => {
    const total = recargosList.length;
    const vigentes = recargosList.filter((r) => r.estado === 'Vigente').length;
    const deGuardia = recargosList.filter((r) => r.seEncuentraDeGuardia === true).length;
    const totalAsignaciones = recargosList.reduce((acc, r) => {
      if (Array.isArray(r.personalIds) && r.personalIds.length > 0) return acc + r.personalIds.length;
      const splitCount = (r.personalDesignado || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean).length;
      return acc + splitCount;
    }, 0);

    const kpis: StatKpiItem[] = [
      {
        label: 'Total Recargos',
        value: total,
        detail: `${filteredRecargos.length} en vista actual`,
        tone: 'navy',
      },
      {
        label: 'Vigentes',
        value: vigentes,
        detail: 'Servicios activos / programados',
        tone: 'emerald',
      },
      {
        label: 'Efectivos De Guardia',
        value: deGuardia,
        detail: `${total - deGuardia} en condición Franco`,
        tone: 'blue',
      },
      {
        label: 'Designaciones Totales',
        value: totalAsignaciones,
        detail: 'Participaciones acumuladas',
        tone: 'amber',
      },
    ];

    const byTipo = new Map<string, number>();
    const byEstado = new Map<string, number>();
    recargosList.forEach((r) => {
      const t = r.tipoRecargo || 'Sin Tipo';
      byTipo.set(t, (byTipo.get(t) || 0) + 1);
      const e = r.estado || 'Sin Estado';
      byEstado.set(e, (byEstado.get(e) || 0) + 1);
    });

    const charts: StatChartConfig[] = [
      {
        id: 'recargos-tipo',
        title: 'Recargos por Tipo de Servicio',
        subtitle: 'Servicios extraordinarios registrados',
        type: 'horizontal-bar',
        data: Array.from(byTipo.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
        valueLabel: 'Servicios',
        primaryColor: '#11264d',
      },
      {
        id: 'recargos-estado',
        title: 'Estado de los Recargos',
        subtitle: 'Vigentes, finalizados y suspendidos',
        type: 'donut',
        data: Array.from(byEstado.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
      },
    ];

    return { kpis, charts };
  }, [recargosList, filteredRecargos.length]);

  // Generar PDF oficial con orientación, tamaño de papel y desglose de servicios por delegación y personal
  const handleGenerarPdfConOpciones = (opciones: OpcionesImpresion) => {
    const fileName = `Recargos_Operativos_${new Date().toISOString().slice(0, 10)}.pdf`;
    requestPdfExport({
      title: 'Planilla Oficial de Recargos Operativos',
      fileName,
      defaultOrientation: opciones.orientacion,
      defaultPaperSize: opciones.tamano,
      buildDoc: (pdfOpts) => {
        const doc = new jsPDF(resolveJsPdfOrientation(pdfOpts.orientation), 'mm', resolveJsPdfFormat(pdfOpts.paperSize));
        const delegacionActiva =
          delegacionesList.find((d) => d.id === activeDelegacionId) || delegacionesList[0];
        const delNombreOficial = delegacionActiva?.nombre || config.dependencia;
        const oficinaHeader = 'OFICINA DE SERVICIOS Y OPERACIONES POLICIALES';

        let currentY = drawPoliceHeader(
          doc,
          config,
          `PLANILLA OFICIAL DE RECARGOS OPERATIVOS Y SERVICIOS EXTRAORDINARIOS\nDELEGACIÓN: ${delNombreOficial} - ${oficinaHeader}`,
          10
        );

        const totalFilt = filteredRecargos.length;
        const vigentesFilt = filteredRecargos.filter((r) => r.estado === 'Vigente').length;
        const guardiaFilt = filteredRecargos.filter((r) => r.seEncuentraDeGuardia).length;
        currentY = drawExecutiveKpiStrip(
          doc,
          currentY + 1,
          [
            { label: 'Servicios Listados', value: totalFilt, subtitle: 'Planilla actual', accentColor: [17, 38, 77] },
            { label: 'Vigentes', value: vigentesFilt, subtitle: 'En curso / activos', accentColor: [15, 118, 110] },
            { label: 'De Guardia', value: guardiaFilt, subtitle: `${totalFilt - guardiaFilt} en franco`, accentColor: [29, 78, 216] },
            { label: 'Delegaciones', value: new Set(filteredRecargos.map((r) => r.delegacionId || 'central')).size, subtitle: 'Unidades involucradas', accentColor: [217, 119, 6] },
          ],
          10
        );

        const mapTipo = new Map<string, number>();
        const mapEstado = new Map<string, number>();
        filteredRecargos.forEach((r) => {
          const t = r.tipoRecargo || 'Otro';
          mapTipo.set(t, (mapTipo.get(t) || 0) + 1);
          const e = r.estado || 'Sin Estado';
          mapEstado.set(e, (mapEstado.get(e) || 0) + 1);
        });
        const imgTipo = renderHorizontalBarChartPng(
          Array.from(mapTipo.entries()).map(([label, value]) => ({ label, value })),
          { barColor: '#11264d' }
        );
        const imgEstado = renderDonutChartPng(
          Array.from(mapEstado.entries()).map(([label, value]) => ({ label, value })),
          { centerLabel: 'RECARGOS' }
        );
        currentY = drawChartSectionGrid(
          doc,
          currentY,
          [
            { title: 'Servicios por Tipo de Recargo', subtitle: 'Distribución operativa', imageDataUrl: imgTipo },
            { title: 'Estado de los Recargos', subtitle: 'Vigentes / Finalizados / Suspendidos', imageDataUrl: imgEstado },
          ],
          10
        );

    const rows = filteredRecargos.map((r, i) => {
      const nombresList = (
        r.personalDesignado ||
        (r.personalIds
          ? r.personalIds
              .map((id) => {
                const p = personalMap.get(id);
                return p ? `${p.jerarquia} ${p.apellidoYNombre}` : '';
              })
              .filter(Boolean)
              .join(', ')
          : '')
      )
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const personal =
        nombresList.length > 0
          ? nombresList
              .map((nom) => {
                const cond = getLicenciaActivaPersonal(nom, r.fecha, licenciasPoliciales, personalList);
                return cond ? `${nom} [DE LICENCIA: ${cond.tipoLicencia}]` : nom;
              })
              .join(', ')
          : '---';

      const horaPres =
        r.horaPresentacion ||
        (r.hora ? r.hora.split('a')[0]?.trim() : '---');

      const delNombre = delegacionesMap.get(r.delegacionId || '') || 'Delegación Asignada';
      const ofi = r.oficina || r.grupoUOficina || 'Oficina Operativa';

      return [
        i + 1,
        r.fecha,
        `${horaPres} hs`,
        delNombre,
        ofi,
        r.tipoRecargo,
        r.seEncuentraDeGuardia ? 'SÍ' : 'NO',
        r.estado,
        personal,
        r.observaciones || '---',
      ];
    });

    autoTable(doc, {
      startY: currentY + 1,
      head: [
        [
          'N°',
          'Fecha',
          'Hora Pres.',
          'Delegación',
          'Oficina/Grupo',
          'Tipo de Recargo',
          '¿De Guardia?',
          'Estado',
          'Personal Designado',
          'Observaciones',
        ],
      ],
      body: rows,
      theme: 'grid',
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 7.5,
        fontStyle: 'bold',
        halign: 'center',
      },
      styles: {
        fontSize: 7,
        cellPadding: 2,
        textColor: [30, 41, 59],
        overflow: 'linebreak',
      },
      columnStyles: {
        0: { cellWidth: 8, halign: 'center' },
        1: { cellWidth: 18, halign: 'center' },
        2: { cellWidth: 18, halign: 'center' },
        3: { cellWidth: 32 },
        4: { cellWidth: 28 },
        5: { cellWidth: 38 },
        6: { cellWidth: 16, halign: 'center' },
        7: { cellWidth: 18, halign: 'center' },
        8: { cellWidth: 50 },
        9: { cellWidth: 'auto' },
      },
      didDrawPage: () => {
        drawPoliceFooter(doc, config);
      },
    });

    // Desglose de servicios realizados por delegación y personal de esa delegación
    const agrupadoPorDelegacion = new Map<string, Map<string, { total: number; fechas: string[] }>>();

    filteredRecargos.forEach((rec) => {
      const delNom = delegacionesMap.get(rec.delegacionId || '') || 'Delegación Central';
      if (!agrupadoPorDelegacion.has(delNom)) {
        agrupadoPorDelegacion.set(delNom, new Map());
      }
      const persMap = agrupadoPorDelegacion.get(delNom)!;

      const listaEfectivos = (rec.personalDesignado || '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      listaEfectivos.forEach((efectivo) => {
        const item = persMap.get(efectivo) || { total: 0, fechas: [] };
        item.total += 1;
        item.fechas.push(`${rec.fecha} (${rec.horaPresentacion || rec.hora || '18:00'})`);
        persMap.set(efectivo, item);
      });
    });

    const rowsResumen: string[][] = [];
    agrupadoPorDelegacion.forEach((persMap, delNom) => {
      persMap.forEach((datos, efectivo) => {
        rowsResumen.push([
          delNom,
          efectivo,
          String(datos.total),
          datos.fechas.slice(0, 3).join(', ') + (datos.fechas.length > 3 ? ` (+${datos.fechas.length - 3} más)` : ''),
        ]);
      });
    });

    if (rowsResumen.length > 0) {
      const startResumenY = (doc as any).lastAutoTable.finalY + 8;
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(
        'RESUMEN CONSOLIDADO: SERVICIOS REALIZADOS POR DELEGACIÓN Y PERSONAL POLICIAL',
        14,
        startResumenY
      );

      autoTable(doc, {
        startY: startResumenY + 3,
        head: [['Delegación Asignada', 'Personal Policial de la Delegación', 'Total Servicios', 'Detalle de Fechas']],
        body: rowsResumen,
        theme: 'striped',
        headStyles: {
          fillColor: [30, 41, 59],
          textColor: [255, 255, 255],
          fontSize: 7.5,
          fontStyle: 'bold',
        },
        styles: {
          fontSize: 7,
          cellPadding: 1.8,
        },
        columnStyles: {
          0: { cellWidth: 50 },
          1: { cellWidth: 70 },
          2: { cellWidth: 25, halign: 'center' },
          3: { cellWidth: 'auto' },
        },
        didDrawPage: () => {
          drawPoliceFooter(doc, config);
        },
      });
    }

    // Firma oficial exclusiva del Jefe (A la derecha)
    const finalY = (doc as any).lastAutoTable.finalY + 14;
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const firmaX = pageWidth - 65;

    if (finalY < pageHeight - 30) {
      doc.setDrawColor(50, 60, 75);
      doc.setLineWidth(0.4);
      doc.line(firmaX - 25, finalY + 10, firmaX + 25, finalY + 10);
      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('JEFE DE DIVISIÓN / UNIDAD', firmaX, finalY + 15, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Firma, Aclaración y Sello Oficial', firmaX, finalY + 19, { align: 'center' });
    }

        return doc;
      },
    });
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight">
              Módulo de Recargos de Servicios
            </h1>
            <span className="bg-blue-100 text-blue-900 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {filteredRecargos.length} servicios registrados
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Gestión de servicios extraordinarios con especificación de hora de presentación, delegación, oficina y designación de efectivos.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMostrarStats((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mostrarStats
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Estadísticas</span>
          </button>

          <button
            onClick={() => setIsReportModalOpen(true)}
            className="flex items-center gap-1.5 bg-blue-800 hover:bg-blue-900 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer shadow-xs whitespace-nowrap shrink-0"
            title="Generar reportes oficiales de recargos filtrados por tipo, estado, personal, sección, delegación y fechas"
          >
            <Download className="w-3.5 h-3.5 text-blue-200" />
            <span>Generar Reporte</span>
          </button>

          <button
            onClick={() => setIsPrintModalOpen(true)}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Planilla PDF Oficial</span>
          </button>

          {canCreate && (
            <button
              onClick={() => {
                setSelectedRecargo(null);
                setIsModalOpen(true);
              }}
              className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Recargo</span>
            </button>
          )}
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Recargos de Servicios"
          subtitle="Distribución operativa por modalidad, estado y asignaciones"
          kpis={recargosStats.kpis}
          charts={recargosStats.charts}
          onExportPdf={() => setIsReportModalOpen(true)}
          exportPdfLabel="Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Barra de Filtros Plegable */}
      <CollapsibleFilterBar
        title="Filtros de Búsqueda de Recargos"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span>
            Mostrando <strong>{filteredRecargos.length}</strong> de {recargosList.length} recargos
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por fecha, personal, oficina..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-600 bg-white"
            />
          </div>

          <div>
            <SearchableSelect
              size="sm"
              allowCustom={false}
              value={filtroTipo}
              onChange={(val) => setFiltroTipo(val || 'todos')}
              options={[
                { value: 'todos', label: 'Todos los Tipos de Recargo' },
                ...config.tiposRecargo.map((t) => ({ value: t, label: t })),
              ]}
              placeholder="Tipo de Recargo..."
            />
          </div>

          <div>
            <SearchableSelect
              size="sm"
              allowCustom={false}
              value={filtroGuardia}
              onChange={(val) => setFiltroGuardia(val || 'todos')}
              options={[
                { value: 'todos', label: '¿Se encuentra de guardia? (Todos)' },
                { value: 'si', label: 'Sí (De guardia)' },
                { value: 'no', label: 'No (Franco)' },
              ]}
              placeholder="¿De guardia?..."
            />
          </div>

          <div>
            <SearchableSelect
              size="sm"
              allowCustom={false}
              value={filtroEstado}
              onChange={(val) => setFiltroEstado(val || 'todos')}
              options={[
                { value: 'todos', label: 'Todos los Estados' },
                { value: 'Vigente', label: 'Vigente' },
                { value: 'Finalizado', label: 'Finalizado' },
                { value: 'Suspendido', label: 'Suspendido' },
              ]}
              placeholder="Estado..."
            />
          </div>

          <div>
            <SearchableSelect
              size="sm"
              allowCustom={false}
              value={filtroDelegacion}
              onChange={(val) => setFiltroDelegacion(val || 'todas')}
              options={[
                { value: 'todas', label: 'Todas las Delegaciones' },
                ...delegacionesList.map((d) => ({
                  value: d.id,
                  label: d.siglas || d.ciudad || d.nombre,
                })),
              ]}
              placeholder="Delegación..."
            />
          </div>

          <div>
            <SearchableSelect
              size="sm"
              allowCustom={false}
              value={filtroOficina}
              onChange={(val) => setFiltroOficina(val || 'todas')}
              options={[
                { value: 'todas', label: 'Todas las Oficinas / Grupos' },
                ...oficinasUnicas.map((ofi) => ({ value: ofi, label: ofi })),
              ]}
              placeholder="Oficina / Grupo..."
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Desde:</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Hasta:</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white"
            />
          </div>
        </div>
      </CollapsibleFilterBar>

      {/* Tabla Oficial de Recargos */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold tracking-wider uppercase text-[11px] border-b border-slate-800">
                <th className="px-3 py-3 text-center w-10">N°</th>
                <th className="px-3 py-3 w-24">Fecha</th>
                <th className="px-3 py-3 w-28">Hora Presentación</th>
                <th className="px-3 py-3 w-36">Delegación</th>
                <th className="px-3 py-3 w-32">Oficina</th>
                <th className="px-3 py-3">Tipo de Recargo</th>
                <th className="px-3 py-3 text-center w-24">¿De Guardia?</th>
                <th className="px-3 py-3 text-center w-24">Estado</th>
                <th className="px-3 py-3">Personal Designado</th>
                <th className="px-3 py-3">Observaciones</th>
                <th className="px-3 py-3 text-center w-20">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredRecargos.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-slate-500">
                    <Clock className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="font-semibold">No se encontraron recargos registrados</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Utilice el botón "Nuevo Recargo" para programar un servicio extraordinario.
                    </p>
                  </td>
                </tr>
              ) : (
                pagination.paginatedItems.map((rec, index) => {
                  const personalStr =
                    rec.personalDesignado ||
                    (rec.personalIds && rec.personalIds.length > 0
                      ? rec.personalIds
                          .map((id) => {
                            const p = personalMap.get(id);
                            return p ? `${p.jerarquia} ${p.apellidoYNombre}` : '';
                          })
                          .filter(Boolean)
                          .join(', ')
                      : '---');

                  const horaPres =
                    rec.horaPresentacion ||
                    (rec.hora ? rec.hora.split('a')[0]?.trim() : '---');

                  const delNombre =
                    delegacionesMap.get(rec.delegacionId || '') ||
                    rec.delegacionId ||
                    'Delegación Principal';

                  return (
                    <tr key={rec.id} className="hover:bg-blue-50/40 transition-colors">
                      <td className="px-3 py-2.5 text-center font-mono font-bold text-slate-400">
                        {pagination.startIndex + index}
                      </td>
                      <td className="px-3 py-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {rec.fecha}
                      </td>
                      <td className="px-3 py-2.5 font-mono font-bold text-blue-900 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3 text-blue-700" />
                          <span>{horaPres} hs</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800">
                          <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[130px]">{delNombre}</span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-700 font-medium">
                          <Briefcase className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate max-w-[120px]">
                            {rec.oficina || rec.grupoUOficina || 'Oficina Operativa'}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 py-2.5 font-bold text-blue-950">
                        {rec.tipoRecargo}
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${
                            rec.seEncuentraDeGuardia
                              ? 'bg-purple-100 text-purple-900 border-purple-300'
                              : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {rec.seEncuentraDeGuardia ? 'SÍ' : 'NO'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <span
                          className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                            rec.estado === 'Vigente'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : rec.estado === 'Finalizado'
                              ? 'bg-blue-100 text-blue-900 border-blue-300'
                              : 'bg-amber-100 text-amber-900 border-amber-300'
                          }`}
                        >
                          {rec.estado}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-800 font-medium max-w-xs">
                        <div className="line-clamp-2" title={personalStr}>
                          {personalStr}
                        </div>
                        {(() => {
                          const nombres = personalStr
                            .split(',')
                            .map((s) => s.trim())
                            .filter((s) => s && s !== '---');
                          const enLic = nombres
                            .map((nom) => {
                              const cond = getLicenciaActivaPersonal(
                                nom,
                                rec.fecha,
                                licenciasPoliciales,
                                personalList
                              );
                              return cond ? { nom, cond } : null;
                            })
                            .filter((x): x is NonNullable<typeof x> => x !== null);
                          if (enLic.length === 0) return null;
                          return (
                            <div className="mt-1 flex flex-wrap gap-1">
                              {enLic.map((item) => (
                                <span
                                  key={item.nom}
                                  className="inline-block text-[10px] font-bold bg-amber-100 text-amber-950 border border-amber-300 px-1.5 py-0.5 rounded"
                                  title={`${item.nom} se encuentra en ${item.cond.tipoLicencia}${
                                    item.cond.fechaReanudacion
                                      ? ` (Reanuda ${formatFechaDisplay(item.cond.fechaReanudacion)} 08:00 hs)`
                                      : ''
                                  }`}
                                >
                                  Licencia: {item.nom} ({item.cond.tipoLicencia})
                                </span>
                              ))}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="px-3 py-2.5 text-slate-600 max-w-xs">
                        <div className="line-clamp-2" title={rec.observaciones || '---'}>
                          {rec.observaciones || '---'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-center whitespace-nowrap">
                        <div className="flex items-center justify-center gap-1.5">
                          {canEdit && (
                            <button
                              onClick={() => {
                                setSelectedRecargo(rec);
                                setIsModalOpen(true);
                              }}
                              className="p-1.5 text-slate-500 hover:text-blue-900 hover:bg-blue-100 rounded cursor-pointer"
                              title="Editar Recargo"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              onClick={() =>
                                setDeleteRecargoConfirm({ isOpen: true, recargo: rec })
                              }
                              className="p-1.5 text-slate-500 hover:text-red-700 hover:bg-red-100 rounded cursor-pointer"
                              title="Eliminar Recargo"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {!canEdit && !canDelete && (
                            <span className="text-[11px] text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {filteredRecargos.length > 0 && (
        <PaginationBar
          currentPage={pagination.currentPage}
          totalPages={pagination.totalPages}
          pageSize={pagination.pageSize}
          totalItems={pagination.totalItems}
          startIndex={pagination.startIndex}
          endIndex={pagination.endIndex}
          onPageChange={pagination.setCurrentPage}
          onPageSizeChange={pagination.setPageSize}
          itemLabel="recargos"
        />
      )}

      {/* Modal Recargo */}
      {isModalOpen && (
        <RecargoModal
          recargo={selectedRecargo}
          personalList={personalList}
          licenciasPoliciales={licenciasPoliciales}
          config={config}
          currentUser={currentUser}
          delegacionesList={delegacionesList}
          activeDelegacionId={activeDelegacionId}
          onSave={(saved) => {
            onSaveRecargo(saved);
            setIsModalOpen(false);
          }}
          onClose={() => setIsModalOpen(false)}
        />
      )}

      {/* Modal Confirmación de Eliminación */}
      <ConfirmModal
        isOpen={deleteRecargoConfirm.isOpen}
        title="Eliminar Recargo de Servicio"
        message={`¿Confirma eliminar el recargo del ${deleteRecargoConfirm.recargo?.fecha || ''} (${deleteRecargoConfirm.recargo?.tipoRecargo || ''})?`}
        confirmLabel="Eliminar Recargo"
        isDestructive={true}
        onConfirm={() => {
          if (deleteRecargoConfirm.recargo) {
            onDeleteRecargo(deleteRecargoConfirm.recargo.id);
          }
        }}
        onClose={() => setDeleteRecargoConfirm({ isOpen: false, recargo: null })}
      />

      {/* Modal Opciones de Impresión */}
      <ModalOpcionesImpresion
        isOpen={isPrintModalOpen}
        titulo="Opciones de Impresión - Planilla de Recargos"
        orientacionDefault="landscape"
        tamanoDefault="a4"
        onGenerar={handleGenerarPdfConOpciones}
        onClose={() => setIsPrintModalOpen(false)}
      />

      {/* Modal Generador de Reportes de Recargos */}
      <ReporteRecargosModal
        isOpen={isReportModalOpen}
        onClose={() => setIsReportModalOpen(false)}
        recargosList={recargosList}
        personalList={personalList}
        licenciasPoliciales={licenciasPoliciales}
        config={config}
        delegacionesList={delegacionesList}
        currentUser={currentUser}
      />
    </div>
  );
};
