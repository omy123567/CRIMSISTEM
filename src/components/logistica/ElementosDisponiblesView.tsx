import React, { useState, useMemo } from 'react';
import {
  Boxes,
  Plus,
  Search,
  Edit2,
  Trash2,
  PackagePlus,
  AlertTriangle,
  Calendar,
  Download,
  FileSpreadsheet,
  ArrowUpCircle,
  MapPin,
  X,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ConfiguracionSistema,
  DelegacionPolicial,
  ElementoDisponible,
  UsuarioSistema,
} from '../../types/police';
import { getCrudPermissions } from '../../utils/permisosUtils';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { ConfirmModal } from '../common/ConfirmModal';
import { ElementoDisponibleModal } from './ElementoDisponibleModal';

interface ElementosDisponiblesViewProps {
  itemsList: ElementoDisponible[];
  config: ConfiguracionSistema;
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  onSaveItem: (item: ElementoDisponible) => Promise<void> | void;
  onDeleteItem: (id: string) => Promise<void> | void;
  onEntregarElemento?: (item: ElementoDisponible) => void;
  onSaveConfig?: (updated: ConfiguracionSistema) => Promise<void> | void;
}

function getExpirationStatus(fechaVencimiento?: string): {
  status: 'vencido' | 'proximo' | 'vigente' | 'sin-fecha';
  label: string;
  daysLeft?: number;
} {
  if (!fechaVencimiento) {
    return { status: 'sin-fecha', label: 'No aplica' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${fechaVencimiento}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return { status: 'sin-fecha', label: fechaVencimiento };
  }
  const diffDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { status: 'vencido', label: `Vencido hace ${Math.abs(diffDays)} d.`, daysLeft: diffDays };
  }
  if (diffDays <= 30) {
    return { status: 'proximo', label: diffDays === 0 ? 'Vence hoy' : `Vence en ${diffDays} d.`, daysLeft: diffDays };
  }
  return { status: 'vigente', label: 'Vigente', daysLeft: diffDays };
}

function formatFecha(iso?: string): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

