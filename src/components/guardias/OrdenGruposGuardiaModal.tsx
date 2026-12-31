import React, { useState, useEffect } from 'react';
import { X, ArrowUp, ArrowDown, GripVertical, RotateCcw, CheckCircle2, Users } from 'lucide-react';
import { GrupoPersonal } from '../../types/police';

export const GROUP_ORDER_STORAGE_KEY = 'sispol_guardias_group_order';

export function readStoredGroupOrder(configOrder?: string[]): string[] {
  if (Array.isArray(configOrder) && configOrder.length > 0) {
    return configOrder;
  }
  try {
    const raw = localStorage.getItem(GROUP_ORDER_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.filter((x) => typeof x === 'string');
    }
  } catch {
    // ignore storage errors
  }
  return [];
}

export function persistGroupOrder(order: string[]) {
  try {
    localStorage.setItem(GROUP_ORDER_STORAGE_KEY, JSON.stringify(order));
  } catch {
    // ignore storage errors
  }
}

export function sortGroupNamesByOrder(names: string[], order: string[]): string[] {
  const unique = Array.from(new Set(names.filter(Boolean)));
  if (!order || order.length === 0) return unique;
  const norm = (s: string) => s.trim().toLowerCase();
  const orderMap = new Map<string, number>();
  order.forEach((name, idx) => orderMap.set(norm(name), idx));
  return [...unique].sort((a, b) => {
    const ia = orderMap.has(norm(a)) ? orderMap.get(norm(a))! : Number.MAX_SAFE_INTEGER;
    const ib = orderMap.has(norm(b)) ? orderMap.get(norm(b))! : Number.MAX_SAFE_INTEGER;
    if (ia !== ib) return ia - ib;
    return a.localeCompare(b, 'es', { numeric: true });
  });
}

export function sortGruposByOrder(grupos: GrupoPersonal[], order: string[]): GrupoPersonal[] {
  if (!order || order.length === 0) return grupos;
  const norm = (s: string) => s.trim().toLowerCase();
  const orderMap = new Map<string, number>();
  order.forEach((name, idx) => orderMap.set(norm(name), idx));
  return [...grupos].sort((a, b) => {
    const ia = orderMap.has(norm(a.nombre))
      ? orderMap.get(norm(a.nombre))!
      : orderMap.has(norm(a.id))
      ? orderMap.get(norm(a.id))!
      : Number.MAX_SAFE_INTEGER;
    const ib = orderMap.has(norm(b.nombre))
      ? orderMap.get(norm(b.nombre))!
      : orderMap.has(norm(b.id))
      ? orderMap.get(norm(b.id))!
      : Number.MAX_SAFE_INTEGER;
    if (ia !== ib) return ia - ib;
    return a.nombre.localeCompare(b.nombre, 'es', { numeric: true });
  });
}

export interface GrupoOrdenItem {
  nombre: string;
  cantidadEfectivos?: number;
}

interface OrdenGruposGuardiaModalProps {
  isOpen: boolean;
  items: GrupoOrdenItem[];
  currentOrder: string[];
  onSaveOrder: (newOrder: string[]) => void;
  onClose: () => void;
}

export const OrdenGruposGuardiaModal: React.FC<OrdenGruposGuardiaModalProps> = ({
  isOpen,
  items,
  currentOrder,
  onSaveOrder,
  onClose,
}) => {
  const [orderedItems, setOrderedItems] = useState<GrupoOrdenItem[]>([]);
  const [dragIdx, setDragIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const names = sortGroupNamesByOrder(
      items.map((i) => i.nombre),
      currentOrder
    );
    const byName = new Map(items.map((i) => [i.nombre, i]));
    setOrderedItems(names.map((n) => byName.get(n) || { nombre: n }));
  }, [isOpen, items, currentOrder]);

  if (!isOpen) return null;

  const mover = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= orderedItems.length) return;
    setOrderedItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
  };

  const reordenarArrastre = (from: number, to: number) => {
    if (from === to || from < 0 || to < 0 || from >= orderedItems.length || to >= orderedItems.length) return;
    setOrderedItems((prev) => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  };

  const handleResetAlfabetico = () => {
    setOrderedItems((prev) =>
      [...prev].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { numeric: true }))
    );
  };

  const handleConfirm = () => {
    const newOrder = orderedItems.map((i) => i.nombre);
    persistGroupOrder(newOrder);
    onSaveOrder(newOrder);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs">
      <div className="bg-white rounded-xl shadow-2xl border border-slate-300 w-full max-w-md overflow-hidden flex flex-col max-h-[85vh] text-xs">
        <div className="bg-slate-900 text-white px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-4 h-4 text-blue-300" />
            <div>
              <h3 className="font-bold text-sm">Ordenar Grupos de Guardia</h3>
              <p className="text-[11px] text-slate-300">
                Use las flechas o arrastre para definir el orden de visualización
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-2 flex-1">
          {orderedItems.length === 0 ? (
            <div className="text-center py-6 text-slate-500">
              No hay grupos de guardia configurados todavía.
            </div>
          ) : (
            orderedItems.map((item, idx) => (
              <div
                key={item.nombre}
                draggable
                onDragStart={() => setDragIdx(idx)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => {
                  if (dragIdx !== null) {
                    reordenarArrastre(dragIdx, idx);
                    setDragIdx(null);
                  }
                }}
                onDragEnd={() => setDragIdx(null)}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border bg-white transition-all ${
                  dragIdx === idx
                    ? 'border-blue-500 bg-blue-50/70 opacity-70 shadow-sm'
                    : 'border-slate-200 hover:border-blue-300'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-slate-400 cursor-grab shrink-0" />
                  <span className="w-6 h-6 rounded-md bg-slate-900 text-white font-mono font-bold text-[11px] flex items-center justify-center shrink-0">
                    {idx + 1}°
                  </span>
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 truncate">{item.nombre}</div>
                    {typeof item.cantidadEfectivos === 'number' && (
                      <div className="text-[10px] text-slate-500">
                        {item.cantidadEfectivos} {item.cantidadEfectivos === 1 ? 'efectivo' : 'efectivos'}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => mover(idx, -1)}
                    className="p-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="Subir posición"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === orderedItems.length - 1}
                    onClick={() => mover(idx, 1)}
                    className="p-1.5 rounded-md border border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 text-slate-700 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    title="Bajar posición"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleResetAlfabetico}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Orden A–Z</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-bold shadow-xs cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Guardar Orden</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
