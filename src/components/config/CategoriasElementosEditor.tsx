import React, { useState, useMemo } from 'react';
import {
  FolderOpen,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Package,
  Tag,
} from 'lucide-react';
import { ConfiguracionSistema } from '../../types/police';
import {
  TIPOS_ELEMENTO_ENTREGA_DEFAULT,
  TALLAS_ELEMENTO_DEFAULT,
  getElementosPorCategoriaMap,
} from '../../utils/entregasUtils';

interface CategoriasElementosEditorProps {
  config: ConfiguracionSistema;
  onSaveConfig: (updated: ConfiguracionSistema) => void;
}

export const CategoriasElementosEditor: React.FC<CategoriasElementosEditorProps> = ({
  config,
  onSaveConfig,
}) => {
  const categoriasMap = useMemo(
    () => getElementosPorCategoriaMap(config),
    [config.tiposElementosCatalogo, config.elementosPorCategoriaCatalogo]
  );

  const categorias = useMemo(() => {
    const base = Array.isArray(config.tiposElementosCatalogo) && config.tiposElementosCatalogo.length > 0
      ? config.tiposElementosCatalogo
      : TIPOS_ELEMENTO_ENTREGA_DEFAULT;
    const set = new Set<string>(base.map((c) => c.trim()).filter(Boolean));
    Object.keys(categoriasMap).forEach((k) => {
      if (k.trim()) set.add(k.trim());
    });
    return Array.from(set);
  }, [config.tiposElementosCatalogo, categoriasMap]);

  const [selectedCategoria, setSelectedCategoria] = useState<string>(categorias[0] || '');
  const [nuevaCategoria, setNuevaCategoria] = useState('');
  const [nuevoElemento, setNuevoElemento] = useState('');
  const [nuevaTalla, setNuevaTalla] = useState('');

  // Renombrado en línea
  const [editingCat, setEditingCat] = useState<string | null>(null);
  const [editingCatVal, setEditingCatVal] = useState('');
  const [editingElemIdx, setEditingElemIdx] = useState<number | null>(null);
  const [editingElemVal, setEditingElemVal] = useState('');

  const activeCat =
    selectedCategoria && categorias.includes(selectedCategoria)
      ? selectedCategoria
      : categorias[0] || '';

  const elementosActuales = activeCat ? categoriasMap[activeCat] || [] : [];
  const tallasActuales =
    Array.isArray(config.tallasElementosCatalogo) && config.tallasElementosCatalogo.length > 0
      ? config.tallasElementosCatalogo
      : TALLAS_ELEMENTO_DEFAULT;

  const persistMap = (nextCats: string[], nextMap: Record<string, string[]>) => {
    const flatAll = Array.from(new Set(Object.values(nextMap).flat().filter(Boolean)));
    onSaveConfig({
      ...config,
      tiposElementosCatalogo: nextCats,
      elementosPorCategoriaCatalogo: nextMap,
      elementosEntregaCatalogo: flatAll,
    });
  };

  const handleAddCategoria = () => {
    const clean = nuevaCategoria.trim();
    if (!clean) return;
    if (categorias.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setSelectedCategoria(categorias.find((c) => c.toLowerCase() === clean.toLowerCase()) || clean);
      setNuevaCategoria('');
      return;
    }
    const nextCats = [...categorias, clean];
    const nextMap = { ...categoriasMap, [clean]: [] };
    persistMap(nextCats, nextMap);
    setSelectedCategoria(clean);
    setNuevaCategoria('');
  };

  const handleSaveRenameCategoria = (oldName: string) => {
    const clean = editingCatVal.trim();
    setEditingCat(null);
    if (!clean || clean === oldName) return;
    if (categorias.some((c) => c !== oldName && c.toLowerCase() === clean.toLowerCase())) return;
    const nextCats = categorias.map((c) => (c === oldName ? clean : c));
    const nextMap: Record<string, string[]> = {};
    Object.entries(categoriasMap).forEach(([k, v]) => {
      nextMap[k === oldName ? clean : k] = v;
    });
    persistMap(nextCats, nextMap);
    if (activeCat === oldName) setSelectedCategoria(clean);
  };

  const handleDeleteCategoria = (cat: string) => {
    const nextCats = categorias.filter((c) => c !== cat);
    const nextMap = { ...categoriasMap };
    delete nextMap[cat];
    persistMap(nextCats, nextMap);
    if (activeCat === cat) setSelectedCategoria(nextCats[0] || '');
  };

  const handleAddElemento = () => {
    const clean = nuevoElemento.trim();
    if (!clean || !activeCat) return;
    const curr = categoriasMap[activeCat] || [];
    if (curr.some((e) => e.toLowerCase() === clean.toLowerCase())) {
      setNuevoElemento('');
      return;
    }
    const nextMap = { ...categoriasMap, [activeCat]: [...curr, clean] };
    persistMap(categorias, nextMap);
    setNuevoElemento('');
  };

  const handleSaveRenameElemento = (idx: number) => {
    const clean = editingElemVal.trim();
    setEditingElemIdx(null);
    if (!clean || !activeCat) return;
    const curr = [...(categoriasMap[activeCat] || [])];
    curr[idx] = clean;
    persistMap(categorias, { ...categoriasMap, [activeCat]: curr });
  };

  const handleDeleteElemento = (idx: number) => {
    if (!activeCat) return;
    const curr = (categoriasMap[activeCat] || []).filter((_, i) => i !== idx);
    persistMap(categorias, { ...categoriasMap, [activeCat]: curr });
  };

  const handleAddTalla = () => {
    const clean = nuevaTalla.trim();
    if (!clean) return;
    if (tallasActuales.some((t) => t.toLowerCase() === clean.toLowerCase())) {
      setNuevaTalla('');
      return;
    }
    onSaveConfig({
      ...config,
      tallasElementosCatalogo: [...tallasActuales, clean],
    });
    setNuevaTalla('');
  };

  const handleDeleteTalla = (talla: string) => {
    onSaveConfig({
      ...config,
      tallasElementosCatalogo: tallasActuales.filter((t) => t !== talla),
    });
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-950">
        Seleccione una <strong>Categoría / Tipo</strong> a la izquierda para ver, agregar, renombrar o eliminar los <strong>Elementos / Insumos</strong> que pertenecen a ella. Los cambios se reflejan inmediatamente en <strong>Elementos Disponibles</strong> y <strong>Entrega de Elementos</strong>.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Columna Izquierda: Categorías */}
        <div className="lg:col-span-5 border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <FolderOpen className="w-4 h-4 text-blue-800" />
              <span>Categorías / Tipos ({categorias.length})</span>
            </span>
          </div>

          <div className="p-2.5 border-b border-slate-100 flex gap-1.5">
            <input
              type="text"
              value={nuevaCategoria}
              onChange={(e) => setNuevaCategoria(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddCategoria())}
              placeholder="Nueva categoría..."
              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
            />
            <button
              type="button"
              onClick={handleAddCategoria}
              className="px-3 py-1.5 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar</span>
            </button>
          </div>

          <div className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
            {categorias.map((cat) => {
              const isSelected = cat === activeCat;
              const count = (categoriasMap[cat] || []).length;
              const isEditing = editingCat === cat;

              return (
                <div
                  key={cat}
                  onClick={() => !isEditing && setSelectedCategoria(cat)}
                  className={`px-3 py-2 flex items-center justify-between gap-2 text-xs transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 text-blue-950 font-bold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 flex-1" onClick={(e) => e.stopPropagation()}>
                      <input
                        type="text"
                        value={editingCatVal}
                        onChange={(e) => setEditingCatVal(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleSaveRenameCategoria(cat);
                          if (e.key === 'Escape') setEditingCat(null);
                        }}
                        className="flex-1 px-2 py-1 border border-blue-400 rounded bg-white text-xs font-normal"
                        autoFocus
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveRenameCategoria(cat)}
                        className="p-1 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingCat(null)}
                        className="p-1 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : (
                    <>
                      <span className="truncate flex-1">{cat}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-700">
                          {count}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingCat(cat);
                            setEditingCatVal(cat);
                          }}
                          className="p-1 text-slate-400 hover:text-blue-700 rounded cursor-pointer"
                          title="Renombrar categoría"
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCategoria(cat);
                          }}
                          className="p-1 text-slate-400 hover:text-rose-700 rounded cursor-pointer"
                          title="Eliminar categoría"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Columna Derecha: Elementos de la categoría seleccionada */}
        <div className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden flex flex-col bg-white">
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5 truncate">
              <Package className="w-4 h-4 text-emerald-700 shrink-0" />
              <span className="truncate">
                Elementos en "{activeCat || 'Sin categoría'}" ({elementosActuales.length})
              </span>
            </span>
          </div>

          <div className="p-2.5 border-b border-slate-100 flex gap-1.5">
            <input
              type="text"
              value={nuevoElemento}
              disabled={!activeCat}
              onChange={(e) => setNuevoElemento(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddElemento())}
              placeholder="Ej. Guantes de Látex - Talle M, Alcohol Líquido 70%..."
              className="flex-1 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs disabled:bg-slate-100"
            />
            <button
              type="button"
              disabled={!activeCat || !nuevoElemento.trim()}
              onClick={handleAddElemento}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Agregar</span>
            </button>
          </div>

          <div className="p-2.5 max-h-80 overflow-y-auto">
            {elementosActuales.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">
                Esta categoría aún no tiene elementos cargados. Agregue uno arriba.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {elementosActuales.map((el, idx) => {
                  const isEditingEl = editingElemIdx === idx;
                  return (
                    <div
                      key={`${el}-${idx}`}
                      className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between gap-1.5 text-xs"
                    >
                      {isEditingEl ? (
                        <div className="flex items-center gap-1 flex-1">
                          <input
                            type="text"
                            value={editingElemVal}
                            onChange={(e) => setEditingElemVal(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') handleSaveRenameElemento(idx);
                              if (e.key === 'Escape') setEditingElemIdx(null);
                            }}
                            className="flex-1 px-2 py-0.5 border border-emerald-400 rounded bg-white text-xs"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRenameElemento(idx)}
                            className="p-0.5 text-emerald-700 hover:bg-emerald-50 rounded cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingElemIdx(null)}
                            className="p-0.5 text-slate-500 hover:bg-slate-100 rounded cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="truncate font-medium text-slate-800" title={el}>
                            {el}
                          </span>
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingElemIdx(idx);
                                setEditingElemVal(el);
                              }}
                              className="p-1 text-slate-400 hover:text-blue-700 rounded cursor-pointer"
                              title="Editar nombre"
                            >
                              <Edit2 className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteElemento(idx)}
                              className="p-1 text-slate-400 hover:text-rose-700 rounded cursor-pointer"
                              title="Eliminar elemento"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Catálogo de Tallas / Talles */}
      <div className="border border-slate-200 rounded-xl p-3.5 bg-slate-50/70 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
            <Tag className="w-3.5 h-3.5 text-slate-600" />
            <span>Tallas / Talles Disponibles (Guantes, Trajes Biológicos, Indumentaria)</span>
          </span>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={nuevaTalla}
              onChange={(e) => setNuevaTalla(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTalla())}
              placeholder="Ej. 7.5, 42, XXXL..."
              className="px-2.5 py-1 border border-slate-300 rounded-lg bg-white text-xs w-36"
            />
            <button
              type="button"
              onClick={handleAddTalla}
              className="px-2.5 py-1 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>Agregar</span>
            </button>
          </div>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tallasActuales.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-slate-200 rounded-lg text-xs font-semibold text-slate-700"
            >
              <span>{t}</span>
              <button
                type="button"
                onClick={() => handleDeleteTalla(t)}
                className="text-slate-400 hover:text-rose-600 cursor-pointer"
                title="Quitar talla"
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
};
