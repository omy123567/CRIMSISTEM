import React, { useState, useMemo } from 'react';
import {
  EntregaElemento,
  Personal,
  DelegacionPolicial,
  ConfiguracionSistema,
  UsuarioSistema,
  ElementoDisponible,
} from '../../types/police';
import {
  PackagePlus,
  Plus,
  Search,
  Download,
  Edit2,
  Trash2,
  Eye,
  Printer,
  BarChart3,
  Building2,
  UserCheck,
  ShieldAlert,
  X,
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
import { EntregaElementoModal } from './EntregaElementoModal';
import { ConfirmModal } from '../common/ConfirmModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderBarChartPng,
  renderDonutChartPng,
} from '../../utils/pdfChartUtils';
import { puedeUsuarioEmitirEntregas } from '../../utils/entregasUtils';
import { getCrudPermissions } from '../../utils/permisosUtils';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';

interface EntregasElementosViewProps {
  entregasList: EntregaElemento[];
  personalList: Personal[];
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  config: ConfiguracionSistema;
  onSaveConfig?: (cfg: ConfiguracionSistema) => Promise<void> | void;
  onSaveEntrega: (item: EntregaElemento) => Promise<void> | void;
  onDeleteEntrega: (id: string) => Promise<void> | void;
  elementosDisponiblesList?: ElementoDisponible[];
  preselectedStockItem?: ElementoDisponible | null;
  onClearPreselectedStockItem?: () => void;
}

function getDestinoLabel(item: EntregaElemento): string {
  if (item.destinoTipo === 'Oficina / Sección Interna') {
    return item.destinoOficina || 'Oficina Interna (Central)';
  }
  return item.destinoDelegacionNombre || item.destinoDelegacionId || 'Delegación Policial';
}

function getReceptorDisplay(item: EntregaElemento): string {
  return [item.personalRecibeJerarquia, item.personalRecibeNombre].filter(Boolean).join(' ').trim() || '-';
}

