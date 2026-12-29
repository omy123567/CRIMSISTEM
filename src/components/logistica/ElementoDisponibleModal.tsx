import React, { useState, useEffect } from 'react';
import { X, Boxes, Save, Calendar, MapPin, Package } from 'lucide-react';
import {
  ConfiguracionSistema,
  DelegacionPolicial,
  ElementoDisponible,
} from '../../types/police';
import {
  TIPOS_ELEMENTO_ENTREGA_DEFAULT,
  ELEMENTOS_SUGERIDOS_ENTREGA,
  UNIDADES_ENTREGA_DEFAULT,
} from '../../utils/entregasUtils';
import { SearchableSelect } from '../common/SearchableSelect';

interface ElementoDisponibleModalProps {
  isOpen: boolean;
  onClose: () => void;
  itemToEdit?: ElementoDisponible | null;
  config: ConfiguracionSistema;
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  onSave: (item: ElementoDisponible) => Promise<void> | void;
}

export const ElementoDisponibleModal: React.FC<ElementoDisponibleModalProps> = ({
  isOpen,
  onClose,
  itemToEdit,
  config,
  delegacionesList,
  activeDelegacionId,
  onSave,
}) => {
  const tiposOptions = (
    config.tiposElementosCatalogo?.length
      ? config.tiposElementosCatalogo
      : TIPOS_ELEMENTO_ENTREGA_DEFAULT
  ).map((t) => ({ value: t, label: t }));

  const elementosOptions = (
    config.elementosEntregaCatalogo?.length
      ? config.elementosEntregaCatalogo
      : ELEMENTOS_SUGERIDOS_ENTREGA
  ).map((e) => ({ value: e, label: e }));

  const unidadesOptions = (
    config.unidadesMedidaCatalogo?.length
      ? config.unidadesMedidaCatalogo
      : UNIDADES_ENTREGA_DEFAULT
  ).map((u) => ({ value: u, label: u }));

  const [codigo, setCodigo] = useState('');
  const [tipo, setTipo] = useState('');
  const [elemento, setElemento] = useState('');
  const [marcaPresentacion, setMarcaPresentacion] = useState('');
  const [lote, setLote] = useState('');
  const [stockDisponible, setStockDisponible] = useState('0');
  const [stockTotalIngresado, setStockTotalIngresado] = useState('0');
  const [unidad, setUnidad] = useState('Unidades');
  const [stockMinimo, setStockMinimo] = useState('');
  const [fechaIngreso, setFechaIngreso] = useState(new Date().toISOString().slice(0, 10));
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [ubicacionDeposito, setUbicacionDeposito] = useState('');
  const [proveedorOrigen, setProveedorOrigen] = useState('');
  const [observaciones, setObservaciones] = useState('');
  const [delegacionId, setDelegacionId] = useState(activeDelegacionId);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (itemToEdit) {
      setCodigo(itemToEdit.codigo || '');
      setTipo(itemToEdit.tipo || '');
      setElemento(itemToEdit.elemento || '');
      setMarcaPresentacion(itemToEdit.marcaPresentacion || '');
      setLote(itemToEdit.lote || '');
      setStockDisponible(String(itemToEdit.stockDisponible ?? 0));
      setStockTotalIngresado(String(itemToEdit.stockTotalIngresado ?? itemToEdit.stockDisponible ?? 0));
      setUnidad(itemToEdit.unidad || 'Unidades');
      setStockMinimo(itemToEdit.stockMinimo !== undefined ? String(itemToEdit.stockMinimo) : '');
      setFechaIngreso(itemToEdit.fechaIngreso || new Date().toISOString().slice(0, 10));
      setFechaVencimiento(itemToEdit.fechaVencimiento || '');
      setUbicacionDeposito(itemToEdit.ubicacionDeposito || '');
      setProveedorOrigen(itemToEdit.proveedorOrigen || '');
      setObservaciones(itemToEdit.observaciones || '');
      setDelegacionId(itemToEdit.delegacionId || activeDelegacionId);
    } else {
      setCodigo('');
      setTipo(tiposOptions[0]?.value || 'Descartables / Bioseguridad');
      setElemento('');
      setMarcaPresentacion('');
      setLote('');
      setStockDisponible('1');
      setStockTotalIngresado('1');
      setUnidad(unidadesOptions[0]?.value || 'Unidades');
      setStockMinimo('5');
      setFechaIngreso(new Date().toISOString().slice(0, 10));
      setFechaVencimiento('');
      setUbicacionDeposito('');
      setProveedorOrigen('');
      setObservaciones('');
      setDelegacionId(
        activeDelegacionId && activeDelegacionId !== 'todas'
          ? activeDelegacionId
          : delegacionesList[0]?.id || 'del-laguna-blanca'
      );
    }
    setError(null);
  }, [isOpen, itemToEdit, activeDelegacionId]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!elemento.trim()) {
      setError('Debe indicar el nombre del elemento o insumo.');
      return;
    }
    const disp = Math.max(0, Number(stockDisponible) || 0);
    const total = itemToEdit
      ? Math.max(disp, Number(stockTotalIngresado) || disp)
      : disp;
    const min = stockMinimo.trim() ? Math.max(0, Number(stockMinimo) || 0) : undefined;
    const del = delegacionesList.find((d) => d.id === delegacionId);
    const now = new Date().toISOString();

    await onSave({
      id: itemToEdit?.id || `eldisp-${Date.now()}`,
      codigo: codigo.trim() || undefined,
      tipo: tipo.trim() || 'Insumos Generales',
      elemento: elemento.trim(),
      marcaPresentacion: marcaPresentacion.trim() || undefined,
      lote: lote.trim() || undefined,
      stockTotalIngresado: total,
      stockDisponible: disp,
      unidad: unidad.trim() || 'Unidades',
      stockMinimo: min,
      fechaIngreso: fechaIngreso || undefined,
      fechaVencimiento: fechaVencimiento || undefined,
      ubicacionDeposito: ubicacionDeposito.trim() || undefined,
      proveedorOrigen: proveedorOrigen.trim() || undefined,
      observaciones: observaciones.trim() || undefined,
      delegacionId,
      delegacionNombre: del?.nombre,
      createdAt: itemToEdit?.createdAt || now,
      updatedAt: now,
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-emerald-700 rounded-xl text-white">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                {itemToEdit ? 'Editar Elemento en Stock' : 'Nuevo Elemento Disponible en Stock'}
              </h2>
              <p className="text-xs text-slate-300">
                Discrimine cantidades, unidad, lote, ubicación y vencimiento si corresponde.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-800 font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Categoría / Tipo *</label>
              <SearchableSelect
                value={tipo}
                onChange={setTipo}
                options={tiposOptions}
                placeholder="Buscar o escribir tipo..."
                allowCustom={true}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Elemento / Insumo *</label>
              <SearchableSelect
                value={elemento}
                onChange={setElemento}
                options={elementosOptions}
                placeholder="Buscar o escribir elemento..."
                allowCustom={true}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Marca / Presentación</label>
              <input
                type="text"
                value={marcaPresentacion}
                onChange={(e) => setMarcaPresentacion(e.target.value)}
                placeholder="Ej. Caja x 100 un., Bidón 5 L"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg focus:bg-white focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Código</label>
                <input
                  type="text"
                  value={codigo}
                  onChange={(e) => setCodigo(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono focus:bg-white"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Lote</label>
                <input
                  type="text"
                  value={lote}
                  onChange={(e) => setLote(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono focus:bg-white"
                />
              </div>
            </div>
          </div>

          {/* Stock y Unidad */}
          <div className="p-3.5 bg-emerald-50/60 border border-emerald-200 rounded-xl grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-emerald-950 mb-1 flex items-center gap-1">
                <Package className="w-3.5 h-3.5" />
                <span>Stock Disponible *</span>
              </label>
              <input
                type="number"
                min={0}
                step="any"
                required
                value={stockDisponible}
                onChange={(e) => setStockDisponible(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg font-mono font-bold text-slate-900"
              />
            </div>

            <div>
              <label className="block font-bold text-emerald-950 mb-1">Unidad de Medida *</label>
              <SearchableSelect
                value={unidad}
                onChange={setUnidad}
                options={unidadesOptions}
                placeholder="Unidad..."
                allowCustom={true}
              />
            </div>

            <div>
              <label className="block font-bold text-emerald-950 mb-1">Stock Mínimo (Alerta)</label>
              <input
                type="number"
                min={0}
                step="any"
                value={stockMinimo}
                onChange={(e) => setStockMinimo(e.target.value)}
                placeholder="Ej. 5"
                className="w-full px-3 py-2 bg-white border border-emerald-300 rounded-lg font-mono text-slate-900"
              />
            </div>
          </div>

          {/* Fechas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-500" />
                <span>Fecha de Ingreso</span>
              </label>
              <input
                type="date"
                value={fechaIngreso}
                onChange={(e) => setFechaIngreso(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-600" />
                <span>Fecha de Vencimiento (si corresponde)</span>
              </label>
              <input
                type="date"
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono"
              />
            </div>
          </div>

          {/* Ubicación, Proveedor y Delegación */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-500" />
                <span>Ubicación en Depósito</span>
              </label>
              <input
                type="text"
                value={ubicacionDeposito}
                onChange={(e) => setUbicacionDeposito(e.target.value)}
                placeholder="Ej. Estante B2 - Depósito Central"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Proveedor / Origen</label>
              <input
                type="text"
                value={proveedorOrigen}
                onChange={(e) => setProveedorOrigen(e.target.value)}
                placeholder="Ej. Dirección Logística, Compra directa"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
              />
            </div>

            {delegacionesList.length > 1 && (
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">Delegación / Depósito</label>
                <SearchableSelect
                  value={delegacionId}
                  onChange={setDelegacionId}
                  options={delegacionesList.map((d) => ({
                    value: d.id,
                    label: `${d.siglas} — ${d.nombre}`,
                  }))}
                  allowCustom={false}
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Observaciones</label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Condiciones de conservación, detalle del lote, etc."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg resize-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 text-slate-700 hover:bg-slate-100 rounded-lg font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{itemToEdit ? 'Guardar Cambios' : 'Registrar en Stock'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
