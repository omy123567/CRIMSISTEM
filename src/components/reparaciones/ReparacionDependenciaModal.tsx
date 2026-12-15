import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  ReparacionDependencia,
  TipoTrabajoDependencia,
  EstadoReparacionDependencia,
  AdjuntoArchivo,
} from '../../types/police';
import {
  Wrench,
  X,
  Calendar,
  MapPin,
  FileText,
  Image as ImageIcon,
  Upload,
  Trash2,
  Eye,
  DollarSign,
  Package,
  AlertCircle,
  CheckCircle2,
  Plus,
} from 'lucide-react';
import { formatFechaDDMMAAAA } from '../charlas/CharlaModal';
import { FilePreviewModal, PreviewAttachmentItem } from '../common/FilePreviewModal';
import { SECTORES_DEPENDENCIA_DEFAULT } from '../../utils/entregasUtils';

interface ReparacionDependenciaModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (rep: ReparacionDependencia) => Promise<void> | void;
  editingItem: ReparacionDependencia | null;
  sectoresCatalogo?: string[];
  onAddSector?: (sector: string) => Promise<void> | void;
  activeDelegacionId: string;
  activeDelegacionNombre?: string;
  currentUsername?: string;
}

const TIPOS_TRABAJO: TipoTrabajoDependencia[] = [
  'Reparación',
  'Mantenimiento',
  'Mejora / Ampliación',
  'Instalación / Servicio',
];

const ESTADOS_TRABAJO: EstadoReparacionDependencia[] = [
  'Finalizada',
  'En Ejecución',
  'Pendiente / Solicitada',
];

function compressImageIfNeeded(file: File): Promise<{ dataUrl: string; size: number; tipo: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const rawUrl = String(reader.result || '');
      if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.size <= 350 * 1024) {
        resolve({ dataUrl: rawUrl, size: file.size, tipo: file.type || 'image/jpeg' });
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width >= height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ dataUrl: rawUrl, size: file.size, tipo: file.type });
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const compressedUrl = canvas.toDataURL('image/jpeg', 0.82);
          const approxBytes = Math.round((compressedUrl.length * 3) / 4);
          resolve({
            dataUrl: compressedUrl.length < rawUrl.length ? compressedUrl : rawUrl,
            size: compressedUrl.length < rawUrl.length ? approxBytes : file.size,
            tipo: compressedUrl.length < rawUrl.length ? 'image/jpeg' : file.type,
          });
        } catch {
          resolve({ dataUrl: rawUrl, size: file.size, tipo: file.type });
        }
      };
      img.onerror = () => resolve({ dataUrl: rawUrl, size: file.size, tipo: file.type });
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