export const EntregasElementosView: React.FC<EntregasElementosViewProps> = ({
  entregasList,
  personalList,
  delegacionesList,
  activeDelegacionId,
  currentUser,
  config,
  onSaveConfig,
  onSaveEntrega,
  onDeleteEntrega,
  elementosDisponiblesList = [],
  preselectedStockItem = null,
  onClearPreselectedStockItem,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroDestinoTipo, setFiltroDestinoTipo] = useState('todos');
  const [filtroDestinoDelegacion, setFiltroDestinoDelegacion] = useState('todos');
  const [filtroMes, setFiltroMes] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  const [mostrarStats, setMostrarStats] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<EntregaElemento | null>(null);
  const [detailItem, setDetailItem] = useState<EntregaElemento | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    item: EntregaElemento | null;
  }>({ isOpen: false, item: null });

  const perms = useMemo(() => getCrudPermissions(currentUser), [currentUser]);
  const puedeEmitirEntregas = useMemo(
    () => puedeUsuarioEmitirEntregas(currentUser, delegacionesList, activeDelegacionId),
    [currentUser, delegacionesList, activeDelegacionId]
  );

  const puedeCrear = puedeEmitirEntregas && perms.canCreate;
  const puedeModificar = puedeEmitirEntregas && perms.canEdit;
  const puedeEliminar = puedeEmitirEntregas && perms.canDelete;

  const activeDelegacionNombre = useMemo(() => {
    return (
      delegacionesList.find((d) => d.id === activeDelegacionId)?.nombre ||
      config.dependencia ||
      'Delegación Policial'
    );
  }, [delegacionesList, activeDelegacionId, config.dependencia]);

  const tiposDisponibles = useMemo(() => {
    const base = Array.isArray(config.tiposElementosCatalogo)
      ? config.tiposElementosCatalogo
      : [];
    const set = new Set<string>(base.map((t) => t.trim()).filter(Boolean));
    entregasList.forEach((e) => {
      if (e.tipo?.trim()) set.add(e.tipo.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [config.tiposElementosCatalogo, entregasList]);

  const handleAddTipoCatalogo = async (tipoNuevo: string) => {
    const clean = tipoNuevo.trim();
    if (!clean || !onSaveConfig) return;
    const prev = Array.isArray(config.tiposElementosCatalogo)
      ? config.tiposElementosCatalogo
      : [];
    if (prev.some((t) => t.trim().toLowerCase() === clean.toLowerCase())) return;
    await onSaveConfig({
      ...config,
      tiposElementosCatalogo: [...prev, clean],
    });
  };

  const handleAddElementoEnCategoria = async (nuevoValor: string, categoria?: string) => {
    const clean = nuevoValor.trim();
    if (!clean || !onSaveConfig) return;
    const prevFlat = Array.isArray(config.elementosEntregaCatalogo)
      ? config.elementosEntregaCatalogo
      : [];
    const nextFlat = prevFlat.some((t) => t.trim().toLowerCase() === clean.toLowerCase())
      ? prevFlat
      : [...prevFlat, clean];

    const cleanCat = (categoria || '').trim();
    const prevMap = { ...(config.elementosPorCategoriaCatalogo || {}) };
    if (cleanCat) {
      const currCatList = Array.isArray(prevMap[cleanCat]) ? prevMap[cleanCat] : [];
      if (!currCatList.some((t) => t.trim().toLowerCase() === clean.toLowerCase())) {
        prevMap[cleanCat] = [...currCatList, clean];
      }
    }

    await onSaveConfig({
      ...config,
      elementosEntregaCatalogo: nextFlat,
      elementosPorCategoriaCatalogo: prevMap,
    });
  };

  const handleAddStringCatalog = async (
    key: 'elementosEntregaCatalogo' | 'oficinasInternasCatalogo' | 'unidadesMedidaCatalogo',
    nuevoValor: string
  ) => {
    const clean = nuevoValor.trim();
    if (!clean || !onSaveConfig) return;
    const prev = Array.isArray(config[key]) ? (config[key] as string[]) : [];
    if (prev.some((t) => t.trim().toLowerCase() === clean.toLowerCase())) return;
    await onSaveConfig({
      ...config,
      [key]: [...prev, clean],
    });
  };

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    entregasList.forEach((e) => {
      if (e.fecha && e.fecha.length >= 7) set.add(e.fecha.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [entregasList]);

  const filteredList = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return [...entregasList]
      .filter((e) => {
        if (filtroTipo !== 'todos' && e.tipo !== filtroTipo) return false;
        if (filtroDestinoTipo !== 'todos' && e.destinoTipo !== filtroDestinoTipo) return false;
        if (
          filtroDestinoDelegacion !== 'todos' &&
          e.destinoDelegacionId !== filtroDestinoDelegacion
        ) {
          return false;
        }
        if (filtroMes !== 'todos' && !(e.fecha || '').startsWith(filtroMes)) return false;
        if (fechaDesde && e.fecha < fechaDesde) return false;
        if (fechaHasta && e.fecha > fechaHasta) return false;

        if (!q) return true;
        return (
          (e.tipo || '').toLowerCase().includes(q) ||
          (e.elemento || '').toLowerCase().includes(q) ||
          getDestinoLabel(e).toLowerCase().includes(q) ||
          getReceptorDisplay(e).toLowerCase().includes(q) ||
          (e.nroRemito || '').toLowerCase().includes(q) ||
          (e.observaciones || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const cmpFecha = (b.fecha || '').localeCompare(a.fecha || '');
        if (cmpFecha !== 0) return cmpFecha;
        return (b.hora || '').localeCompare(a.hora || '');
      });
  }, [
    entregasList,
    searchTerm,
    filtroTipo,
    filtroDestinoTipo,
    filtroDestinoDelegacion,
    filtroMes,
    fechaDesde,
    fechaHasta,
  ]);

  const entregasPagination = usePagination(filteredList, 20);

  const activeFiltersCount = useMemo(() => {
    let c = 0;
    if (searchTerm.trim()) c++;
    if (filtroTipo !== 'todos') c++;
    if (filtroDestinoTipo !== 'todos') c++;
    if (filtroDestinoDelegacion !== 'todos') c++;
    if (filtroMes !== 'todos') c++;
    if (fechaDesde) c++;
    if (fechaHasta) c++;
    return c;
  }, [
    searchTerm,
    filtroTipo,
    filtroDestinoTipo,
    filtroDestinoDelegacion,
    filtroMes,
    fechaDesde,
    fechaHasta,
  ]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroTipo('todos');
    setFiltroDestinoTipo('todos');
    setFiltroDestinoDelegacion('todos');
    setFiltroMes('todos');
    setFechaDesde('');
    setFechaHasta('');
  };

  const stats = useMemo(() => {
    const total = filteredList.length;
    const totalCantidad = filteredList.reduce(
      (acc, e) => acc + (Number.isFinite(Number(e.cantidad)) ? Number(e.cantidad) : 0),
      0
    );
    const aDelegaciones = filteredList.filter(
      (e) => e.destinoTipo === 'Delegación Policial'
    ).length;
    const aOficinas = filteredList.filter(
      (e) => e.destinoTipo === 'Oficina / Sección Interna'
    ).length;

    const byTipo = new Map<string, number>();
    const byDestino = new Map<string, number>();
    filteredList.forEach((e) => {
      const t = e.tipo || 'Otros';
      byTipo.set(t, (byTipo.get(t) || 0) + 1);
      const d = getDestinoLabel(e);
      byDestino.set(d, (byDestino.get(d) || 0) + 1);
    });

    const kpis: StatKpiItem[] = [
      {
        label: 'Entregas Registradas',
        value: total,
        detail: `${aDelegaciones} a delegaciones · ${aOficinas} internas`,
        tone: 'navy',
      },
      {
        label: 'Volumen Entregado',
        value: totalCantidad,
        detail: 'Suma de unidades / cajas / packs',
        tone: 'amber',
      },
      {
        label: 'A Delegaciones',
        value: aDelegaciones,
        detail: 'Provisiones remitidas al interior / capital',
        tone: 'blue',
      },
      {
        label: 'A Oficinas Internas',
        value: aOficinas,
        detail: 'Secciones de Delegación Central',
        tone: 'emerald',
      },
    ];

    const charts: StatChartConfig[] = [
      {
        id: 'entregas-por-tipo',
        title: 'Entregas por Tipo de Elemento',
        subtitle: 'Distribución por rubro de suministro',
        type: 'donut',
        data: Array.from(byTipo.entries()).map(([name, value]) => ({ name, value })),
      },
      {
        id: 'entregas-por-destino',
        title: 'Destinos con Mayor Provisión',
        subtitle: 'Delegaciones y oficinas receptoras',
        type: 'bar',
        data: Array.from(byDestino.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        valueLabel: 'Entregas',
        primaryColor: '#b45309',
      },
    ];

    return {
      kpis,
      charts,
      total,
      totalCantidad,
      aDelegaciones,
      aOficinas,
      byTipo,
      byDestino,
    };
  }, [filteredList]);

  const handleExportListadoPdf = () => {
    requestPdfExport({
      title: 'Reporte de Entrega de Elementos a Delegaciones y Oficinas',
      fileName: `SisPol_Entrega_Elementos_${new Date().toISOString().slice(0, 10)}.pdf`,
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
          'REGISTRO DE ENTREGA DE ELEMENTOS E INSUMOS'
        );

        y = drawExecutiveKpiStrip(doc, y + 2, [
          {
            label: 'Entregas',
            value: stats.total,
            subtitle: activeDelegacionNombre,
            accentColor: [17, 38, 77],
          },
          {
            label: 'Volumen Total',
            value: stats.totalCantidad,
            subtitle: 'Unidades / Cajas / Packs',
            accentColor: [217, 119, 6],
          },
          {
            label: 'A Delegaciones',
            value: stats.aDelegaciones,
            subtitle: 'Interior / Capital',
            accentColor: [29, 78, 216],
          },
          {
            label: 'Oficinas Internas',
            value: stats.aOficinas,
            subtitle: 'Secciones Centrales',
            accentColor: [5, 150, 105],
          },
        ]);

        const chartTipo = renderDonutChartPng(
          Array.from(stats.byTipo.entries()).map(([label, value]) => ({ label, value }))
        );
        const chartDestino = renderBarChartPng(
          Array.from(stats.byDestino.entries())
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 7),
          { barColor: '#b45309' }
        );

        y = drawChartSectionGrid(doc, y + 2, [
          { title: 'Distribución por Tipo de Elemento', imageDataUrl: chartTipo },
          { title: 'Delegaciones y Oficinas Destinatarias', imageDataUrl: chartDestino },
        ]);

        autoTable(doc, {
          startY: y + 2,
          head: [
            [
              'Fecha / Hora',
              'Tipo',
              'Elemento',
              'Cantidad',
              'Destino (Delegación u Oficina)',
              'Personal que Recibe',
              'Estado',
              'Observaciones',
            ],
          ],
          body: filteredList.map((e) => [
            `${formatFechaDDMMAAAA(e.fecha)}\n${e.hora || '-'} hs.`,
            e.tipo || '-',
            e.elemento || '-',
            `${e.cantidad} ${e.unidad || ''}`.trim(),
            `${e.destinoTipo === 'Oficina / Sección Interna' ? '[Oficina] ' : ''}${getDestinoLabel(e)}`,
            `${getReceptorDisplay(e)}${e.personalRecibeDni ? `\nDNI ${e.personalRecibeDni}` : ''}`,
            e.estadoEntrega || '-',
            e.observaciones || '-',
          ]),
          theme: 'grid',
          headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
          styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
          columnStyles: {
            0: { cellWidth: 23 },
            3: { cellWidth: 24 },
            6: { cellWidth: 24 },
          },
        });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  const handleExportComprobantePdf = (item: EntregaElemento) => {
    requestPdfExport({
      title: `Constancia de Entrega de Elementos - ${formatFechaDDMMAAAA(item.fecha)}`,
      fileName: `SisPol_Comprobante_Entrega_${item.fecha}_${item.id}.pdf`,
      defaultOrientation: 'portrait',
      defaultPaperSize: 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(
          resolveJsPdfOrientation(opts.orientation),
          'mm',
          resolveJsPdfFormat(opts.paperSize)
        );
        const pageWidth = doc.internal.pageSize.getWidth();
        let y = drawPoliceHeader(
          doc,
          config,
          'CONSTANCIA / REMITO DE ENTREGA DE ELEMENTOS'
        );

        autoTable(doc, {
          startY: y + 4,
          theme: 'grid',
          styles: { fontSize: 9.5, cellPadding: 3.2 },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 52, fillColor: [241, 245, 249] },
          },
          body: [
            ['Dependencia Emisora', item.delegacionOrigenNombre || activeDelegacionNombre],
            ['Fecha y Hora de Entrega', `${formatFechaDDMMAAAA(item.fecha)} - ${item.hora || '-'} hs.`],
            ['N° de Remito / Referencia', item.nroRemito || 'Sin especificar'],
            ['Tipo de Insumo', item.tipo || '-'],
            ['Elemento Entregado', item.elemento || '-'],
            ['Cantidad y Unidad', `${item.cantidad} ${item.unidad || ''}`.trim()],
            ['Modalidad de Destino', item.destinoTipo],
            ['Delegación u Oficina Destino', getDestinoLabel(item)],
            ['Personal que Recibe', getReceptorDisplay(item)],
            ['DNI / Legajo Receptor', item.personalRecibeDni || '-'],
            ['Personal que Entrega', item.personalEntregaNombre || '-'],
            ['Estado', item.estadoEntrega || 'Entregado'],
            ['Observaciones', item.observaciones || '-'],
          ],
        });

        y = ((doc as any).lastAutoTable?.finalY || y + 90) + 24;
        const leftX = 32;
        const rightX = pageWidth - 84;
        doc.setDrawColor(100, 116, 139);
        doc.line(leftX, y, leftX + 52, y);
        doc.line(rightX, y, rightX + 52, y);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text('Firma / Aclaración Entrega', leftX + 26, y + 5, { align: 'center' });
        doc.text('Firma / Aclaración Recibe', rightX + 26, y + 5, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.text(item.personalEntregaNombre || '-', leftX + 26, y + 10, { align: 'center' });
        doc.text(getReceptorDisplay(item), rightX + 26, y + 10, { align: 'center' });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-amber-800">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Entrega de Elementos
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Control de entrega de insumos a Delegaciones Policiales y Oficinas Internas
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
              <span>Nueva Entrega de Elementos</span>
            </button>
          )}
        </div>
      </div>

      {/* Aviso de alcance de permisos */}
      {!puedeEmitirEntregas && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 flex items-start gap-2.5 text-xs text-amber-900">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Visualización de Recepciones:</span> Por defecto, el registro
            y emisión de entregas de elementos se realiza exclusivamente desde la{' '}
            <strong>Dirección General</strong> (o por usuarios con permiso especial habilitado).
            Desde esta delegación puede consultar y descargar constancias de los elementos recibidos.
          </div>
        </div>
      )}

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
          title="Estadísticas de Entrega de Elementos"
          subtitle="Distribución por tipo de insumo y destinos abastecidos"
          kpis={stats.kpis}
          charts={stats.charts}
          onExportPdf={handleExportListadoPdf}
          exportPdfLabel="Exportar Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Filtros */}
      <CollapsibleFilterBar
        title="Filtros de Búsqueda de Entregas"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span className="text-[11px] text-slate-500 font-medium">
            Mostrando <strong className="tabular-nums">{filteredList.length}</strong> de{' '}
            <span className="tabular-nums">{entregasList.length}</span> registros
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
              placeholder="Buscar por elemento, tipo, receptor, oficina o remito..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          <SearchableSelect
            size="sm"
            value={filtroTipo}
            onChange={setFiltroTipo}
            options={[
              { value: 'todos', label: 'Todos los Tipos' },
              ...tiposDisponibles.map((t) => ({ value: t, label: t })),
            ]}
            placeholder="Tipo de elemento..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroDestinoTipo}
            onChange={setFiltroDestinoTipo}
            options={[
              { value: 'todos', label: 'Todos los Destinos' },
              { value: 'Delegación Policial', label: 'Delegación Policial' },
              { value: 'Oficina / Sección Interna', label: 'Oficina / Sección Interna' },
            ]}
            placeholder="Tipo de destino..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroDestinoDelegacion}
            onChange={setFiltroDestinoDelegacion}
            options={[
              { value: 'todos', label: 'Todas las Delegaciones' },
              ...delegacionesList.map((d) => ({ value: d.id, label: d.nombre })),
            ]}
            placeholder="Delegación destino..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroMes}
            onChange={setFiltroMes}
            options={[
              { value: 'todos', label: 'Todos los Meses' },
              ...mesesDisponibles.map((m) => ({ value: m, label: m })),
            ]}
            placeholder="Mes..."
            allowCustom={false}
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

      {/* Tabla */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <PackagePlus className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">
              No se registran entregas de elementos
            </p>
            <p className="text-xs text-slate-500">
              {entregasList.length === 0
                ? puedeCrear
                  ? 'Registre la primera entrega de elementos a una Delegación u Oficina interna.'
                  : 'Cuando Dirección General remita elementos a esta delegación aparecerán listados aquí.'
                : 'Pruebe ajustando o limpiando los filtros de búsqueda.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] tracking-wider border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4">Fecha / Hora</th>
                  <th className="py-3 px-4">Tipo y Elemento</th>
                  <th className="py-3 px-4">Cantidad</th>
                  <th className="py-3 px-4">Destino (Delegación u Oficina)</th>
                  <th className="py-3 px-4">Personal que Recibe</th>
                  <th className="py-3 px-4">Estado</th>
                  <th className="py-3 px-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {entregasPagination.paginatedItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatFechaDDMMAAAA(item.fecha)}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-slate-500">
                        {item.hora || '-'} hs.
                      </div>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-semibold text-slate-900">{item.elemento}</div>
                      <div className="text-[11px] text-slate-500 mt-0.5">{item.tipo}</div>
                      {item.observaciones && (
                        <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                          Obs.: {item.observaciones}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap font-mono tabular-nums font-bold text-slate-900">
                      {item.cantidad} {item.unidad}
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      <div className="font-medium text-slate-800 flex items-start gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                        <span>{getDestinoLabel(item)}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 pl-5">
                        {item.destinoTipo}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-800 flex items-center gap-1.5">
                        <UserCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>{getReceptorDisplay(item)}</span>
                      </div>
                      {item.personalRecibeDni && (
                        <div className="text-[11px] text-slate-500 font-mono tabular-nums pl-5">
                          DNI {item.personalRecibeDni}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-semibold px-2 py-0.5 rounded border ${
                          item.estadoEntrega === 'Recibido Conforme'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : item.estadoEntrega === 'Entregado'
                            ? 'bg-blue-50 text-blue-800 border-blue-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {item.estadoEntrega || 'Entregado'}
                      </span>
                      {item.nroRemito && (
                        <div className="text-[10px] text-slate-500 font-mono mt-1">
                          Rem.: {item.nroRemito}
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailItem(item)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
                          title="Ver detalle"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleExportComprobantePdf(item)}
                          className="p-1.5 rounded-lg text-slate-600 hover:bg-blue-50 hover:text-blue-900 cursor-pointer"
                          title="Constancia / Remito PDF"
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
                            title="Editar entrega"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {puedeEliminar && (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirm({ isOpen: true, item })}
                            className="p-1.5 rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                            title="Eliminar entrega"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <PaginationBar
        currentPage={entregasPagination.currentPage}
        totalPages={entregasPagination.totalPages}
        pageSize={entregasPagination.pageSize}
        totalItems={entregasPagination.totalItems}
        startIndex={entregasPagination.startIndex}
        endIndex={entregasPagination.endIndex}
        onPageChange={entregasPagination.setCurrentPage}
        onPageSizeChange={entregasPagination.setPageSize}
        itemLabel="entregas"
      />

      {/* Modal de Alta / Edición */}
      <EntregaElementoModal
        isOpen={isModalOpen || Boolean(preselectedStockItem)}
        onClose={() => {
          setIsModalOpen(false);
          setEditingItem(null);
          if (onClearPreselectedStockItem) onClearPreselectedStockItem();
        }}
        onSave={onSaveEntrega}
        editingItem={editingItem}
        personalList={personalList}
        delegacionesList={delegacionesList}
        tiposCatalogo={tiposDisponibles}
        elementosCatalogo={config.elementosEntregaCatalogo || []}
        elementosPorCategoriaCatalogo={config.elementosPorCategoriaCatalogo}
        oficinasCatalogo={config.oficinasInternasCatalogo || []}
        unidadesCatalogo={config.unidadesMedidaCatalogo || []}
        onAddTipo={handleAddTipoCatalogo}
        onAddElemento={handleAddElementoEnCategoria}
        onAddOficina={(v) => handleAddStringCatalog('oficinasInternasCatalogo', v)}
        onAddUnidad={(v) => handleAddStringCatalog('unidadesMedidaCatalogo', v)}
        activeDelegacionId={activeDelegacionId}
        activeDelegacionNombre={activeDelegacionNombre}
        currentUsername={currentUser?.apellidoYNombre || currentUser?.username}
        elementosDisponiblesList={elementosDisponiblesList}
        preselectedStockItem={preselectedStockItem}
      />

      {/* Modal de Detalle */}
      {detailItem && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col overflow-hidden">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Detalle de Entrega de Elementos</h2>
                <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                  {formatFechaDDMMAAAA(detailItem.fecha)} · {detailItem.hora || '-'} hs.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleExportComprobantePdf(detailItem)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 hover:bg-blue-600 text-white text-xs font-semibold cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Constancia PDF</span>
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

            <div className="p-5 space-y-3.5 overflow-y-auto text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">Tipo</span>
                  <span className="font-semibold text-slate-900">{detailItem.tipo}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Elemento / Cantidad
                  </span>
                  <span className="font-bold text-slate-900">
                    {detailItem.elemento} ({detailItem.cantidad} {detailItem.unidad})
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Destino ({detailItem.destinoTipo})
                  </span>
                  <span className="font-semibold text-slate-900">{getDestinoLabel(detailItem)}</span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Estado / Remito
                  </span>
                  <span className="font-semibold text-slate-900">
                    {detailItem.estadoEntrega}
                    {detailItem.nroRemito ? ` · Remito ${detailItem.nroRemito}` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Personal que Recibe
                  </span>
                  <span className="font-semibold text-slate-900">
                    {getReceptorDisplay(detailItem)}
                    {detailItem.personalRecibeDni ? ` (DNI ${detailItem.personalRecibeDni})` : ''}
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px] uppercase font-bold">
                    Personal que Entrega / Origen
                  </span>
                  <span className="font-semibold text-slate-900">
                    {detailItem.personalEntregaNombre || '-'}{' '}
                    {detailItem.delegacionOrigenNombre ? `(${detailItem.delegacionOrigenNombre})` : ''}
                  </span>
                </div>
              </div>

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
            </div>
          </div>
        </div>
      )}

      {/* Confirmación de Eliminación */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Eliminar Registro de Entrega de Elementos"
        message={`¿Confirma eliminar la entrega de "${deleteConfirm.item?.elemento || ''}" a "${deleteConfirm.item ? getDestinoLabel(deleteConfirm.item) : ''}" del ${formatFechaDDMMAAAA(deleteConfirm.item?.fecha)}?`}
        confirmLabel="Eliminar"
        onConfirm={async () => {
          if (deleteConfirm.item) {
            await onDeleteEntrega(deleteConfirm.item.id);
          }
          setDeleteConfirm({ isOpen: false, item: null });
        }}
        onCancel={() => setDeleteConfirm({ isOpen: false, item: null })}
      />
    </div>
  );
};