export const ElementosDisponiblesView: React.FC<ElementosDisponiblesViewProps> = ({
  itemsList,
  config,
  delegacionesList,
  activeDelegacionId,
  currentUser,
  onSaveItem,
  onDeleteItem,
  onEntregarElemento,
  onSaveConfig,
}) => {
  const crud = getCrudPermissions(currentUser);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroEstadoStock, setFiltroEstadoStock] = useState('todos');
  const [filtroVencimiento, setFiltroVencimiento] = useState('todos');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ElementoDisponible | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ElementoDisponible | null>(null);

  // Modal rápido de ingreso de stock
  const [restockTarget, setRestockTarget] = useState<ElementoDisponible | null>(null);
  const [restockQty, setRestockQty] = useState('1');
  const [restockLote, setRestockLote] = useState('');
  const [restockVenc, setRestockVenc] = useState('');

  const tiposDisponibles = useMemo(() => {
    const set = new Set<string>();
    itemsList.forEach((i) => {
      if (i.tipo) set.add(i.tipo);
    });
    return Array.from(set).sort();
  }, [itemsList]);

  const stats = useMemo(() => {
    let unidadesTotales = 0;
    let stockBajo = 0;
    let sinStock = 0;
    let vencidos = 0;
    let porVencer = 0;

    itemsList.forEach((i) => {
      unidadesTotales += Number(i.stockDisponible || 0);
      if ((i.stockDisponible || 0) <= 0) sinStock++;
      else if (i.stockMinimo !== undefined && i.stockDisponible <= i.stockMinimo) stockBajo++;

      const exp = getExpirationStatus(i.fechaVencimiento);
      if (exp.status === 'vencido') vencidos++;
      else if (exp.status === 'proximo') porVencer++;
    });

    return {
      totalItems: itemsList.length,
      unidadesTotales,
      stockBajo,
      sinStock,
      vencidos,
      porVencer,
    };
  }, [itemsList]);

  const filteredItems = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return itemsList
      .filter((item) => {
        const matchSearch =
          !term ||
          item.elemento.toLowerCase().includes(term) ||
          item.tipo.toLowerCase().includes(term) ||
          (item.talla || '').toLowerCase().includes(term) ||
          (item.variante || '').toLowerCase().includes(term) ||
          (item.codigo || '').toLowerCase().includes(term) ||
          (item.lote || '').toLowerCase().includes(term) ||
          (item.ubicacionDeposito || '').toLowerCase().includes(term);

        const matchTipo = filtroTipo === 'todos' || item.tipo === filtroTipo;

        const isOut = (item.stockDisponible || 0) <= 0;
        const isLow =
          !isOut && item.stockMinimo !== undefined && item.stockDisponible <= item.stockMinimo;
        const matchStock =
          filtroEstadoStock === 'todos' ||
          (filtroEstadoStock === 'disponible' && !isOut) ||
          (filtroEstadoStock === 'bajo' && isLow) ||
          (filtroEstadoStock === 'agotado' && isOut);

        const exp = getExpirationStatus(item.fechaVencimiento);
        const matchExp =
          filtroVencimiento === 'todos' ||
          (filtroVencimiento === 'vencido' && exp.status === 'vencido') ||
          (filtroVencimiento === 'proximo' && exp.status === 'proximo') ||
          (filtroVencimiento === 'vigente' && exp.status === 'vigente') ||
          (filtroVencimiento === 'sin-fecha' && exp.status === 'sin-fecha');

        return matchSearch && matchTipo && matchStock && matchExp;
      })
      .sort((a, b) => a.elemento.localeCompare(b.elemento));
  }, [itemsList, searchTerm, filtroTipo, filtroEstadoStock, filtroVencimiento]);

  const pagination = usePagination(filteredItems, 20);

  const handleOpenRestock = (item: ElementoDisponible) => {
    setRestockTarget(item);
    setRestockQty('1');
    setRestockLote(item.lote || '');
    setRestockVenc(item.fechaVencimiento || '');
  };

  const handleConfirmRestock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockTarget) return;
    const qty = Number(restockQty);
    if (!Number.isFinite(qty) || qty <= 0) return;

    await onSaveItem({
      ...restockTarget,
      stockDisponible: Number(restockTarget.stockDisponible || 0) + qty,
      stockTotalIngresado: Number(restockTarget.stockTotalIngresado || 0) + qty,
      lote: restockLote.trim() || restockTarget.lote,
      fechaVencimiento: restockVenc || restockTarget.fechaVencimiento,
      updatedAt: new Date().toISOString(),
    });
    setRestockTarget(null);
  };

  const handleExportCsv = () => {
    const headers = [
      'Código',
      'Categoría',
      'Elemento',
      'Talla',
      'Variante',
      'Presentación',
      'Lote',
      'Stock Disponible',
      'Unidad',
      'Stock Mínimo',
      'Vencimiento',
      'Ubicación Depósito',
      'Proveedor / Origen',
    ];
    const rows = filteredItems.map((i) => [
      i.codigo || '',
      i.tipo,
      i.elemento,
      i.talla || '',
      i.variante || '',
      i.marcaPresentacion || '',
      i.lote || '',
      String(i.stockDisponible),
      i.unidad,
      i.stockMinimo !== undefined ? String(i.stockMinimo) : '',
      formatFecha(i.fechaVencimiento),
      i.ubicacionDeposito || '',
      i.proveedorOrigen || '',
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';'))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Elementos_Disponibles_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportPdf = () => {
    requestPdfExport({
      title: 'Elementos Disponibles en Stock',
      fileName: `Elementos_Disponibles_${new Date().toISOString().slice(0, 10)}.pdf`,
      defaultOrientation: 'landscape',
      defaultPaperSize: 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(
          resolveJsPdfOrientation(opts.orientation),
          'mm',
          resolveJsPdfFormat(opts.paperSize)
        );
        const startY = drawPoliceHeader(
          doc,
          config,
          'ELEMENTOS DISPONIBLES EN STOCK'
        );
        doc.setFontSize(8.5);
        doc.setTextColor(71, 85, 105);
        doc.text(
          `Total ítems: ${filteredItems.length}  |  Fecha: ${new Date().toLocaleDateString('es-AR')}`,
          14,
          startY + 1
        );
        autoTable(doc, {
          startY: startY + 5,
          head: [['Categoría', 'Elemento / Talla / Variante', 'Lote', 'Disponible', 'Unidad', 'Mín.', 'Vencimiento', 'Ubicación']],
          body: filteredItems.map((i) => [
            i.tipo,
            [
              i.elemento,
              i.talla ? `Talle: ${i.talla}` : '',
              i.variante || '',
              i.marcaPresentacion ? `(${i.marcaPresentacion})` : '',
            ]
              .filter(Boolean)
              .join(' '),
            i.lote || '—',
            String(i.stockDisponible),
            i.unidad,
            i.stockMinimo !== undefined ? String(i.stockMinimo) : '—',
            formatFecha(i.fechaVencimiento),
            i.ubicacionDeposito || '—',
          ]),
          styles: { fontSize: 8, cellPadding: 2 },
          headStyles: { fillColor: [15, 23, 42] },
        });
        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-bold text-slate-900 tracking-tight truncate">
              Elementos Disponibles y Stock
            </h1>
            <p className="text-xs text-slate-500">
              Control de stock, lotes y vencimientos conectado automáticamente con Entrega de Elementos.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 px-3 py-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5 text-blue-700" />
            <span>PDF</span>
          </button>
          {crud.canCreate && (
            <button
              type="button"
              onClick={() => {
                setEditingItem(null);
                setIsModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Nuevo Elemento</span>
            </button>
          )}
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
            Tipos de Elementos
          </span>
          <span className="text-2xl font-bold text-slate-900 font-mono tabular-nums mt-1 block">
            {stats.totalItems}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
            Unidades Disponibles
          </span>
          <span className="text-2xl font-bold text-emerald-700 font-mono tabular-nums mt-1 block">
            {stats.unidadesTotales}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
            Stock Bajo / Agotado
          </span>
          <span className="text-2xl font-bold text-amber-700 font-mono tabular-nums mt-1 block">
            {stats.stockBajo + stats.sinStock}
          </span>
          <span className="text-[11px] text-slate-500">
            {stats.sinStock} agotado(s) • {stats.stockBajo} bajo(s)
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide block">
            Alertas de Vencimiento
          </span>
          <span className="text-2xl font-bold text-rose-700 font-mono tabular-nums mt-1 block">
            {stats.vencidos + stats.porVencer}
          </span>
          <span className="text-[11px] text-slate-500">
            {stats.vencidos} vencido(s) • {stats.porVencer} por vencer
          </span>
        </div>
      </div>

      {/* Filtros */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar elemento, código, lote..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:ring-2 focus:ring-emerald-600"
          />
        </div>

        <SearchableSelect
          size="sm"
          value={filtroTipo}
          onChange={setFiltroTipo}
          options={[
            { value: 'todos', label: 'Todas las categorías' },
            ...tiposDisponibles.map((t) => ({ value: t, label: t })),
          ]}
          allowCustom={false}
        />

        <SearchableSelect
          size="sm"
          value={filtroEstadoStock}
          onChange={setFiltroEstadoStock}
          options={[
            { value: 'todos', label: 'Todo estado de stock' },
            { value: 'disponible', label: 'Con stock disponible' },
            { value: 'bajo', label: 'Stock bajo (reposición)' },
            { value: 'agotado', label: 'Sin stock (agotado)' },
          ]}
          allowCustom={false}
        />

        <SearchableSelect
          size="sm"
          value={filtroVencimiento}
          onChange={setFiltroVencimiento}
          options={[
            { value: 'todos', label: 'Todos los vencimientos' },
            { value: 'vencido', label: 'Vencidos' },
            { value: 'proximo', label: 'Próximos a vencer (≤30 d.)' },
            { value: 'vigente', label: 'Vigentes' },
            { value: 'sin-fecha', label: 'Sin vencimiento' },
          ]}
          allowCustom={false}
        />
      </div>

      {/* Tabla */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase text-[10px] tracking-wider">
              <tr>
                <th className="py-3 px-4 font-bold">Elemento / Categoría</th>
                <th className="py-3 px-3 font-bold">Lote / Código</th>
                <th className="py-3 px-3 font-bold text-right">Stock Disponible</th>
                <th className="py-3 px-3 font-bold">Vencimiento</th>
                <th className="py-3 px-3 font-bold">Ubicación</th>
                <th className="py-3 px-4 font-bold text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pagination.paginatedItems.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-slate-500">
                    No hay elementos cargados en stock con los filtros actuales.
                  </td>
                </tr>
              ) : (
                pagination.paginatedItems.map((item) => {
                  const isOut = (item.stockDisponible || 0) <= 0;
                  const isLow =
                    !isOut &&
                    item.stockMinimo !== undefined &&
                    item.stockDisponible <= item.stockMinimo;
                  const exp = getExpirationStatus(item.fechaVencimiento);

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                          <span>{item.elemento}</span>
                          {item.talla && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-slate-100 border border-slate-200 text-slate-700">
                              Talle {item.talla}
                            </span>
                          )}
                          {item.variante && (
                            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800">
                              {item.variante}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {item.tipo}
                          {item.marcaPresentacion ? ` • ${item.marcaPresentacion}` : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                        <div>{item.lote || '—'}</div>
                        {item.codigo && <div className="text-slate-400">{item.codigo}</div>}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`font-mono font-bold text-sm tabular-nums ${
                            isOut
                              ? 'text-rose-700'
                              : isLow
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {item.stockDisponible}
                        </span>
                        <span className="text-[11px] text-slate-500 ml-1">{item.unidad}</span>
                        {(isOut || isLow) && (
                          <div className="text-[10px] font-semibold flex items-center justify-end gap-1 mt-0.5 text-amber-700">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{isOut ? 'Agotado' : `Mín: ${item.stockMinimo}`}</span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3">
                        {item.fechaVencimiento ? (
                          <div>
                            <div className="font-mono text-[11px] text-slate-800 flex items-center gap-1">
                              <Calendar className="w-3 h-3 text-slate-400" />
                              <span>{formatFecha(item.fechaVencimiento)}</span>
                            </div>
                            <span
                              className={`text-[10px] font-bold ${
                                exp.status === 'vencido'
                                  ? 'text-rose-700'
                                  : exp.status === 'proximo'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {exp.label}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-[11px]">No aplica</span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-[11px] text-slate-600">
                        {item.ubicacionDeposito ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                            <span>{item.ubicacionDeposito}</span>
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          {onEntregarElemento && !isOut && (
                            <button
                              type="button"
                              onClick={() => onEntregarElemento(item)}
                              className="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-md font-semibold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              title="Registrar entrega descontando de este stock"
                            >
                              <PackagePlus className="w-3.5 h-3.5" />
                              <span>Entregar</span>
                            </button>
                          )}
                          {crud.canEdit && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenRestock(item)}
                                className="p-1.5 text-emerald-700 hover:bg-emerald-50 rounded-md cursor-pointer"
                                title="Ingresar más stock"
                              >
                                <ArrowUpCircle className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingItem(item);
                                  setIsModalOpen(true);
                                }}
                                className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-md cursor-pointer"
                                title="Editar elemento"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                          {crud.canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 text-rose-700 hover:bg-rose-50 rounded-md cursor-pointer"
                              title="Eliminar elemento"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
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

        <div className="p-3 border-t border-slate-200">
          <PaginationBar
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            onPageChange={pagination.setCurrentPage}
            onPageSizeChange={pagination.setPageSize}
          />
        </div>
      </div>

      {/* Modal Alta/Edición */}
      <ElementoDisponibleModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        itemToEdit={editingItem}
        config={config}
        delegacionesList={delegacionesList}
        activeDelegacionId={activeDelegacionId}
        onSave={onSaveItem}
        onSaveConfig={onSaveConfig}
      />

      {/* Modal Ingreso Rápido de Stock */}
      {restockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70">
          <form
            onSubmit={handleConfirmRestock}
            className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="bg-emerald-800 text-white px-5 py-3.5 flex items-center justify-between">
              <div className="font-bold text-sm flex items-center gap-2">
                <ArrowUpCircle className="w-4 h-4" />
                <span>Ingresar Stock</span>
              </div>
              <button
                type="button"
                onClick={() => setRestockTarget(null)}
                className="p-1 hover:bg-emerald-700 rounded cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                <div className="font-bold text-slate-900">{restockTarget.elemento}</div>
                <div className="text-slate-500">
                  Stock actual:{' '}
                  <strong className="font-mono text-emerald-700">
                    {restockTarget.stockDisponible} {restockTarget.unidad}
                  </strong>
                </div>
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Cantidad a sumar ({restockTarget.unidad}) *
                </label>
                <input
                  type="number"
                  min={1}
                  step="any"
                  required
                  value={restockQty}
                  onChange={(e) => setRestockQty(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono font-bold text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Lote (opcional)</label>
                  <input
                    type="text"
                    value={restockLote}
                    onChange={(e) => setRestockLote(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Vencimiento</label>
                  <input
                    type="date"
                    value={restockVenc}
                    onChange={(e) => setRestockVenc(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRestockTarget(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg font-semibold text-slate-700 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold cursor-pointer"
                >
                  Sumar al Stock
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Confirmar eliminación */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Eliminar Elemento de Stock"
        message={`¿Confirma eliminar "${deleteTarget?.elemento || ''}" del inventario de elementos disponibles?`}
        confirmLabel="Eliminar"
        isDestructive={true}
        onConfirm={() => {
          if (deleteTarget) onDeleteItem(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
};
