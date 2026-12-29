import React, { useState, useEffect, useMemo } from 'react';
import {
  EntregaElemento,
  DestinoTipoEntrega,
  EstadoEntregaElemento,
  Personal,
  DelegacionPolicial,
  ElementoDisponible,
} from '../../types/police';
import {
  PackagePlus,
  X,
  Calendar,
  Clock,
  Building2,
  UserCheck,
  FileText,
  AlertCircle,
  CheckCircle2,
  Plus,
  Package,
} from 'lucide-react';
import { formatFechaDDMMAAAA } from '../charlas/CharlaModal';
import {
  TIPOS_ELEMENTO_ENTREGA_DEFAULT,
  OFICINAS_CENTRAL_SUGERIDAS,
  UNIDADES_ENTREGA_DEFAULT,
  getElementosDeCategoria,
} from '../../utils/entregasUtils';
import { SearchableSelect } from '../common/SearchableSelect';

interface EntregaElementoModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (item: EntregaElemento) => Promise<void> | void;
  editingItem: EntregaElemento | null;
  personalList: Personal[];
  delegacionesList: DelegacionPolicial[];
  tiposCatalogo?: string[];
  elementosCatalogo?: string[];
  elementosPorCategoriaCatalogo?: Record<string, string[]>;
  oficinasCatalogo?: string[];
  unidadesCatalogo?: string[];
  onAddTipo?: (tipo: string) => Promise<void> | void;
  onAddElemento?: (elemento: string, tipo?: string) => Promise<void> | void;
  onAddOficina?: (oficina: string) => Promise<void> | void;
  onAddUnidad?: (unidad: string) => Promise<void> | void;
  activeDelegacionId: string;
  activeDelegacionNombre?: string;
  currentUsername?: string;
  elementosDisponiblesList?: ElementoDisponible[];
  preselectedStockItem?: ElementoDisponible | null;
}

const ESTADOS_ENTREGA: EstadoEntregaElemento[] = [
  'Entregado',
  'Recibido Conforme',
  'Pendiente',
];

