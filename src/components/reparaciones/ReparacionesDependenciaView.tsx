import React, { useState, useMemo } from 'react';
import {
  ReparacionDependencia,
  Personal,
  DelegacionPolicial,
  ConfiguracionSistema,
  UsuarioSistema,
} from '../../types/police';
import {
  Wrench,
  Plus,
  Search,
  Calendar,
  MapPin,
  Download,
  Edit2,
  Trash2,
  Eye,
  Image as ImageIcon,
  BarChart3,
  Printer,
  X,
  Package,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import {
  requestPdfExport,
  resolveJsPdfFormat,
  resolveJsPdfOrientation,
} from '../../services/pdfExportBus';
import { formatFechaDDMMAAAA } from '../charlas/CharlaModal';
import { ReparacionDependenciaModal } from './ReparacionDependenciaModal';
import { ConfirmModal } from '../common/ConfirmModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { FilePreviewModal, PreviewAttachmentItem } from '../common/FilePreviewModal';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderBarChartPng,
  renderDonutChartPng,
} from '../../utils/pdfChartUtils';

interface ReparacionesDependenciaViewProps {
  reparacionesList: ReparacionDependencia[];
  personalList?: Personal[];
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  config: ConfiguracionSistema;
  onSaveConfig?: (cfg: ConfiguracionSistema) => Promise<void> | void;
  onSaveReparacion: (item: ReparacionDependencia) => Promise<void> | void;
  onDeleteReparacion: (id: string) => Promise<void> | void;
}