export const ReparacionDependenciaModal: React.FC<ReparacionDependenciaModalProps> = ({
  isOpen,
  onClose,
  onSave,
  editingItem,
  sectoresCatalogo = [],
  onAddSector,
  activeDelegacionId,
  activeDelegacionNombre,
  currentUsername,
}) => {
  const todayIso = new Date().toISOString().slice(0, 10);

  const [fecha, setFecha] = useState(todayIso);
  const [tipoTrabajo, setTipoTrabajo] = useState<string>('Reparación');
  const [sectorArea, setSectorArea] = useState('');
  const [nuevoSectorInput, setNuevoSectorInput] = useState('');
  const [showNuevoSector, setShowNuevoSector] = useState(false);
  const [tareaRealizada, setTareaRealizada] = useState('');
  const [materialesUtilizados, setMaterialesUtilizados] = useState('');
  const [costoEstimado, setCostoEstimado] = useState('');
  const [estado, setEstado] = useState<string>('Finalizada');
  const [observaciones, setObservaciones] = useState('');
  const [imagenes, setImagenes] = useState<AdjuntoArchivo[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [previewGallery, setPreviewGallery] = useState<{
    isOpen: boolean;
    files: PreviewAttachmentItem[];
    index: number;
  }>({ isOpen: false, files: [], index: 0 });

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const sectoresDisponibles = useMemo(() => {
    const map = new Map<string, string>();
    [...SECTORES_DEPENDENCIA_DEFAULT, ...sectoresCatalogo, sectorArea].forEach((s) => {
      const clean = String(s || '').trim();
      if (!clean) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    });
    return Array.from(map.values());
  }, [sectoresCatalogo, sectorArea]);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setShowNuevoSector(false);
    setNuevoSectorInput('');
    if (editingItem) {
      setFecha(editingItem.fecha || todayIso);
      setTipoTrabajo(editingItem.tipoTrabajo || 'Reparación');
      setSectorArea(editingItem.sectorArea || '');
      setTareaRealizada(editingItem.tareaRealizada || '');
      setMaterialesUtilizados(editingItem.materialesUtilizados || '');
      setCostoEstimado(
        editingItem.costoEstimado !== undefined && editingItem.costoEstimado !== null
          ? String(editingItem.costoEstimado)
          : ''
      );
      setEstado(editingItem.estado || 'Finalizada');
      setObservaciones(editingItem.observaciones || '');
      setImagenes(Array.isArray(editingItem.imagenes) ? [...editingItem.imagenes] : []);
    } else {
      setFecha(todayIso);
      setTipoTrabajo('Reparación');
      setSectorArea('');
      setTareaRealizada('');
      setMaterialesUtilizados('');
      setCostoEstimado('');
      setEstado('Finalizada');
      setObservaciones('');
      setImagenes([]);
    }
  }, [isOpen, editingItem, todayIso]);

  if (!isOpen) return null;

  const handleAgregarSectorPersonalizado = async () => {
    const clean = nuevoSectorInput.trim();
    if (!clean) return;
    setSectorArea(clean);
    if (onAddSector) {
      await onAddSector(clean);
    }
    setNuevoSectorInput('');
    setShowNuevoSector(false);
  };

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setError(null);
    const added: AdjuntoArchivo[] = [];
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      if (!f.type.startsWith('image/') && f.type !== 'application/pdf') {
        setError(`El archivo "${f.name}" no es una imagen o PDF válido.`);
        continue;
      }
      if (f.size > 12 * 1024 * 1024) {
        setError(`El archivo "${f.name}" supera el límite de 12 MB.`);
        continue;
      }
      try {
        const processed = await compressImageIfNeeded(f);
        added.push({
          id: `img-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          nombre: f.name,
          tipo: processed.tipo,
          tamanoBytes: processed.size,
          dataUrl: processed.dataUrl,
          fecha: new Date().toISOString(),
        });
      } catch (err: any) {
        setError(err?.message || 'Error al procesar imagen adjunta.');
      }
    }
    if (added.length > 0) {
      setImagenes((prev) => [...prev, ...added]);
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleRemoveImage = (id: string) => {
    setImagenes((prev) => prev.filter((img) => img.id !== id));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!fecha.trim()) {
      setError('Debe indicar la fecha de la tarea o reparación.');
      return;
    }
    if (!tareaRealizada.trim()) {
      setError('Debe describir la tarea realizada o mejora ejecutada.');
      return;
    }

    const parsedCost = costoEstimado.trim() ? Number(costoEstimado.replace(',', '.')) : undefined;
    if (costoEstimado.trim() && (!Number.isFinite(parsedCost) || (parsedCost as number) < 0)) {
      setError('El costo estimado ingresado no es un importe válido.');
      return;
    }

    setIsSaving(true);
    try {
      const cleanSector = sectorArea.trim() || 'Dependencia General';
      if (
        onAddSector &&
        cleanSector &&
        cleanSector !== 'Dependencia General' &&
        !sectoresDisponibles.some((s) => s.toLowerCase() === cleanSector.toLowerCase())
      ) {
        await onAddSector(cleanSector);
      }

      const nowIso = new Date().toISOString();
      const record: ReparacionDependencia = {
        id: editingItem?.id || `repdep-${Date.now()}`,
        fecha,
        tipoTrabajo: tipoTrabajo.trim() || 'Reparación',
        sectorArea: cleanSector,
        tareaRealizada: tareaRealizada.trim(),
        materialesUtilizados: materialesUtilizados.trim() || undefined,
        costoEstimado: parsedCost,
        estado: estado || 'Finalizada',
        observaciones: observaciones.trim() || undefined,
        imagenes,
        delegacionId: editingItem?.delegacionId || activeDelegacionId,
        delegacionNombre: editingItem?.delegacionNombre || activeDelegacionNombre,
        creadoPorUsuario: editingItem?.creadoPorUsuario || currentUsername,
        createdAt: editingItem?.createdAt || nowIso,
        updatedAt: nowIso,
      };
      await onSave(record);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'No se pudo guardar el registro de reparación y mantenimiento.');
    } finally {
      setIsSaving(false);
    }
  };

  const openImagePreview = (idx: number) => {
    const items: PreviewAttachmentItem[] = imagenes.map((im) => ({
      id: im.id,
      nombre: im.nombre,
      tipo: im.tipo,
      dataUrl: im.dataUrl,
    }));
    setPreviewGallery({ isOpen: true, files: items, index: idx });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-amber-500/20 border border-amber-400/30 text-amber-300 shrink-0">
              <Wrench className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight truncate">
                {editingItem
                  ? 'Editar Registro de Reparación / Mantenimiento'
                  : 'Nueva Reparación, Mantenimiento o Mejora Edilicia'}
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                {activeDelegacionNombre || 'Dependencia Policial'}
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

          {/* Fila 1: Fecha, Tipo de Trabajo, Estado */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center justify-between">
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-amber-600" />
                  Fecha *
                </span>
                {fecha && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500">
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
              <label className="block font-bold text-slate-700 mb-1">Tipo de Trabajo *</label>
              <select
                value={tipoTrabajo}
                onChange={(e) => setTipoTrabajo(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {TIPOS_TRABAJO.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Estado Actual *</label>
              <select
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {ESTADOS_TRABAJO.map((est) => (
                  <option key={est} value={est}>
                    {est}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Fila 2: Sector o Área de la Dependencia (con opción para agregar otros sectores) */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="font-bold text-slate-700 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-amber-600" />
                <span>Sector / Área de la Dependencia</span>
              </label>
              <button
                type="button"
                onClick={() => setShowNuevoSector((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 font-semibold text-[11px] cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Agregar otro sector</span>
              </button>
            </div>

            {showNuevoSector && (
              <div className="flex items-center gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200">
                <input
                  type="text"
                  value={nuevoSectorInput}
                  onChange={(e) => setNuevoSectorInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAgregarSectorPersonalizado();
                    }
                  }}
                  placeholder="Escriba el nuevo sector (ej: Sala de Armas, Patio Trasero, Depósito...)"
                  className="flex-1 px-3 py-1.5 rounded-lg border border-amber-300 bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <button
                  type="button"
                  onClick={handleAgregarSectorPersonalizado}
                  disabled={!nuevoSectorInput.trim()}
                  className="px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-50 text-white font-semibold cursor-pointer whitespace-nowrap"
                >
                  Agregar y seleccionar
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <input
                  type="text"
                  list="sectores-dependencia-list"
                  value={sectorArea}
                  onChange={(e) => setSectorArea(e.target.value)}
                  placeholder="Seleccione o escriba el sector / área (ej: Guardia de Prevención, Sanitarios, Archivo...)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
                <datalist id="sectores-dependencia-list">
                  {sectoresDisponibles.map((sec) => (
                    <option key={sec} value={sec} />
                  ))}
                </datalist>
              </div>
              <div>
                <select
                  value={sectoresDisponibles.includes(sectorArea) ? sectorArea : ''}
                  onChange={(e) => {
                    if (e.target.value) setSectorArea(e.target.value);
                  }}
                  aria-label="Seleccionar sector del catálogo"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-amber-500"
                >
                  <option value="">-- Elegir sector guardado --</option>
                  {sectoresDisponibles.map((sec) => (
                    <option key={sec} value={sec}>
                      {sec}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-1 pt-0.5">
              {sectoresDisponibles.slice(0, 10).map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setSectorArea(sec)}
                  className={`px-2 py-0.5 rounded border text-[11px] transition-colors cursor-pointer ${
                    sectorArea === sec
                      ? 'bg-amber-50 border-amber-400 text-amber-900 font-semibold'
                      : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {sec}
                </button>
              ))}
            </div>
          </div>

          {/* Fila 3: Tarea Realizada */}
          <div>
            <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-amber-600" />
              <span>Tarea Realizada / Detalle de la Reparación o Mejora *</span>
            </label>
            <textarea
              rows={3}
              value={tareaRealizada}
              onChange={(e) => setTareaRealizada(e.target.value)}
              required
              placeholder="Describa detalladamente los trabajos ejecutados, arreglos, mantenimiento preventivo o mejoras edilicias realizadas..."
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 resize-y"
            />
          </div>

          {/* Fila 4: Costo Estimado */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-slate-500" />
                <span>Costo / Inversión Estimada ($)</span>
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={costoEstimado}
                onChange={(e) => setCostoEstimado(e.target.value)}
                placeholder="0.00"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono tabular-nums"
              />
            </div>
          </div>

          {/* Fila 5: Materiales Utilizados y Observaciones */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-slate-500" />
                <span>Materiales / Insumos Utilizados</span>
              </label>
              <textarea
                rows={2}
                value={materialesUtilizados}
                onChange={(e) => setMaterialesUtilizados(e.target.value)}
                placeholder="Ej: 20L pintura látex, cables, llave térmica 20A, grifería..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Observaciones Adicionales</label>
              <textarea
                rows={2}
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                placeholder="Notas complementarias, nro. de remito o seguimiento..."
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          </div>

          {/* Fila 6: Adjuntar Imágenes / Evidencia Fotográfica */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <ImageIcon className="w-4 h-4 text-amber-700" />
                  <span>Imágenes y Comprobantes Adjuntos ({imagenes.length})</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Adjunte fotografías del antes/después de la reparación, mejora edilicia o remitos (PNG, JPG, WEBP o PDF).
                </p>
              </div>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.pdf"
                  multiple
                  onChange={(e) => handleFilesSelected(e.target.files)}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold cursor-pointer transition-colors"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Adjuntar Imagen</span>
                </button>
              </div>
            </div>

            {imagenes.length > 0 ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {imagenes.map((img, idx) => {
                  const isImage =
                    img.dataUrl.startsWith('data:image/') || img.tipo.startsWith('image/');
                  return (
                    <div
                      key={img.id}
                      className="group relative rounded-lg border border-slate-200 bg-white overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => openImagePreview(idx)}
                        className="w-full h-24 bg-slate-100 flex items-center justify-center overflow-hidden cursor-pointer"
                        title="Ampliar vista previa"
                      >
                        {isImage ? (
                          <img
                            src={img.dataUrl}
                            alt={img.nombre}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                          />
                        ) : (
                          <div className="flex flex-col items-center gap-1 text-slate-500 p-2">
                            <FileText className="w-6 h-6" />
                            <span className="text-[10px] truncate max-w-full">{img.nombre}</span>
                          </div>
                        )}
                      </button>
                      <div className="px-2 py-1.5 flex items-center justify-between gap-1 border-t border-slate-100">
                        <span className="text-[10px] text-slate-600 truncate" title={img.nombre}>
                          {img.nombre}
                        </span>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => openImagePreview(idx)}
                            className="p-1 text-slate-500 hover:text-blue-700 cursor-pointer"
                            title="Ver imagen"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRemoveImage(img.id)}
                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Quitar imagen"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-4 border border-dashed border-slate-300 rounded-lg bg-white text-slate-400">
                Sin imágenes adjuntas aún. Haga clic en &ldquo;Adjuntar Imagen&rdquo; para cargar evidencia fotográfica.
              </div>
            )}
          </div>

          {/* Botones de Acción */}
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
              <span>{isSaving ? 'Guardando...' : editingItem ? 'Guardar Cambios' : 'Registrar Trabajo'}</span>
            </button>
          </div>
        </form>
      </div>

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