export const EntregaElementoModal: React.FC<EntregaElementoModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  personalList,
  delegacionesList,
  tiposCatalogo = [],
  elementosCatalogo = [],
  elementosPorCategoriaCatalogo,
  oficinasCatalogo = [],
  unidadesCatalogo = [],
  onAddTipo,
  onAddElemento,
  onAddOficina,
  onAddUnidad,
  activeDelegacionId,
  activeDelegacionNombre,
  currentUsername,
  elementosDisponiblesList = [],
  preselectedStockItem = null,
}) => {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentHHmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

  const [fecha, setFecha] = useState(todayIso);
  const [hora, setHora] = useState(currentHHmm);
  const [tipo, setTipo] = useState(TIPOS_ELEMENTO_ENTREGA_DEFAULT[0]);
  const [showNuevoTipo, setShowNuevoTipo] = useState(false);
  const [nuevoTipoInput, setNuevoTipoInput] = useState('');
  const [elemento, setElemento] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [unidad, setUnidad] = useState('Cajas');

  const [destinoTipo, setDestinoTipo] = useState<DestinoTipoEntrega>('Delegación Policial');
  const [destinoDelegacionId, setDestinoDelegacionId] = useState('');
  const [destinoOficina, setDestinoOficina] = useState('');

  const [personalRecibeId, setPersonalRecibeId] = useState('');
  const [personalRecibeJerarquia, setPersonalRecibeJerarquia] = useState('');
  const [personalRecibeNombre, setPersonalRecibeNombre] = useState('');
  const [personalRecibeDni, setPersonalRecibeDni] = useState('');

  const [personalEntregaNombre, setPersonalEntregaNombre] = useState('');
  const [nroRemito, setNroRemito] = useState('');
  const [estadoEntrega, setEstadoEntrega] = useState<string>('Entregado');
  const [observaciones, setObservaciones] = useState('');
  const [elementoDisponibleId, setElementoDisponibleId] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const tiposDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    [...TIPOS_ELEMENTO_ENTREGA_DEFAULT, ...tiposCatalogo, tipo].forEach((t) => {
      const clean = String(t || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values());
  }, [tiposCatalogo, tipo]);

  const elementosDisponibles = useMemo(() => {
    const porCat = getElementosDeCategoria(
      {
        tiposElementosCatalogo: tiposCatalogo,
        elementosPorCategoriaCatalogo,
        elementosEntregaCatalogo: elementosCatalogo,
      },
      tipo
    );
    const map = new Map<string, string>();
    [...porCat, elemento].forEach((el) => {
      const clean = String(el || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values());
  }, [tiposCatalogo, elementosPorCategoriaCatalogo, elementosCatalogo, tipo, elemento]);

  const oficinasDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    [...OFICINAS_CENTRAL_SUGERIDAS, ...oficinasCatalogo, destinoOficina].forEach((of) => {
      const clean = String(of || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values());
  }, [oficinasCatalogo, destinoOficina]);

  const unidadesDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    [...UNIDADES_ENTREGA_DEFAULT, ...unidadesCatalogo, unidad].forEach((u) => {
      const clean = String(u || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values());
  }, [unidadesCatalogo, unidad]);

  const personalFiltradoPorDestino = useMemo(() => {
    if (destinoTipo === 'Delegación Policial' && destinoDelegacionId) {
      const deDelegacion = personalList.filter((p) => p.delegacionId === destinoDelegacionId);
      if (deDelegacion.length > 0) return deDelegacion;
    }
    if (destinoTipo === 'Oficina / Sección Interna') {
      const deOrigen = personalList.filter((p) => p.delegacionId === activeDelegacionId);
      if (deOrigen.length > 0) return deOrigen;
    }
    return personalList;
  }, [personalList, destinoTipo, destinoDelegacionId, activeDelegacionId]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowNuevoTipo(false);
    setNuevoTipoInput('');

    if (editingItem) {
      setFecha(editingItem.fecha || todayIso);
      setHora(editingItem.hora || currentHHmm);
      setTipo(editingItem.tipo || TIPOS_ELEMENTO_ENTREGA_DEFAULT[0]);
      setElemento(editingItem.elemento || '');
      setCantidad(String(editingItem.cantidad ?? 1));
      setUnidad(editingItem.unidad || 'Unidades');
      setDestinoTipo(editingItem.destinoTipo || 'Delegación Policial');
      setDestinoDelegacionId(editingItem.destinoDelegacionId || '');
      setDestinoOficina(editingItem.destinoOficina || '');
      setPersonalRecibeId(editingItem.personalRecibeId || '');
      setPersonalRecibeJerarquia(editingItem.personalRecibeJerarquia || '');
      setPersonalRecibeNombre(editingItem.personalRecibeNombre || '');
      setPersonalRecibeDni(editingItem.personalRecibeDni || '');
      setPersonalEntregaNombre(editingItem.personalEntregaNombre || currentUsername || '');
      setNroRemito(editingItem.nroRemito || '');
      setEstadoEntrega(editingItem.estadoEntrega || 'Entregado');
      setObservaciones(editingItem.observaciones || '');
      setElementoDisponibleId(editingItem.elementoDisponibleId || '');
    } else {
      const d = new Date();
      setFecha(d.toISOString().slice(0, 10));
      setHora(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
      setTipo(preselectedStockItem?.tipo || TIPOS_ELEMENTO_ENTREGA_DEFAULT[0]);
      setElemento(preselectedStockItem?.elemento || '');
      setCantidad('1');
      setUnidad(preselectedStockItem?.unidad || 'Cajas');
      setElementoDisponibleId(preselectedStockItem?.id || '');
      setDestinoTipo('Delegación Policial');
      const firstOtherDel =
        delegacionesList.find((del) => del.id !== activeDelegacionId && del.activo !== false) ||
        delegacionesList[0];
      setDestinoDelegacionId(firstOtherDel?.id || '');
      setDestinoOficina('');
      setPersonalRecibeId('');
      setPersonalRecibeJerarquia('');
      setPersonalRecibeNombre('');
      setPersonalRecibeDni('');
      setPersonalEntregaNombre(currentUsername || '');
      setNroRemito('');
      setEstadoEntrega('Entregado');
      setObservaciones('');
    }
  }, [isOpen, editingItem, activeDelegacionId, delegacionesList, currentUsername, preselectedStockItem]);

  if (!isOpen) return null;

  const handleAgregarTipoPersonalizado = async () => {
    const clean = nuevoTipoInput.trim();
    if (!clean) return;
    setTipo(clean);
    if (onAddTipo) {
      await onAddTipo(clean);
    }
    setNuevoTipoInput('');
    setShowNuevoTipo(false);
  };

  const handleSelectPersonalRecibe = (pid: string) => {
    setPersonalRecibeId(pid);
    if (!pid) return;
    const found = personalList.find((p) => p.id === pid);
    if (found) {
      setPersonalRecibeJerarquia(found.jerarquia || '');
      setPersonalRecibeNombre(found.apellidoYNombre || '');
      setPersonalRecibeDni(found.dni || '');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fecha.trim()) {
      setError('Debe indicar la fecha de entrega.');
      return;
    }
    if (!hora.trim()) {
      setError('Debe indicar la hora de entrega.');
      return;
    }
    if (!tipo.trim()) {
      setError('Debe seleccionar o ingresar el tipo de elemento.');
      return;
    }
    if (!elemento.trim()) {
      setError('Debe indicar el elemento entregado (ej: Guantes, Alcohol, Discos CD/DVD).');
      return;
    }

    const parsedCant = Number(cantidad.replace(',', '.'));
    if (!Number.isFinite(parsedCant) || parsedCant <= 0) {
      setError('La cantidad debe ser un número mayor a cero.');
      return;
    }

    if (destinoTipo === 'Delegación Policial' && !destinoDelegacionId) {
      setError('Debe seleccionar la Delegación policial destinataria.');
      return;
    }
    if (destinoTipo === 'Oficina / Sección Interna' && !destinoOficina.trim()) {
      setError('Debe indicar la Oficina o Sección interna destinataria.');
      return;
    }
    if (!personalRecibeNombre.trim()) {
      setError('Debe indicar el Personal que recibe el elemento.');
      return;
    }

    setIsSaving(true);
    try {
      const cleanTipo = tipo.trim();
      if (
        onAddTipo &&
        cleanTipo &&
        !tiposDisponibles.some((t) => t.toLowerCase() === cleanTipo.toLowerCase())
      ) {
        await onAddTipo(cleanTipo);
      }

      const targetDel = delegacionesList.find((d) => d.id === destinoDelegacionId);
      const nowIso = new Date().toISOString();

      const record: EntregaElemento = {
        id: editingItem?.id || `ent-${Date.now()}`,
        fecha,
        hora,
        tipo: cleanTipo,
        elemento: elemento.trim(),
        cantidad: parsedCant,
        unidad: unidad.trim() || 'Unidades',
        destinoTipo,
        destinoDelegacionId:
          destinoTipo === 'Delegación Policial' ? destinoDelegacionId : activeDelegacionId,
        destinoDelegacionNombre:
          destinoTipo === 'Delegación Policial'
            ? targetDel?.nombre || 'Delegación Destinataria'
            : activeDelegacionNombre || 'Dirección General / Delegación Central',
        destinoOficina:
          destinoTipo === 'Oficina / Sección Interna' ? destinoOficina.trim() : undefined,
        personalRecibeId: personalRecibeId || undefined,
        personalRecibeNombre: personalRecibeNombre.trim(),
        personalRecibeJerarquia: personalRecibeJerarquia.trim() || undefined,
        personalRecibeDni: personalRecibeDni.trim() || undefined,
        personalEntregaNombre: personalEntregaNombre.trim() || currentUsername || undefined,
        nroRemito: nroRemito.trim() || undefined,
        estadoEntrega: estadoEntrega || 'Entregado',
        observaciones: observaciones.trim() || undefined,
        elementoDisponibleId: elementoDisponibleId || undefined,
        cantidadDescontadaStock: elementoDisponibleId ? parsedCant : undefined,
        delegacionId: editingItem?.delegacionId || activeDelegacionId,
        delegacionOrigenNombre: editingItem?.delegacionOrigenNombre || activeDelegacionNombre,
        creadoPorUsuario: editingItem?.creadoPorUsuario || currentUsername,
        createdAt: editingItem?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await onSave(record);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'No se pudo guardar el registro de entrega de elementos.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-300 shrink-0">
              <PackagePlus className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight truncate">
                {editingItem ? 'Editar Entrega de Elementos' : 'Registrar Entrega de Elementos'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Origen emisor: {activeDelegacionNombre || 'Dirección General'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 overflow-y-auto text-xs flex-1">
          {error && (
            <div className="bg-rose-50 border border-rose-200 text-rose-800 px-3.5 py-2.5 rounded-xl flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
              <span>{error}</span>
            </div>
          )}

          {/* Vínculo opcional con Elementos Disponibles (descuenta stock automáticamente) */}
          {elementosDisponiblesList.length > 0 && (() => {
            const selectedStock = elementosDisponiblesList.find((s) => s.id === elementoDisponibleId);
            const qtyNum = Number(cantidad.replace(',', '.')) || 0;
            const prevSame =
              editingItem && editingItem.elementoDisponibleId === elementoDisponibleId
                ? Number(editingItem.cantidadDescontadaStock ?? editingItem.cantidad ?? 0)
                : 0;
            const maxAllowed = selectedStock ? Number(selectedStock.stockDisponible || 0) + prevSame : 0;
            const exceedsStock = Boolean(selectedStock && qtyNum > maxAllowed);

            return (
              <div className="p-3 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2">
                <label className="block font-bold text-emerald-950 flex items-center gap-1.5">
                  <Package className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Descontar desde Stock Disponible (Opcional)</span>
                </label>
                <SearchableSelect
                  size="sm"
                  value={elementoDisponibleId}
                  onChange={(val) => {
                    setElementoDisponibleId(val);
                    const found = elementosDisponiblesList.find((s) => s.id === val);
                    if (found) {
                      setTipo(found.tipo || tipo);
                      setElemento(found.elemento || '');
                      setUnidad(found.unidad || unidad);
                    }
                  }}
                  options={[
                    { value: '', label: '— Sin descontar de stock (carga manual) —' },
                    ...elementosDisponiblesList.map((s) => ({
                      value: s.id,
                      label: `${s.elemento} • Stock: ${s.stockDisponible} ${s.unidad}${s.fechaVencimiento ? ` • Vence: ${formatFechaDDMMAAAA(s.fechaVencimiento)}` : ''}`,
                    })),
                  ]}
                  allowCustom={false}
                />
                {selectedStock && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span className="text-emerald-900">
                      Disponible actual:{' '}
                      <strong className="font-mono">
                        {selectedStock.stockDisponible} {selectedStock.unidad}
                      </strong>
                      {selectedStock.lote ? ` • Lote ${selectedStock.lote}` : ''}
                    </span>
                    {exceedsStock && (
                      <span className="text-amber-800 font-bold">
                        Atención: la cantidad ({qtyNum}) supera el stock disponible ({maxAllowed}).
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })()}

          {/* Fila 1: Fecha, Hora, Estado, N° Remito */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  Fecha *
                </span>
                {fecha && (
                  <span className="text-[10px] font-mono tabular-nums text-slate-500">
                    {formatFechaDDMMAAAA(fecha)}
                  </span>
                )}
              </label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tabular-nums"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                Hora *
              </label>
              <input
                type="time"
                value={hora}
                onChange={(e) => setHora(e.target.value)}
                required
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tabular-nums"
              />
            </div>

            <div>
              <SearchableSelect
                label="Estado"
                value={estadoEntrega}
                onChange={(val) => setEstadoEntrega(val)}
                options={ESTADOS_ENTREGA}
                placeholder="Buscar estado..."
                allowCustom={false}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">N° Remito / Nota</label>
              <input
                type="text"
                value={nroRemito}
                onChange={(e) => setNroRemito(e.target.value)}
                placeholder="Ej: REM-0045"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
              />
            </div>
          </div>

          {/* Fila 2: Tipo y Elemento + Cantidad / Unidad */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Package className="w-4 h-4 text-amber-700" />
                <span>Detalle del Insumo o Elemento Entregado</span>
              </div>
              <button
                type="button"
                onClick={() => setShowNuevoTipo((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Agregar otro tipo</span>
              </button>
            </div>

            {showNuevoTipo && (
              <div className="flex items-center gap-2 p-2 rounded-lg bg-amber-50 border border-amber-200">
                <input
                  type="text"
                  value={nuevoTipoInput}
                  onChange={(e) => setNuevoTipoInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAgregarTipoPersonalizado();
                    }
                  }}
                  placeholder="Nuevo tipo/rubro (ej: Reactivos Balísticos, Herramientas, Limpieza...)"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="button"
                  onClick={handleAgregarTipoPersonalizado}
                  disabled={!nuevoTipoInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-semibold cursor-pointer whitespace-nowrap"
                >
                  Agregar
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-4">
                <SearchableSelect
                  label="Tipo *"
                  value={tipo}
                  onChange={(val) => {
                    const prev = tipo;
                    setTipo(val);
                    if (val !== prev) {
                      const nextEls = getElementosDeCategoria(
                        {
                          tiposElementosCatalogo: tiposCatalogo,
                          elementosPorCategoriaCatalogo,
                          elementosEntregaCatalogo: elementosCatalogo,
                        },
                        val
                      );
                      if (elemento && !nextEls.includes(elemento)) {
                        setElemento('');
                      }
                    }
                  }}
                  options={tiposDisponibles}
                  placeholder="Buscar o agregar tipo..."
                  allowCustom={true}
                  onAddOption={onAddTipo}
                  addOptionLabel="Guardar tipo en catálogo"
                />
              </div>

              <div className="sm:col-span-4">
                <SearchableSelect
                  label="Elemento *"
                  value={elemento}
                  onChange={(val) => setElemento(val)}
                  options={elementosDisponibles}
                  placeholder="Elegir o agregar elemento..."
                  allowCustom={true}
                  onAddOption={onAddElemento ? (el) => onAddElemento(el, tipo) : undefined}
                  addOptionLabel={`Guardar en "${tipo || 'categoría'}"`}
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Cantidad *</label>
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tabular-nums"
                />
              </div>

              <div className="sm:col-span-2">
                <SearchableSelect
                  label="Unidad *"
                  value={unidad}
                  onChange={(val) => setUnidad(val)}
                  options={unidadesDisponibles}
                  placeholder="Unidad..."
                  allowCustom={true}
                  onAddOption={onAddUnidad}
                  addOptionLabel="Guardar unidad"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {elementosDisponibles.slice(0, 8).map((el) => (
                <button
                  key={el}
                  type="button"
                  onClick={() => setElemento(el)}
                  className={`px-2 py-0.5 rounded border text-[11px] transition-colors cursor-pointer ${
                    elemento === el
                      ? 'bg-amber-100 border-amber-400 text-amber-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {el}
                </button>
              ))}
            </div>
          </div>

          {/* Fila 3: Destino (Delegación u Oficina Interna) */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-700" />
                <span>Destino de la Entrega (Delegación u Oficina Interna) *</span>
              </div>
              <div className="inline-flex rounded-lg border border-slate-300 p-0.5 bg-slate-100">
                <button
                  type="button"
                  onClick={() => setDestinoTipo('Delegación Policial')}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    destinoTipo === 'Delegación Policial'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Delegación Policial
                </button>
                <button
                  type="button"
                  onClick={() => setDestinoTipo('Oficina / Sección Interna')}
                  className={`px-3 py-1 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                    destinoTipo === 'Oficina / Sección Interna'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Oficina (Delegación Central)
                </button>
              </div>
            </div>

            {destinoTipo === 'Delegación Policial' ? (
              <div>
                <SearchableSelect
                  label="Delegación Policial Destinataria *"
                  value={destinoDelegacionId}
                  onChange={(val) => {
                    setDestinoDelegacionId(val);
                    setPersonalRecibeId('');
                  }}
                  options={delegacionesList.map((d) => ({
                    value: d.id,
                    label: `${d.nombre} (${d.siglas})`,
                    sublabel: d.ciudad || d.unidadRegional,
                  }))}
                  placeholder="Buscar delegación destinataria..."
                  allowCustom={false}
                  required
                />
              </div>
            ) : (
              <div className="space-y-2">
                <SearchableSelect
                  label={`Oficina / División / Sección dentro de ${activeDelegacionNombre || 'Delegación Central'} *`}
                  value={destinoOficina}
                  onChange={(val) => setDestinoOficina(val)}
                  options={oficinasDisponibles}
                  placeholder="Buscar o escribir oficina interna..."
                  allowCustom={true}
                  onAddOption={onAddOficina}
                  addOptionLabel="Guardar oficina en catálogo"
                  required
                />
                <div className="flex flex-wrap gap-1">
                  {oficinasDisponibles.slice(0, 7).map((of) => (
                    <button
                      key={of}
                      type="button"
                      onClick={() => setDestinoOficina(of)}
                      className={`px-2 py-0.5 rounded border text-[11px] cursor-pointer ${
                        destinoOficina === of
                          ? 'bg-blue-50 border-blue-400 text-blue-900 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {of}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Fila 4: Personal que Recibe y Personal que Entrega */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <UserCheck className="w-4 h-4 text-emerald-700" />
              <span>Personal que Recibe y Personal que Entrega</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <SearchableSelect
                  label="Seleccionar Personal de Nómina (Opcional)"
                  value={personalRecibeId}
                  onChange={(val) => handleSelectPersonalRecibe(val)}
                  options={personalFiltradoPorDestino.map((p) => ({
                    value: p.id,
                    label: `${p.jerarquia} ${p.apellidoYNombre}`,
                    sublabel: p.dni ? `DNI ${p.dni}` : p.seccionGrupo || '',
                    badge: p.jerarquia,
                  }))}
                  placeholder="Buscar efectivo por apellido, jerarquía o DNI..."
                  allowCustom={false}
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Personal que Entrega (Origen)
                </label>
                <input
                  type="text"
                  value={personalEntregaNombre}
                  onChange={(e) => setPersonalEntregaNombre(e.target.value)}
                  placeholder="Jerarquía y Apellido/Nombre de quien entrega"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Jerarquía (Recibe)</label>
                <input
                  type="text"
                  value={personalRecibeJerarquia}
                  onChange={(e) => setPersonalRecibeJerarquia(e.target.value)}
                  placeholder="Ej: Oficial Inspector"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Apellido y Nombre quien Recibe *
                </label>
                <input
                  type="text"
                  value={personalRecibeNombre}
                  onChange={(e) => setPersonalRecibeNombre(e.target.value)}
                  required
                  placeholder="Apellido y Nombre del receptor"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">DNI / Legajo (Recibe)</label>
                <input
                  type="text"
                  value={personalRecibeDni}
                  onChange={(e) => setPersonalRecibeDni(e.target.value)}
                  placeholder="Opcional"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
                />
              </div>
            </div>
          </div>

          {/* Fila 5: Observaciones */}
          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-slate-500" />
              <span>Observaciones</span>
            </label>
            <textarea
              rows={2}
              value={observaciones}
              onChange={(e) => setObservaciones(e.target.value)}
              placeholder="Detalle de lote, marca, condición de entrega, destino específico o aclaraciones..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Botones */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-950 disabled:opacity-50 text-white font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{isSaving ? 'Guardando...' : editingItem ? 'Guardar Cambios' : 'Registrar Entrega'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
