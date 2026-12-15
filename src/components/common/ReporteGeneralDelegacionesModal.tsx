import React, { useState, useMemo, useEffect } from 'react';
import { ConfiguracionSistema, DelegacionPolicial, UsuarioSistema } from '../../types/police';
import {
  MODULOS_REPORTE_GENERAL,
  ModuloReporteGeneralId,
  ReporteGeneralDataset,
  generarPdfReporteGeneralDelegaciones,
} from '../../services/reportesGeneralesService';
import { Building2, Calendar, CheckSquare, Download, FileBarChart2, Globe, Square, X } from 'lucide-react';

interface ReporteGeneralDelegacionesModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UsuarioSistema;
  delegacionesDisponibles: DelegacionPolicial[];
  dataset: ReporteGeneralDataset;
  config: ConfiguracionSistema;
}

export const ReporteGeneralDelegacionesModal: React.FC<ReporteGeneralDelegacionesModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  delegacionesDisponibles,
  dataset,
  config,
}) => {
  const [selectedDelIds, setSelectedDelIds] = useState<string[]>([]);
  const [selectedModulo, setSelectedModulo] = useState<ModuloReporteGeneralId>('consolidado');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSelectedDelIds(delegacionesDisponibles.map((d) => d.id));
    }
  }, [isOpen, delegacionesDisponibles]);

  const allSelected =
    delegacionesDisponibles.length > 0 && selectedDelIds.length === delegacionesDisponibles.length;

  const toggleDelegacion = (id: string) => {
    setSelectedDelIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllDelegaciones = () => {
    if (allSelected) {
      setSelectedDelIds([]);
    } else {
      setSelectedDelIds(delegacionesDisponibles.map((d) => d.id));
    }
  };

  const puedeEmitir =
    currentUser.rol === 'superusuario' || Boolean(currentUser.puedeVerOtrasDelegaciones);

  const selectedModuloMeta = useMemo(
    () => MODULOS_REPORTE_GENERAL.find((m) => m.id === selectedModulo) || MODULOS_REPORTE_GENERAL[0],
    [selectedModulo]
  );

  if (!isOpen || !puedeEmitir) return null;

  const handleGenerar = () => {
    if (selectedDelIds.length === 0) return;
    generarPdfReporteGeneralDelegaciones({
      moduloId: selectedModulo,
      selectedDelegacionIds: selectedDelIds,
      fechaDesde: fechaDesde || undefined,
      fechaHasta: fechaHasta || undefined,
      dataset,
      config,
      solicitadoPor: currentUser.apellidoYNombre || currentUser.username,
    });
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Cabecera */}
        <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-sky-500/20 border border-sky-400/30 text-sky-300 shrink-0">
              <Globe className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-bold tracking-tight truncate">
                Centro de Reportes Generales Multi-Delegación
              </h2>
              <p className="text-[11px] text-slate-300 truncate">
                Emisión consolidada o por módulo abarcando todas las delegaciones autorizadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto text-xs flex-1">
          {/* Paso 1: Delegaciones */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="font-bold text-slate-800 flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-blue-800" />
                <span>
                  1. Delegaciones Incluidas ({selectedDelIds.length} de {delegacionesDisponibles.length})
                </span>
              </div>
              <button
                type="button"
                onClick={toggleAllDelegaciones}
                className="text-blue-700 hover:text-blue-900 font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {allSelected ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    <span>Deseleccionar todas</span>
                  </>
                ) : (
                  <>
                    <CheckSquare className="w-3.5 h-3.5" />
                    <span>Seleccionar todas</span>
                  </>
                )}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto p-2.5 rounded-xl border border-slate-200 bg-slate-50">
              {delegacionesDisponibles.map((del) => {
                const checked = selectedDelIds.includes(del.id);
                return (
                  <label
                    key={del.id}
                    className={`flex items-center gap-2.5 p-2 rounded-lg border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-white border-blue-400 text-slate-900'
                        : 'bg-slate-100/70 border-slate-200 text-slate-500'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDelegacion(del.id)}
                      className="rounded border-slate-300 text-blue-900 focus:ring-blue-600"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="font-semibold truncate">{del.nombre}</div>
                      {del.ciudad && (
                        <div className="text-[10px] text-slate-500 truncate">
                          {del.siglas ? `${del.siglas} · ` : ''}
                          {del.ciudad}
                        </div>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Paso 2: Tipo de Reporte / Módulo */}
          <div className="space-y-2">
            <label className="font-bold text-slate-800 flex items-center gap-1.5">
              <FileBarChart2 className="w-4 h-4 text-blue-800" />
              <span>2. Módulo o Consolidado a Reportar</span>
            </label>
            <select
              value={selectedModulo}
              onChange={(e) => setSelectedModulo(e.target.value as ModuloReporteGeneralId)}
              className="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600"
            >
              {MODULOS_REPORTE_GENERAL.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-500">{selectedModuloMeta.desc}</p>
          </div>

          {/* Paso 3: Rango de Fechas opcional */}
          <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
            <div className="font-bold text-slate-800 flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-slate-600" />
              <span>3. Filtro de Fechas (opcional)</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-center">
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Desde</label>
                <input
                  type="date"
                  value={fechaDesde}
                  onChange={(e) => setFechaDesde(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-500 mb-1">Hasta</label>
                <input
                  type="date"
                  value={fechaHasta}
                  onChange={(e) => setFechaHasta(e.target.value)}
                  className="w-full px-2.5 py-2 rounded-lg border border-slate-300 bg-white font-mono tabular-nums"
                />
              </div>
              <div className="sm:pt-5">
                <button
                  type="button"
                  onClick={() => {
                    setFechaDesde('');
                    setFechaHasta('');
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                >
                  Todo el Histórico
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <span className="text-[11px] text-slate-500">
            Incluye membrete oficial, gráficos comparativos por delegación y tabla completa.
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="button"
              disabled={selectedDelIds.length === 0}
              onClick={handleGenerar}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-blue-950 disabled:opacity-45 text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Generar Reporte General PDF</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