function formatMoneyAr(val?: number): string {
  if (val === undefined || val === null || !Number.isFinite(val)) return '-';
  return `$ ${val.toLocaleString('es-AR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export const ReparacionesDependenciaView: React.FC<ReparacionesDependenciaViewProps> = ({
  reparacionesList,
  delegacionesList,
  activeDelegacionId,
  currentUser,
  config,
  onSaveConfig,
  onSaveReparacion,
  onDeleteReparacion,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroSector, setFiltroSector] = useState('todos');
  const [filtroMes, setFiltroMes] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const [mostrarStats, setMostrarStats] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ReparacionDependencia | null>(null);
  const [detailItem, setDetailItem] = useState<ReparacionDependencia | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    item: ReparacionDependencia | null;
  }>({ isOpen: false, item: null });

  const [previewGallery, setPreviewGallery] = useState<{
    isOpen: boolean;
    files: PreviewAttachmentItem[];
    index: number;
  }>({ isOpen: false, files: [], index: 0 });

  const esSoloLectura = Boolean(currentUser?.esSoloLectura);
  const puedeCrear =
    currentUser?.rol === 'superusuario' || (!esSoloLectura && currentUser?.puedeCrear !== false);
  const puedeModificar =
    currentUser?.rol === 'superusuario' || (!esSoloLectura && currentUser?.puedeModificar !== false);
  const puedeEliminar =
    currentUser?.rol === 'superusuario' || (!esSoloLectura && Boolean(currentUser?.puedeEliminar));

  const activeDelegacionNombre = useMemo(() => {
    return (
      delegacionesList.find((d) => d.id === activeDelegacionId)?.nombre ||
      config.dependencia ||
      'Delegación Policial'
    );
  }, [delegacionesList, activeDelegacionId, config.dependencia]);

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    reparacionesList.forEach((r) => {
      if (r.fecha && r.fecha.length >= 7) set.add(r.fecha.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [reparacionesList]);

  const sectoresCatalogoConfig = useMemo(() => {
    const base = Array.isArray(config.sectoresDependenciaCatalogo)
      ? config.sectoresDependenciaCatalogo
      : [];
    const set = new Set<string>(base.map((s) => s.trim()).filter(Boolean));
    reparacionesList.forEach((r) => {
      if (r.sectorArea?.trim()) set.add(r.sectorArea.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [config.sectoresDependenciaCatalogo, reparacionesList]);

  const sectoresDisponibles = sectoresCatalogoConfig;

  const handleAddSectorCatalogo = async (sector: string) => {
    const clean = sector.trim();
    if (!clean || !onSaveConfig) return;
    const prev = Array.isArray(config.sectoresDependenciaCatalogo)
      ? config.sectoresDependenciaCatalogo
      : [];
    if (prev.some((s) => s.trim().toLowerCase() === clean.toLowerCase())) return;
    await onSaveConfig({
      ...config,
      sectoresDependenciaCatalogo: [...prev, clean],
    });
  };

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...reparacionesList]
      .filter((r) => {
        if (filtroTipo !== 'todos' && r.tipoTrabajo !== filtroTipo) return false;
        if (filtroEstado !== 'todos' && r.estado !== filtroEstado) return false;
        if (filtroSector !== 'todos' && r.sectorArea !== filtroSector) return false;
        if (filtroMes !== 'todos' && !(r.fecha || '').startsWith(filtroMes)) return false;
        if (fechaDesde && r.fecha < fechaDesde) return false;
        if (fechaHasta && r.fecha > fechaHasta) return false;

        if (!q) return true;
        return (
          (r.tareaRealizada || '').toLowerCase().includes(q) ||
          (r.sectorArea || '').toLowerCase().includes(q) ||
          (r.tipoTrabajo || '').toLowerCase().includes(q) ||
          (r.materialesUtilizados || '').toLowerCase().includes(q) ||
          (r.observaciones || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
  }, [
    reparacionesList,
    searchTerm,
    filtroTipo,
    filtroEstado,
    filtroSector,
    filtroMes,
    fechaDesde,
    fechaHasta,
  ]);

  const pagination = usePagination(filteredList, 20);

  const activeFiltersCount = useMemo(() => {
    let c = 0;
    if (searchTerm.trim()) c++;
    if (filtroTipo !== 'todos') c++;
    if (filtroEstado !== 'todos') c++;
    if (filtroSector !== 'todos') c++;
    if (filtroMes !== 'todos') c++;
    if (fechaDesde) c++;
    if (fechaHasta) c++;
    return c;
  }, [searchTerm, filtroTipo, filtroEstado, filtroSector, filtroMes, fechaDesde, fechaHasta]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroTipo('todos');
    setFiltroEstado('todos');
    setFiltroSector('todos');
    setFiltroMes('todos');
    setFechaDesde('');
    setFechaHasta('');
  };

  const stats = useMemo(() => {
    const total = filteredList.length;
    const finalizadas = filteredList.filter((r) => r.estado === 'Finalizada').length;
    const pendientes = filteredList.filter((r) => r.estado !== 'Finalizada').length;
    const conImagenes = filteredList.filter((r) => (r.imagenes?.length || 0) > 0).length;
    const inversionTotal = filteredList.reduce(
      (acc, r) => acc + (Number.isFinite(Number(r.costoEstimado)) ? Number(r.costoEstimado) : 0),
      0
    );

    const byTipo = new Map<string, number>();
    const bySector = new Map<string, number>();
    filteredList.forEach((r) => {
      const t = r.tipoTrabajo || 'Reparación';
      byTipo.set(t, (byTipo.get(t) || 0) + 1);
      const s = r.sectorArea || 'Dependencia General';
      bySector.set(s, (bySector.get(s) || 0) + 1);
    });

    const kpis: StatKpiItem[] = [
      {
        label: 'Trabajos Registrados',
        value: total,
        detail: `${conImagenes} con respaldo fotográfico`,
        tone: 'navy',
      },
      {
        label: 'Finalizados',
        value: finalizadas,
        detail: `${total > 0 ? Math.round((finalizadas / total) * 100) : 0}% completado`,
        tone: 'emerald',
      },
      {
        label: 'En Ejecución / Pendientes',
        value: pendientes,
        detail: 'Trabajos en curso o solicitados',
        tone: 'amber',
      },
      {
        label: 'Inversión Total Estimada',
        value: formatMoneyAr(inversionTotal),
        detail: 'Suma de importes declarados',
        tone: 'blue',
      },
    ];

    const charts: StatChartConfig[] = [
      {
        id: 'rep-dep-tipo',
        title: 'Distribución por Tipo de Trabajo',
        subtitle: 'Reparación, mantenimiento, mejoras e instalaciones',
        type: 'donut',
        data: Array.from(byTipo.entries()).map(([name, value]) => ({ name, value })),
      },
      {
        id: 'rep-dep-sector',
        title: 'Sectores con Mayor Intervención',
        subtitle: 'Áreas de la dependencia policial atendidas',
        type: 'bar',
        data: Array.from(bySector.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        valueLabel: 'Trabajos',
        primaryColor: '#b45309',
      },
    ];

    return { kpis, charts, total, finalizadas, pendientes, conImagenes, inversionTotal, byTipo, bySector };
  }, [filteredList]);

  const openImages = (imagenes: ReparacionDependencia['imagenes'], startIndex = 0) => {
    const list = (imagenes || []).map((im) => ({
      id: im.id,
      nombre: im.nombre,
      tipo: im.tipo,
      dataUrl: im.dataUrl,
    }));
    if (list.length === 0) return;
    setPreviewGallery({ isOpen: true, files: list, index: startIndex });
  };

  const handleExportListadoPdf = () => {
    requestPdfExport({
      title: 'Reporte de Reparaciones, Mantenimiento y Mejoras Edilicias',
      fileName: `SisPol_Reparaciones_Mantenimiento_${new Date().toISOString().slice(0, 10)}.pdf`,
      defaultOrientation: 'landscape',
      defaultPaperSize: 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(
          resolveJsPdfOrientation(opts.orientation),
          'mm',
          resolveJsPdfFormat(opts.paperSize)
        );
        let y = drawPoliceHeader(
          doc,
          config,
          'REPARACIONES, MANTENIMIENTO Y MEJORAS DE LA DEPENDENCIA POLICIAL'
        );

        y = drawExecutiveKpiStrip(doc, y + 2, [
          {
            label: 'Total Trabajos',
            value: stats.total,
            subtitle: activeDelegacionNombre,
            accentColor: [17, 38, 77],
          },
          {
            label: 'Finalizados',
            value: stats.finalizadas,
            subtitle: 'Tareas cumplidas',
            accentColor: [5, 150, 105],
          },
          {
            label: 'Pend. / En Curso',
            value: stats.pendientes,
            subtitle: 'Seguimiento activo',
            accentColor: [217, 119, 6],
          },
          {
            label: 'Inversión Total',
            value: formatMoneyAr(stats.inversionTotal),
            subtitle: `${stats.conImagenes} c/ imagen`,
            accentColor: [29, 78, 216],
          },
        ]);

        const chartTipo = renderDonutChartPng(
          Array.from(stats.byTipo.entries()).map(([label, value]) => ({ label, value }))
        );
        const chartSector = renderBarChartPng(
          Array.from(stats.bySector.entries())
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 7),
          { barColor: '#b45309' }
        );

        y = drawChartSectionGrid(doc, y + 2, [
          { title: 'Distribución por Tipo de Trabajo', imageDataUrl: chartTipo },
          { title: 'Sectores / Áreas Intervenidas', imageDataUrl: chartSector },
        ]);

        autoTable(doc, {
          startY: y + 2,
          head: [
            [
              'Fecha',
              'Tipo',
              'Sector / Área',
              'Tarea Realizada',
              'Materiales Utilizados',
              'Estado',
              'Costo',
              'Imgs',
            ],
          ],
          body: filteredList.map((r) => [
            formatFechaDDMMAAAA(r.fecha),
            r.tipoTrabajo || '-',
            r.sectorArea || '-',
            r.tareaRealizada || '-',
            r.materialesUtilizados || '-',
            r.estado || '-',
            formatMoneyAr(r.costoEstimado),
            String(r.imagenes?.length || 0),
          ]),
          theme: 'grid',
          headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
          columnStyles: {
            0: { cellWidth: 22 },
            1: { cellWidth: 28 },
            2: { cellWidth: 34 },
            5: { cellWidth: 26 },
            6: { cellWidth: 22, halign: 'right' },
            7: { cellWidth: 12, halign: 'center' },
          },
        });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  const handleExportFichaPdf = (item: ReparacionDependencia) => {
    requestPdfExport({
      title: `Ficha de Reparación / Mantenimiento - ${formatFechaDDMMAAAA(item.fecha)}`,
      fileName: `SisPol_Ficha_Reparacion_${item.fecha}_${item.id}.pdf`,
      defaultOrientation: 'portrait',
      defaultPaperSize: 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(
          resolveJsPdfOrientation(opts.orientation),
          'mm',
          resolveJsPdfFormat(opts.paperSize)
        );
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();
        let y = drawPoliceHeader(
          doc,
          config,
          'ACTA / FICHA DE REPARACIÓN, MANTENIMIENTO Y MEJORA EDILICIA'
        );

        autoTable(doc, {
          startY: y + 3,
          theme: 'grid',
          styles: { fontSize: 9, cellPadding: 3 },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 48, fillColor: [241, 245, 249] },
          },
          body: [
            ['Dependencia', item.delegacionNombre || activeDelegacionNombre],
            ['Fecha', formatFechaDDMMAAAA(item.fecha)],
            ['Tipo de Trabajo', item.tipoTrabajo || '-'],
            ['Sector / Área', item.sectorArea || '-'],
            ['Estado Actual', item.estado || '-'],
            ['Costo Estimado', formatMoneyAr(item.costoEstimado)],
            ['Materiales Utilizados', item.materialesUtilizados || '-'],
            ['Tarea Realizada', item.tareaRealizada || '-'],
            ['Observaciones', item.observaciones || '-'],
          ],
        });

        y = ((doc as any).lastAutoTable?.finalY || y + 60) + 6;

        const imgAdjuntos = (item.imagenes || []).filter(
          (im) => im.dataUrl?.startsWith('data:image/') || im.tipo?.startsWith('image/')
        );

        if (imgAdjuntos.length > 0) {
          if (y > pageHeight - 60) {
            doc.addPage();
            y = 20;
          }
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.setTextColor(17, 38, 77);
          doc.text(`RESPALDO FOTOGRÁFICO (${imgAdjuntos.length} imagen/es)`, 14, y);
          y += 5;

          const colW = (pageWidth - 34) / 2;
          const imgH = 52;
          imgAdjuntos.forEach((im, idx) => {
            const col = idx % 2;
            if (col === 0 && idx > 0) {
              y += imgH + 10;
            }
            if (y + imgH + 12 > pageHeight - 16) {
              doc.addPage();
              y = 20;
            }
            const x = 14 + col * (colW + 6);
            try {
              const fmt = im.dataUrl.includes('image/png') ? 'PNG' : 'JPEG';
              doc.setDrawColor(203, 213, 225);
              doc.rect(x, y, colW, imgH);
              doc.addImage(im.dataUrl, fmt, x + 1, y + 1, colW - 2, imgH - 2, undefined, 'FAST');
              doc.setFont('helvetica', 'normal');
              doc.setFontSize(7.5);
              doc.setTextColor(71, 85, 105);
              doc.text(im.nombre.slice(0, 42), x, y + imgH + 4);
            } catch {
              // Ignorar formato no soportado sin interrumpir exportación
            }
          });
        }

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header Principal */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
              <Wrench className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Reparaciones y Mantenimiento de la Dependencia
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Registro de reparaciones edilicias, mantenimiento preventivo, mejoras y respaldo fotográfico
                <span aria-hidden="true"> · </span>
                {activeDelegacionNombre}
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMostrarStats((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              mostrarStats
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Estadísticas</span>
          </button>

          <button
            type="button"
            onClick={handleExportListadoPdf}
            className="inline-flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Reporte PDF</span>
          </button>

          {puedeCrear && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Reparación / Mejora</span>
            </button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {stats.kpis.map((k) => (
          <div key={k.label} className="bg-white p-4 rounded-xl border border-slate-200">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              {k.label}
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {k.value}
            </div>
            <div className="text-[11px] text-slate-500 mt-1">{k.detail}</div>
          </div>
        ))}
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Mantenimiento y Mejoras Edilicias"
          subtitle="Tipología de intervenciones, sectores atendidos e inversión acumulada"
          kpis={stats.kpis}
          charts={stats.charts}
          onExportPdf={handleExportListadoPdf}
          exportPdfLabel="Exportar Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Filtros */}
      <CollapsibleFilterBar
        title="Filtros de Búsqueda de Reparaciones y Mantenimiento"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span className="text-[11px] text-slate-500 font-medium">
            Mostrando <strong className="tabular-nums">{filteredList.length}</strong> de{' '}
            <span className="tabular-nums">{reparacionesList.length}</span> registros
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por tarea, sector, materiales u observaciones..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <SearchableSelect
            value={filtroTipo}
            onChange={(val) => setFiltroTipo(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los Tipos' },
              { value: 'Reparación', label: 'Reparación' },
              { value: 'Mantenimiento', label: 'Mantenimiento' },
              { value: 'Mejora / Ampliación', label: 'Mejora / Ampliación' },
              { value: 'Instalación / Servicio', label: 'Instalación / Servicio' },
            ]}
            allowCustom={false}
            size="sm"
          />

          <SearchableSelect
            value={filtroEstado}
            onChange={(val) => setFiltroEstado(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los Estados' },
              { value: 'Finalizada', label: 'Finalizada' },
              { value: 'En Ejecución', label: 'En Ejecución' },
              { value: 'Pendiente / Solicitada', label: 'Pendiente / Solicitada' },
            ]}
            allowCustom={false}
            size="sm"
          />

          <SearchableSelect
            value={filtroSector}
            onChange={(val) => setFiltroSector(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los Sectores' },
              ...sectoresDisponibles.map((s) => ({ value: s, label: s })),
            ]}
            allowCustom={false}
            size="sm"
          />

          <SearchableSelect
            value={filtroMes}
            onChange={(val) => setFiltroMes(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los Meses' },
              ...mesesDisponibles.map((m) => ({ value: m, label: m })),
            ]}
            allowCustom={false}
            size="sm"
          />

          <div className="flex items-center gap-1.5 lg:col-span-2">
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              title="Fecha Desde"
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono"
            />
            <span className="text-slate-400">a</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              title="Fecha Hasta"
              className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono"
            />
          </div>
        </div>
      </CollapsibleFilterBar>

      {/* Tabla de Registros */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Wrench className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              No se encontraron reparaciones ni tareas de mantenimiento
            </p>
            <p className="text-xs text-slate-500">
              {reparacionesList.length === 0
                ? 'Registre la primera reparación, mantenimiento o mejora edilicia de la dependencia.'
                : 'Pruebe ajustando o limpiando los filtros de búsqueda.'}
            </p>
          </div>
        ) : (
          <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Tipo y Sector</th>
                  <th className="py-3 px-4">Tarea Realizada</th>
                  <th className="py-3 px-4">Materiales Utilizados</th>
                  <th className="py-3 px-4">Imágenes</th>
                  <th className="py-3 px-4">Estado / Costo</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pagination.paginatedItems.map((item) => {
                  const imgs = item.imagenes || [];
                  const firstImg = imgs.find(
                    (im) => im.dataUrl?.startsWith('data:image/') || im.tipo?.startsWith('image/')
                  );
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                      <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums font-semibold text-slate-900">
                        {formatFechaDDMMAAAA(item.fecha)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{item.tipoTrabajo}</div>
                        <div className="text-[11px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          <span>{item.sectorArea || 'Dependencia General'}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-md">
                        <p className="text-slate-800 leading-relaxed line-clamp-3">
                          {item.tareaRealizada}
                        </p>
                        {item.observaciones && (
                          <p className="text-[11px] text-slate-500 mt-1 line-clamp-1">
                            Obs.: {item.observaciones}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 max-w-xs">
                        {item.materialesUtilizados ? (
                          <div className="text-[11px] text-slate-600 flex items-start gap-1">
                            <Package className="w-3 h-3 text-slate-400 shrink-0 mt-0.5" />
                            <span className="line-clamp-2">{item.materialesUtilizados}</span>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {imgs.length > 0 ? (
                          <button
                            type="button"
                            onClick={() => openImages(imgs, 0)}
                            className="inline-flex items-center gap-2 p-1 pr-2.5 rounded-lg border border-slate-200 bg-white hover:border-amber-400 transition-colors cursor-pointer"
                            title="Ver imágenes adjuntas"
                          >
                            {firstImg ? (
                              <img
                                src={firstImg.dataUrl}
                                alt={firstImg.nombre}
                                className="w-8 h-8 rounded object-cover border border-slate-200"
                              />
                            ) : (
                              <ImageIcon className="w-5 h-5 text-slate-500 ml-1" />
                            )}
                            <span className="text-[11px] font-semibold text-slate-700 font-mono tabular-nums">
                              {imgs.length} {imgs.length === 1 ? 'img' : 'imgs'}
                            </span>
                          </button>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Sin adjuntos</span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            item.estado === 'Finalizada'
                              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                              : item.estado === 'En Ejecución'
                              ? 'bg-amber-50 text-amber-800 border-amber-200'
                              : 'bg-slate-100 text-slate-700 border-slate-300'
                          }`}
                        >
                          {item.estado}
                        </span>
                        {item.costoEstimado !== undefined && item.costoEstimado !== null && (
                          <div className="text-[11px] font-mono tabular-nums font-semibold text-slate-700 mt-1">
                            {formatMoneyAr(item.costoEstimado)}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailItem(item)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                            title="Ver detalle completo"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleExportFichaPdf(item)}
                            className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                            title="Exportar Ficha / Acta PDF"
                          >
                            <Printer className="w-4 h-4" />
                          </button>
                          {puedeModificar && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingItem(item);
                                setIsModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                              title="Editar registro"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                          )}
                          {puedeEliminar && (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm({ isOpen: true, item })}
                              className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                              title="Eliminar registro"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <PaginationBar
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setCurrentPage}
            onPageSizeChange={pagination.setPageSize}
            itemLabel="reparaciones"
          />
          </>
        )}
      </div>

      {/* Modal de Alta / Edición */}
      <ReparacionDependenciaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
        }}
        onSave={onSaveReparacion}
        editingItem={editingItem}
        sectoresCatalogo={sectoresCatalogoConfig}
        onAddSector={handleAddSectorCatalogo}
        activeDelegacionId={activeDelegacionId}
        activeDelegacionNombre={activeDelegacionNombre}
        currentUsername={currentUser?.apellidoYNombre || currentUser?.username}
      />

      {/* Modal de Detalle */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Detalle de Reparación / Mantenimiento</h2>
                <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                  {formatFechaDDMMAAAA(detailItem.fecha)} · {detailItem.tipoTrabajo}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportFichaPdf(detailItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Ficha PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Fecha</span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatFechaDDMMAAAA(detailItem.fecha)}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Estado</span>
                  <span className="font-semibold text-slate-900">{detailItem.estado}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Sector / Área</span>
                  <span className="font-semibold text-slate-900">
                    {detailItem.sectorArea || 'Dependencia General'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Costo Estimado
                  </span>
                  <span className="font-mono tabular-nums font-bold text-slate-900">
                    {formatMoneyAr(detailItem.costoEstimado)}
                  </span>
                </div>
              </div>

              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">
                  Tarea Realizada
                </span>
                <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-800 leading-relaxed whitespace-pre-line">
                  {detailItem.tareaRealizada}
                </p>
              </div>

              {detailItem.materialesUtilizados && (
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">
                    Materiales Utilizados
                  </span>
                  <p className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-slate-800">
                    {detailItem.materialesUtilizados}
                  </p>
                </div>
              )}

              {detailItem.observaciones && (
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold mb-1">
                    Observaciones
                  </span>
                  <p className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-slate-700 whitespace-pre-line">
                    {detailItem.observaciones}
                  </p>
                </div>
              )}

              <div>
                <span className="text-slate-500 block text-[10px] uppercase font-bold mb-2">
                  Imágenes y Respaldo Fotográfico ({detailItem.imagenes?.length || 0})
                </span>
                {detailItem.imagenes && detailItem.imagenes.length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {detailItem.imagenes.map((im, idx) => (
                      <button
                        key={im.id}
                        type="button"
                        onClick={() => openImages(detailItem.imagenes, idx)}
                        className="rounded-lg border border-slate-200 overflow-hidden bg-slate-100 hover:border-amber-500 transition-colors cursor-pointer text-left"
                      >
                        {im.dataUrl.startsWith('data:image/') || im.tipo.startsWith('image/') ? (
                          <img
                            src={im.dataUrl}
                            alt={im.nombre}
                            className="w-full h-32 object-cover"
                          />
                        ) : (
                          <div className="h-32 flex items-center justify-center text-slate-500">
                            <Calendar className="w-6 h-6" />
                          </div>
                        )}
                        <div className="px-2 py-1.5 bg-white border-t border-slate-200 text-[10px] text-slate-700 truncate">
                          {im.nombre}
                        </div>
                      </button>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-slate-300 text-center text-slate-400">
                    Sin imágenes adjuntas.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmación de Eliminación */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Eliminar Registro de Reparación / Mantenimiento"
        message={`¿Confirma eliminar el registro "${deleteConfirm.item?.tareaRealizada?.slice(0, 60) || ''}..." del ${formatFechaDDMMAAAA(deleteConfirm.item?.fecha)}?`}
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (deleteConfirm.item) {
            await onDeleteReparacion(deleteConfirm.item.id);
          }
          setDeleteConfirm({ isOpen: false, item: null });
        }}
        onCancel={() => setDeleteConfirm({ isOpen: false, item: null })}
      />

      {previewGallery.isOpen && (
        <FilePreviewModal
          isOpen={previewGallery.isOpen}
          file={previewGallery.files[previewGallery.index] || null}
          files={previewGallery.files}
          initialIndex={previewGallery.index}
          onClose={() => setPreviewGallery({ isOpen: false, files: [], index: 0 })}
        />
      )}
    </div>
  );
};
