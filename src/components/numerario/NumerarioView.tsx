import React, { useState, useMemo, useEffect } from 'react';
import {
  SerieNumerario,
  FolioAsignado,
  ConfiguracionSistema,
  Personal,
  UsuarioSistema,
  DelegacionPolicial,
  MemoNota,
} from '../../types/police';
import {
  Hash,
  BookmarkCheck,
  Plus,
  RotateCcw,
  FileSpreadsheet,
  Layers,
  Sparkles,
  Search,
  Filter,
  Eye,
  Settings,
  ChevronRight,
  ChevronLeft,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ZoomIn,
  SlidersHorizontal,
  ChevronDown,
  Trash2,
  Edit2,
  Check,
  X,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  BarChart3,
  Download,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { AsignarFolioModal } from './AsignarFolioModal';
import { DetalleFolioModal } from './DetalleFolioModal';
import { GestionSeriesModal } from './GestionSeriesModal';
import { LibroFoliosModal } from './LibroFoliosModal';
import { ReinicioSerieModal } from './ReinicioSerieModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { ConfirmModal } from '../common/ConfirmModal';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  isSerieHiddenForUser,
  findMemoForFolio,
  isJefeControlFoliosUser,
  sortSeriesNumerarioByOrden,
} from '../../utils/memosCatalogUtils';
import { getCrudPermissions } from '../../utils/permisosUtils';

interface NumerarioViewProps {
  seriesList: SerieNumerario[];
  foliosList: FolioAsignado[];
  memosList?: MemoNota[];
  config: ConfiguracionSistema;
  personalList: Personal[];
  currentUser?: UsuarioSistema;
  delegacionesList?: DelegacionPolicial[];
  activeDelegacionId?: string;
  onSaveFolios: (
    folios: FolioAsignado[],
    options?: { createLinkedMemo?: boolean }
  ) => Promise<void> | void;
  onUpdateFolio: (folio: FolioAsignado) => Promise<void> | void;
  onLiberarFolio: (folio: FolioAsignado, liberarRangoCompleto?: boolean) => Promise<void> | void;
  onSaveSerie: (serie: SerieNumerario) => Promise<void> | void;
  onDeleteSerie: (id: string) => Promise<void> | void;
  onResetSerie: (serieId: string) => Promise<void> | void;
  onReorderSeries?: (orderedSeries: SerieNumerario[]) => Promise<void> | void;
}

export type GridDensity = 'compacta' | 'estandar' | 'grande';

export const NumerarioView: React.FC<NumerarioViewProps> = ({
  seriesList,
  foliosList,
  memosList = [],
  config,
  personalList,
  currentUser,
  delegacionesList = [],
  activeDelegacionId = 'del-laguna-blanca',
  onSaveFolios,
  onUpdateFolio,
  onLiberarFolio,
  onSaveSerie,
  onDeleteSerie,
  onResetSerie,
  onReorderSeries,
}) => {
  const { canCreate, canEdit, canDelete } = getCrudPermissions(currentUser);
  const isJefeUser = isJefeControlFoliosUser(currentUser);

  const canManageSeriesVisibility =
    currentUser?.rol === 'superusuario' ||
    currentUser?.rol === 'Administrador' ||
    Boolean(currentUser?.accionesPersonalizadas?.puedeGestionarUsuarios) ||
    Boolean(currentUser?.puedeAdministrarModulos);

  const sortedSeriesList = useMemo(
    () => sortSeriesNumerarioByOrden(seriesList),
    [seriesList]
  );

  const visibleSeries = useMemo(() => {
    return sortedSeriesList.filter((s) => !isSerieHiddenForUser(s, currentUser));
  }, [sortedSeriesList, currentUser]);

  const visibleSerieIds = useMemo(
    () => new Set(visibleSeries.map((s) => s.id)),
    [visibleSeries]
  );

  const visibleFolios = useMemo(() => {
    return foliosList.filter((f) => visibleSerieIds.has(f.serieId));
  }, [foliosList, visibleSerieIds]);

  // Serie activa seleccionada
  const [activeSerieId, setActiveSerieId] = useState<string>(() => {
    return visibleSeries[0]?.id || sortedSeriesList[0]?.id || 'serie-memorandums';
  });

  // Asegurar que activeSerieId sea válida si cambia la lista visible
  useEffect(() => {
    if (visibleSeries.length > 0 && !visibleSeries.some((s) => s.id === activeSerieId)) {
      setActiveSerieId(visibleSeries[0].id);
    }
  }, [visibleSeries, activeSerieId]);

  const activeSerie = useMemo(() => {
    return visibleSeries.find((s) => s.id === activeSerieId) || visibleSeries[0];
  }, [visibleSeries, activeSerieId]);

  // Densidad de visualización de la cuadrícula y orden exclusivo Jefe
  const [density, setDensity] = useState<GridDensity>('estandar');
  const [isReorderingSeries, setIsReorderingSeries] = useState<boolean>(false);
  const [gridOrder, setGridOrder] = useState<'asc' | 'desc'>('asc');

  // Límite dinámico de números (+100 números)
  const [limiteDinamico, setLimiteDinamico] = useState<number>(() => {
    return activeSerie?.limiteFolios || 1000;
  });

  useEffect(() => {
    if (activeSerie) {
      setLimiteDinamico(activeSerie.limiteFolios || 1000);
    }
  }, [activeSerie?.id, activeSerie?.limiteFolios]);

  // Folios asignados a la serie activa indexados por número (O(1) lookup)
  const folioMap = useMemo(() => {
    const map = new Map<number, FolioAsignado>();
    visibleFolios
      .filter((f) => f.serieId === activeSerie?.id)
      .forEach((f) => {
        map.set(f.numero, f);
      });
    return map;
  }, [visibleFolios, activeSerie?.id]);

  // Modales
  const [isAsignarOpen, setIsAsignarOpen] = useState(false);
  const [asignarInitialNum, setAsignarInitialNum] = useState<number | undefined>(undefined);
  const [asignarInitialHasta, setAsignarInitialHasta] = useState<number | undefined>(undefined);

  const [selectedFolioDetalle, setSelectedFolioDetalle] = useState<FolioAsignado | null>(null);
  const [isGestionSeriesOpen, setIsGestionSeriesOpen] = useState(false);
  const [isLibroFoliosOpen, setIsLibroFoliosOpen] = useState(false);
  const [isReinicioOpen, setIsReinicioOpen] = useState(false);
  const [mostrarStats, setMostrarStats] = useState(false);

  // Filtros de Búsqueda de Folios
  const [folioSearch, setFolioSearch] = useState('');
  const [filtroEstadoFolio, setFiltroEstadoFolio] = useState<'todos' | 'libre' | 'ocupado'>('todos');
  const [fechaDesdeFolio, setFechaDesdeFolio] = useState('');
  const [fechaHastaFolio, setFechaHastaFolio] = useState('');
  const [noticeMsg, setNoticeMsg] = useState<string | null>(null);
  const [deleteSerieConfirm, setDeleteSerieConfirm] = useState<{
    isOpen: boolean;
    serieId: string;
    nombre: string;
  }>({ isOpen: false, serieId: '', nombre: '' });

  // Gestión directa de nombres de series (agregar/renombrar/eliminar)
  const [nuevaSerieNombre, setNuevaSerieNombre] = useState('');
  const [mostrarNuevaSerieInput, setMostrarNuevaSerieInput] = useState(false);
  const [editingSerieId, setEditingSerieId] = useState<string | null>(null);
  const [editingSerieNombre, setEditingSerieNombre] = useState('');

  const handleCrearSerieDirecto = async () => {
    if (!canCreate || !nuevaSerieNombre.trim()) return;
    const nueva: SerieNumerario = {
      id: 'serie-' + Date.now(),
      nombre: nuevaSerieNombre.trim(),
      prefijo: nuevaSerieNombre.trim().slice(0, 4).toUpperCase(),
      descripcion: `Serie ${nuevaSerieNombre.trim()}`,
      anio: new Date().getFullYear(),
      limiteFolios: 1000,
      columnas: 20,
      color: 'blue',
      orden: sortedSeriesList.length + 1,
      delegacionId: activeDelegacionId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await onSaveSerie(nueva);
    setActiveSerieId(nueva.id);
    setNuevaSerieNombre('');
    setMostrarNuevaSerieInput(false);
  };

  const handleMoveVisibleSerie = async (serieId: string, direction: -1 | 1) => {
    if (!isJefeUser || !onReorderSeries) return;
    const idx = visibleSeries.findIndex((s) => s.id === serieId);
    const targetIdx = idx + direction;
    if (idx < 0 || targetIdx < 0 || targetIdx >= visibleSeries.length) return;

    const reorderedVisible = [...visibleSeries];
    const [moved] = reorderedVisible.splice(idx, 1);
    reorderedVisible.splice(targetIdx, 0, moved);

    let vPtr = 0;
    const merged = sortedSeriesList.map((s) =>
      visibleSerieIds.has(s.id) ? reorderedVisible[vPtr++] : s
    );
    await onReorderSeries(merged);
  };

  const handleEliminarSerieDirecto = (serieId: string, nombre: string) => {
    if (!canDelete) return;
    if (visibleSeries.length <= 1) {
      setNoticeMsg('No se puede eliminar la única serie visible del sistema.');
      return;
    }
    setDeleteSerieConfirm({ isOpen: true, serieId, nombre });
  };

  const confirmEliminarSerie = async () => {
    if (!canDelete || !deleteSerieConfirm.serieId) return;
    await onDeleteSerie(deleteSerieConfirm.serieId);
    const remaining = visibleSeries.filter((s) => s.id !== deleteSerieConfirm.serieId);
    if (remaining.length > 0) {
      setActiveSerieId(remaining[0].id);
    }
    setDeleteSerieConfirm({ isOpen: false, serieId: '', nombre: '' });
  };

  const handleGuardarRenombrarSerie = async (serie: SerieNumerario) => {
    if (!canEdit || !editingSerieNombre.trim()) return;
    await onSaveSerie({
      ...serie,
      nombre: editingSerieNombre.trim(),
      updatedAt: new Date().toISOString(),
    });
    setEditingSerieId(null);
    setEditingSerieNombre('');
  };

  // Estadísticas de la serie activa
  const totalFolios = limiteDinamico;
  const totalOcupados = folioMap.size;
  const totalLibres = Math.max(0, totalFolios - totalOcupados);

  // Detectar primer número libre
  const primerNumeroLibre = useMemo(() => {
    for (let i = 1; i <= totalFolios; i++) {
      if (!folioMap.has(i)) return i;
    }
    return totalFolios + 1;
  }, [folioMap, totalFolios]);

  // Detectar último número ocupado
  const ultimoNumeroOcupado = useMemo(() => {
    let max = 0;
    for (const num of folioMap.keys()) {
      if (num > max) max = num;
    }
    return max;
  }, [folioMap]);

  // Estadísticas estrictamente sobre series y folios visibles para el usuario conectado
  const numerarioStats = useMemo(() => {
    const ocupacionPct = totalFolios > 0 ? Math.round((totalOcupados / totalFolios) * 100) : 0;

    const kpis: StatKpiItem[] = [
      {
        label: 'Folios Asignados (Visibles)',
        value: visibleFolios.length,
        detail: `En ${visibleSeries.length} serie(s) habilitada(s)`,
        tone: 'navy',
      },
      {
        label: 'Series Habilitadas',
        value: visibleSeries.length,
        detail: activeSerie ? `Activa: ${activeSerie.nombre}` : 'Sin serie activa',
        tone: 'blue',
      },
      {
        label: 'Ocupación Serie Activa',
        value: `${ocupacionPct}%`,
        detail: `${totalOcupados} / ${totalFolios} folios`,
        tone: 'emerald',
      },
      {
        label: `Siguiente Libre (${activeSerie?.prefijo || 'Serie'})`,
        value: `#${primerNumeroLibre}`,
        detail: ultimoNumeroOcupado > 0 ? `Último ocupado: #${ultimoNumeroOcupado}` : 'Serie sin asignaciones',
        tone: 'amber',
      },
    ];

    const seriesOcupacionData = visibleSeries.map((s) => {
      const occ = visibleFolios.filter((f) => f.serieId === s.id).length;
      const lim = s.limiteFolios || 1000;
      return {
        name: s.nombre,
        value: occ,
        secondary: Math.max(0, lim - occ),
      };
    });

    const seriesParticipacionData = visibleSeries.map((s) => ({
      name: s.nombre,
      value: visibleFolios.filter((f) => f.serieId === s.id).length,
    }));

    const charts: StatChartConfig[] = [
      {
        id: 'numerario-ocupacion',
        title: 'Folios Ocupados vs Libres por Serie',
        subtitle: 'Calculado sobre series autorizadas para su perfil',
        type: 'bar',
        data: seriesOcupacionData,
        valueLabel: 'Ocupados',
        secondaryLabel: 'Libres',
        primaryColor: '#11264d',
        secondaryColor: '#cbd5e1',
      },
      {
        id: 'numerario-participacion',
        title: 'Participación de Emisión por Serie',
        subtitle: 'Proporción de folios asignados',
        type: 'donut',
        data: seriesParticipacionData,
      },
    ];

    return { kpis, charts };
  }, [visibleFolios, visibleSeries, activeSerie, totalFolios, totalOcupados, primerNumeroLibre, ultimoNumeroOcupado]);

  const activeFolioFiltersCount = useMemo(() => {
    let count = 0;
    if (folioSearch.trim()) count++;
    if (filtroEstadoFolio !== 'todos') count++;
    if (fechaDesdeFolio) count++;
    if (fechaHastaFolio) count++;
    return count;
  }, [folioSearch, filtroEstadoFolio, fechaDesdeFolio, fechaHastaFolio]);

  const isCellMatchingFilter = (num: number, folioOcupado?: FolioAsignado): boolean => {
    if (activeFolioFiltersCount === 0) return true;
    const isOccupied = Boolean(folioOcupado);
    if (filtroEstadoFolio === 'libre' && isOccupied) return false;
    if (filtroEstadoFolio === 'ocupado' && !isOccupied) return false;
    if (fechaDesdeFolio || fechaHastaFolio) {
      if (!folioOcupado) return false;
      if (fechaDesdeFolio && folioOcupado.fechaAsignacion < fechaDesdeFolio) return false;
      if (fechaHastaFolio && folioOcupado.fechaAsignacion > fechaHastaFolio) return false;
    }
    const q = folioSearch.trim().toLowerCase();
    if (q) {
      const matchNum = String(num) === q || `#${num}` === q || String(num).includes(q);
      if (folioOcupado) {
        const matchFolioText =
          (folioOcupado.codigoCaratula || '').toLowerCase().includes(q) ||
          (folioOcupado.asunto || '').toLowerCase().includes(q) ||
          (folioOcupado.destinatario || '').toLowerCase().includes(q) ||
          (folioOcupado.solicitante || '').toLowerCase().includes(q) ||
          (folioOcupado.usuarioRegistro || '').toLowerCase().includes(q);
        if (!matchNum && !matchFolioText) return false;
      } else if (!matchNum) {
        return false;
      }
    }
    return true;
  };

  const matchedFoliosList = useMemo(() => {
    const effectiveOrder = isJefeUser ? gridOrder : 'asc';
    const arr: number[] = [];
    if (effectiveOrder === 'desc') {
      for (let i = totalFolios; i >= 1; i--) {
        if (activeFolioFiltersCount === 0 || isCellMatchingFilter(i, folioMap.get(i))) {
          arr.push(i);
        }
      }
    } else {
      for (let i = 1; i <= totalFolios; i++) {
        if (activeFolioFiltersCount === 0 || isCellMatchingFilter(i, folioMap.get(i))) {
          arr.push(i);
        }
      }
    }
    return arr;
  }, [activeFolioFiltersCount, totalFolios, folioMap, folioSearch, filtroEstadoFolio, fechaDesdeFolio, fechaHastaFolio, isJefeUser, gridOrder]);

  const matchedFoliosCount = matchedFoliosList.length;
  const gridPagination = usePagination(matchedFoliosList, 100);

  // Selección visual por arrastre (Drag-to-select) y con Shift + Clic
  const [lastClickedNumber, setLastClickedNumber] = useState<number | null>(null);
  const [selectedRange, setSelectedRange] = useState<{ desde: number; hasta: number } | null>(null);
  const [isMouseDown, setIsMouseDown] = useState<boolean>(false);
  const [dragStartNum, setDragStartNum] = useState<number | null>(null);
  const [hasDragged, setHasDragged] = useState<boolean>(false);

  // Manejar inicio de arrastre o clic
  const handleCellMouseDown = (num: number, e: React.MouseEvent) => {
    if (e.button !== 0) return; // Solo botón izquierdo del ratón
    setIsMouseDown(true);
    setDragStartNum(num);
    setHasDragged(false);
  };

  // Movimiento de arrastre entre casillas
  const handleCellMouseEnter = (num: number) => {
    if (!isMouseDown || dragStartNum === null) return;
    setHasDragged(true);
    const min = Math.min(dragStartNum, num);
    const max = Math.max(dragStartNum, num);
    setSelectedRange({ desde: min, hasta: max });
  };

  // Finalización del arrastre / click
  const handleCellMouseUp = (num: number, e: React.MouseEvent) => {
    if (!isMouseDown) return;
    setIsMouseDown(false);

    if (hasDragged && dragStartNum !== null) {
      // Arrastre completado: el rango ya queda seleccionado
      const min = Math.min(dragStartNum, num);
      const max = Math.max(dragStartNum, num);
      setSelectedRange({ desde: min, hasta: max });
      setDragStartNum(null);
      setHasDragged(false);
      return;
    }

    // Fue un clic simple (no arrastró)
    setDragStartNum(null);
    setHasDragged(false);
    handleCellClick(num, e);
  };

  // Manejar clic en una casilla numérica (con soporte Shift + Clic)
  const handleCellClick = (num: number, e: React.MouseEvent) => {
    if (e.shiftKey && lastClickedNumber !== null) {
      // Selección de rango con Shift
      const min = Math.min(lastClickedNumber, num);
      const max = Math.max(lastClickedNumber, num);
      setSelectedRange({ desde: min, hasta: max });
      return;
    }

    setLastClickedNumber(num);
    setSelectedRange(null);

    const folioExistente = folioMap.get(num);
    if (folioExistente) {
      // Casilla ocupada -> abrir ficha de detalle
      setSelectedFolioDetalle(folioExistente);
    } else if (canCreate) {
      // Casilla libre -> abrir modal de asignación para este número
      setAsignarInitialNum(num);
      setAsignarInitialHasta(num);
      setIsAsignarOpen(true);
    }
  };

  // Botón directo: Asignar Siguiente Libre
  const handleAsignarSiguienteLibre = () => {
    if (!canCreate) return;
    setSelectedRange(null);
    setAsignarInitialNum(primerNumeroLibre);
    setAsignarInitialHasta(primerNumeroLibre);
    setIsAsignarOpen(true);
  };

  // Asignar el bloque seleccionado con Shift + Clic
  const handleAsignarRangoSeleccionado = () => {
    if (!canCreate) return;
    if (selectedRange) {
      setAsignarInitialNum(selectedRange.desde);
      setAsignarInitialHasta(selectedRange.hasta);
      setIsAsignarOpen(true);
    }
  };

  // Ampliar dinámicamente +100 números
  const handleAmpliarCienNumeros = async () => {
    if (!canCreate) return;
    const nuevoLimite = limiteDinamico + 100;
    setLimiteDinamico(nuevoLimite);
    if (activeSerie) {
      await onSaveSerie({
        ...activeSerie,
        limiteFolios: nuevoLimite,
        updatedAt: new Date().toISOString(),
      });
    }
  };

  // Clases según densidad seleccionada
  const getCellSizeClass = () => {
    switch (density) {
      case 'compacta':
        return 'h-7 text-[10px] min-w-[34px]';
      case 'grande':
        return 'h-11 text-sm min-w-[50px] font-bold';
      case 'estandar':
      default:
        return 'h-9 text-xs min-w-[42px]';
    }
  };

  // Encabezados de columnas C1 a C20
  const columnasEncabezados = useMemo(() => {
    const arr: string[] = [];
    for (let c = 1; c <= 20; c++) {
      arr.push(`C${c}`);
    }
    return arr;
  }, []);

  return (
    <div className="space-y-4 animate-in fade-in duration-200">
      {/* 1. Header Principal del Módulo */}
      <div className="bg-slate-900 text-white rounded-2xl p-4 sm:p-6 shadow-md border border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="p-3 bg-blue-800 rounded-xl text-blue-200 shadow-xs">
            <BookmarkCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                Control de Folios y Numerario Oficial
              </h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-bold bg-blue-950 text-blue-300 border border-blue-700">
                20 Columnas Continuas (C1 - C20)
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-2">
              <Building2 className="w-3.5 h-3.5 text-slate-400" />
              <span>
                {config.dependencia || 'Delegación Policía Científica Laguna Blanca'}
              </span>
              <span>•</span>
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <span>Ciclo Oficial {new Date().getFullYear()}</span>
            </p>
          </div>
        </div>

        {/* Acciones Rápidas del Header */}
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            type="button"
            onClick={() => setMostrarStats((prev) => !prev)}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mostrarStats
                ? 'bg-white text-slate-900 border-white'
                : 'bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700'
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Estadísticas</span>
          </button>

          {canCreate && (
            <button
              type="button"
              disabled={!activeSerie}
              onClick={handleAsignarSiguienteLibre}
              className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-45 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Asignar automáticamente el primer número libre"
            >
              <Sparkles className="w-4 h-4 text-emerald-200" />
              <span>Asignar Siguiente (#{primerNumeroLibre})</span>
            </button>
          )}

          <button
            type="button"
            disabled={!activeSerie}
            onClick={() => {
              if (!activeSerie) return;
              const foliosSerie = visibleFolios
                .filter((f) => f.serieId === activeSerie.id)
                .sort((a, b) => a.numero - b.numero);
              requestPdfExport({
                title: `Reporte de Control de Folios · ${activeSerie.nombre}`,
                fileName: `SisPol_Folios_${activeSerie.nombre.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`,
                defaultOrientation: 'landscape',
                defaultPaperSize: 'a4',
                buildDoc: (opts) => {
                  const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
                  const y = drawPoliceHeader(
                    doc,
                    config,
                    `CONTROL DE FOLIOS Y NUMERARIO — SERIE: ${activeSerie.nombre.toUpperCase()} (${activeSerie.anio})`
                  );
                  autoTable(doc, {
                    startY: y + 3,
                    head: [['N°', 'Carátula / Código', 'Categoría', 'Fecha', 'Asunto / Extracto', 'Destinatario', 'Usuario']],
                    body:
                      foliosSerie.length > 0
                        ? foliosSerie.map((f) => [
                            String(f.numero),
                            f.codigoCaratula || '-',
                            f.categoriaDocumento || '-',
                            f.fechaAsignacion || '-',
                            f.asunto || '-',
                            f.destinatario || '-',
                            f.usuarioRegistro || '-',
                          ])
                        : [['-', 'Sin folios asignados en esta serie', '-', '-', '-', '-', '-']],
                    theme: 'grid',
                    headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
                    styles: { fontSize: 7.5, cellPadding: 2 },
                  });
                  drawPoliceFooter(doc, config);
                  return doc;
                },
              });
            }}
            className="bg-slate-800 hover:bg-slate-900 disabled:opacity-45 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer border border-slate-700"
            title="Generar Reporte PDF directo de la serie activa"
          >
            <Download className="w-4 h-4 text-slate-200" />
            <span>Reporte PDF</span>
          </button>

          <button
            type="button"
            disabled={!activeSerie}
            onClick={() => setIsLibroFoliosOpen(true)}
            className="bg-blue-800 hover:bg-blue-900 disabled:opacity-45 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Ver Libro de Folios consolidado y exportar a Excel / CSV"
          >
            <FileSpreadsheet className="w-4 h-4 text-blue-200" />
            <span>Libro de Folios</span>
          </button>

          {(canManageSeriesVisibility || isJefeUser) && (
            <button
              type="button"
              onClick={() => setIsGestionSeriesOpen(true)}
              className="bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Administrar o reordenar series de numerario"
            >
              <Layers className="w-4 h-4 text-slate-400" />
              <span>Series ({sortedSeriesList.length})</span>
            </button>
          )}
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Control de Folios y Numerario"
          subtitle="Ocupación, disponibilidad y volumen emitido en series autorizadas"
          kpis={numerarioStats.kpis}
          charts={numerarioStats.charts}
          onExportPdf={activeSerie ? () => setIsLibroFoliosOpen(true) : undefined}
          exportPdfLabel="Libro Oficial de Folios (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* 2. Pestañas / Solapas de Series Independientes con agregar / editar / eliminar nombres */}
      <div className="flex flex-col gap-2.5 pb-2 border-b border-slate-200">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto min-w-0 flex-1 py-1">
            {visibleSeries.map((serie, sIdx) => {
              const countOcupadosSerie = visibleFolios.filter((f) => f.serieId === serie.id).length;
              const isActive = serie.id === activeSerie?.id;
              const isEditing = editingSerieId === serie.id;

              if (isEditing) {
                return (
                  <div key={serie.id} className="flex items-center gap-1 bg-white p-1 rounded-xl border border-blue-400 shadow-xs">
                    <input
                      type="text"
                      value={editingSerieNombre}
                      onChange={(e) => setEditingSerieNombre(e.target.value)}
                      placeholder="Nombre de serie..."
                      className="px-2 py-1 text-xs border border-slate-300 rounded font-bold text-slate-800 w-36"
                    />
                    <button
                      type="button"
                      onClick={() => handleGuardarRenombrarSerie(serie)}
                      className="p-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded cursor-pointer"
                      title="Guardar nombre"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingSerieId(null)}
                      className="p-1 bg-slate-200 hover:bg-slate-300 text-slate-700 rounded cursor-pointer"
                      title="Cancelar"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={serie.id}
                  className={`inline-flex items-center rounded-xl border transition-all ${
                    isActive
                      ? 'bg-blue-900 text-white border-blue-950 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {isJefeUser && isReorderingSeries && visibleSeries.length > 1 && (
                    <button
                      type="button"
                      disabled={sIdx === 0}
                      onClick={() => handleMoveVisibleSerie(serie.id, -1)}
                      className={`p-1.5 ml-1 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                        isActive ? 'hover:bg-blue-800 text-blue-200' : 'hover:bg-slate-200 text-slate-600'
                      }`}
                      title={`Mover "${serie.nombre}" a la izquierda`}
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setActiveSerieId(serie.id);
                      setSelectedRange(null);
                    }}
                    className="px-3.5 py-2 font-bold text-xs flex items-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <span>{serie.nombre}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                        isActive ? 'bg-blue-950 text-blue-200' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {countOcupadosSerie}
                    </span>
                  </button>

                  {isJefeUser && isReorderingSeries && visibleSeries.length > 1 && (
                    <button
                      type="button"
                      disabled={sIdx === visibleSeries.length - 1}
                      onClick={() => handleMoveVisibleSerie(serie.id, 1)}
                      className={`p-1.5 mr-1 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                        isActive ? 'hover:bg-blue-800 text-blue-200' : 'hover:bg-slate-200 text-slate-600'
                      }`}
                      title={`Mover "${serie.nombre}" a la derecha`}
                    >
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {/* Acciones directas para la serie activa */}
                  {isActive && (canEdit || (canDelete && visibleSeries.length > 1)) && (
                    <div className="flex items-center gap-0.5 pr-1.5 border-l border-blue-800 ml-1">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingSerieId(serie.id);
                            setEditingSerieNombre(serie.nombre);
                          }}
                          className="p-1 hover:bg-blue-800 text-blue-200 rounded cursor-pointer"
                          title={`Editar nombre de "${serie.nombre}"`}
                        >
                          <Edit2 className="w-3 h-3" />
                        </button>
                      )}
                      {canDelete && visibleSeries.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleEliminarSerieDirecto(serie.id, serie.nombre)}
                          className="p-1 hover:bg-red-700 text-red-200 rounded cursor-pointer"
                          title={`Eliminar serie "${serie.nombre}"`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {canCreate &&
              (mostrarNuevaSerieInput ? (
                <div className="flex items-center gap-1 bg-white p-1 rounded-xl border border-blue-400 shadow-xs">
                  <input
                    type="text"
                    value={nuevaSerieNombre}
                    onChange={(e) => setNuevaSerieNombre(e.target.value)}
                    placeholder="Nombre de la nueva serie..."
                    className="px-2.5 py-1 text-xs border border-slate-300 rounded font-medium text-slate-800 w-48"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleCrearSerieDirecto}
                    className="px-2.5 py-1 bg-blue-900 text-white rounded font-bold text-xs cursor-pointer hover:bg-blue-950"
                  >
                    Agregar
                  </button>
                  <button
                    type="button"
                    onClick={() => setMostrarNuevaSerieInput(false)}
                    className="p-1 text-slate-500 hover:text-slate-800 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setMostrarNuevaSerieInput(true)}
                  className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-dashed border-slate-300 font-bold text-xs flex items-center gap-1 transition-colors cursor-pointer shrink-0"
                  title="Agregar nueva serie independiente de numerario"
                >
                  <Plus className="w-4 h-4 text-blue-800" />
                  <span className="hidden sm:inline">Nueva Serie</span>
                </button>
              ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isJefeUser && visibleSeries.length > 1 && onReorderSeries && (
              <button
                type="button"
                onClick={() => setIsReorderingSeries((prev) => !prev)}
                className={`px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer transition-colors border ${
                  isReorderingSeries
                    ? 'bg-blue-900 text-white border-blue-950 shadow-xs'
                    : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-300'
                }`}
                title="Cambiar el orden de los Folios (exclusivo usuarios Jefe)"
              >
                <ArrowUpDown className="w-3.5 h-3.5" />
                <span>{isReorderingSeries ? 'Listo Orden' : 'Ordenar Folios'}</span>
              </button>
            )}

            {/* Botón de Reinicio Seguro de la Serie Activa */}
            {canDelete && activeSerie && (
              <button
                type="button"
                onClick={() => setIsReinicioOpen(true)}
                className="text-red-700 hover:text-red-900 bg-red-50 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-colors"
                title={`Reiniciar numerario de la serie "${activeSerie.nombre}"`}
              >
                <RotateCcw className="w-3.5 h-3.5 text-red-600" />
                <span className="hidden md:inline">Reiniciar Serie</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {noticeMsg && (
        <div className="bg-amber-50 border border-amber-300 text-amber-900 px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-between gap-2">
          <span>{noticeMsg}</span>
          <button type="button" onClick={() => setNoticeMsg(null)} className="p-1 hover:bg-amber-100 rounded cursor-pointer">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Barra de Búsqueda y Filtros Plegable de Folios */}
      <CollapsibleFilterBar
        title="Filtros de Búsqueda en Grilla de Folios"
        activeFiltersCount={activeFolioFiltersCount}
        defaultOpen={false}
        onClear={() => {
          setFolioSearch('');
          setFiltroEstadoFolio('todos');
          setFechaDesdeFolio('');
          setFechaHastaFolio('');
        }}
        summaryRight={
          <span>
            Coincidencias: <strong>{matchedFoliosCount}</strong> / {totalFolios} folios ({totalOcupados} ocupados • {totalLibres} libres)
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={folioSearch}
              onChange={(e) => setFolioSearch(e.target.value)}
              placeholder="Buscar N° folio, carátula, asunto o destinatario..."
              className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <SearchableSelect
            value={filtroEstadoFolio}
            onChange={(val) => setFiltroEstadoFolio((val || 'todos') as any)}
            options={[
              { value: 'todos', label: 'Estado: Todos los folios' },
              { value: 'ocupado', label: `Solo Ocupados (${totalOcupados})` },
              { value: 'libre', label: `Solo Libres (${totalLibres})` },
            ]}
            allowCustom={false}
            size="sm"
          />

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Asig. Desde:</span>
            <input
              type="date"
              value={fechaDesdeFolio}
              onChange={(e) => setFechaDesdeFolio(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Asig. Hasta:</span>
            <input
              type="date"
              value={fechaHastaFolio}
              onChange={(e) => setFechaHastaFolio(e.target.value)}
              className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </CollapsibleFilterBar>

      {/* 4. Barra de Densidad y Ayuda de Selección */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs">
        {/* Referencias visuales */}
        <div className="flex items-center gap-3.5 flex-wrap">
          <span className="font-bold text-slate-700">Estado de Casilla:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded border border-slate-300 bg-white shadow-2xs inline-block" />
            <span className="text-slate-600 font-medium">Libre / Disponible (Clic para asignar)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-5 h-5 rounded bg-red-600 text-white font-mono font-bold text-[10px] flex items-center justify-center line-through shadow-2xs">
              01
            </span>
            <span className="text-red-700 font-bold">Ocupado / Tachado (Clic para ver detalle)</span>
          </div>
        </div>

        {/* Controles: Orden de Folios (solo Jefe) y Densidad de la grilla */}
        <div className="flex flex-wrap items-center gap-3 self-end sm:self-auto">
          {isJefeUser && (
            <div className="flex items-center gap-1.5">
              <span className="text-slate-500 font-medium">Orden Folios:</span>
              <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
                <button
                  type="button"
                  onClick={() => setGridOrder('asc')}
                  className={`px-2 py-1 rounded font-semibold text-[11px] transition-colors cursor-pointer ${
                    gridOrder === 'asc'
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Ascendente
                </button>
                <button
                  type="button"
                  onClick={() => setGridOrder('desc')}
                  className={`px-2 py-1 rounded font-semibold text-[11px] transition-colors cursor-pointer ${
                    gridOrder === 'desc'
                      ? 'bg-blue-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Descendente
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2">
            <span className="text-slate-500 font-medium">Densidad Grilla:</span>
            <div className="inline-flex rounded-lg border border-slate-300 bg-white p-0.5 shadow-2xs">
              <button
                type="button"
                onClick={() => setDensity('compacta')}
                className={`px-2.5 py-1 rounded font-semibold text-[11px] transition-colors cursor-pointer ${
                  density === 'compacta'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Compacta
              </button>
              <button
                type="button"
                onClick={() => setDensity('estandar')}
                className={`px-2.5 py-1 rounded font-semibold text-[11px] transition-colors cursor-pointer ${
                  density === 'estandar'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Estándar
              </button>
              <button
                type="button"
                onClick={() => setDensity('grande')}
                className={`px-2.5 py-1 rounded font-semibold text-[11px] transition-colors cursor-pointer ${
                  density === 'grande'
                    ? 'bg-blue-900 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Grande
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Barra Flotante de Rango Seleccionado con Shift + Clic */}
      {selectedRange && (
        <div className="p-3 bg-blue-950 text-white rounded-xl shadow-lg border border-blue-800 flex items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 text-xs">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
            <span>
              Rango seleccionado: <strong>Folios #{selectedRange.desde} al #{selectedRange.hasta}</strong>{' '}
              ({selectedRange.hasta - selectedRange.desde + 1} casillas seleccionadas)
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedRange(null)}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
            >
              Deseleccionar
            </button>
            {canCreate && (
              <button
                type="button"
                onClick={handleAsignarRangoSeleccionado}
                className="px-3.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 shadow-xs cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Asignar Bloque Continuo</span>
              </button>
            )}
          </div>
        </div>
      )}

      {!activeSerie ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-amber-50 text-amber-700 mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            No hay Series de Folios habilitadas para su perfil o usuario
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">
            Las series de numerario configuradas para esta delegación se encuentran restringidas para su perfil de acceso.
          </p>
          {canManageSeriesVisibility && (
            <button
              type="button"
              onClick={() => setIsGestionSeriesOpen(true)}
              className="px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Layers className="w-4 h-4" />
              <span>Administrar Series y Visibilidad</span>
            </button>
          )}
        </div>
      ) : (
        <>
      {/* 6. Cuadrícula Numérica Continua (Estilo Hoja de Cálculo: 20 Columnas Continuas C1 a C20) */}
      <div className="bg-white rounded-2xl border border-slate-300 shadow-sm overflow-hidden">
        {/* Encabezado de la Grilla con Identificador de Serie */}
        <div className="bg-slate-900 text-white px-4 py-2.5 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2 font-mono text-xs">
            <span className="font-bold text-blue-300 uppercase">
              {activeSerie?.nombre} ({activeSerie?.prefijo})
            </span>
            <span className="text-slate-500">•</span>
            <span className="text-slate-400">Numerario Oficial Correlativo 1 al {limiteDinamico}</span>
          </div>
          <span className="text-[11px] text-slate-400 italic hidden sm:inline">
            Tip: Arrastre el ratón sobre las casillas o use Shift + Clic para seleccionar rangos continuos
          </span>
        </div>

        {/* Tabla / Grilla con Scroll Horizontal fluido si la pantalla es reducida */}
        <div
          className="overflow-x-auto max-h-[68vh] overflow-y-auto p-2 select-none"
          onMouseUp={() => setIsMouseDown(false)}
          onMouseLeave={() => setIsMouseDown(false)}
        >
          <table className="w-full border-collapse text-center">
            {/* Filas continuas de 20 casillas numéricas puras sin encabezados */}
            <tbody className="divide-y divide-slate-200">
              {Array.from({ length: Math.ceil(gridPagination.paginatedItems.length / 20) }).map((_, filaIdx) => {
                return (
                  <tr key={filaIdx} className="hover:bg-slate-50/50">
                    {/* 20 Columnas Numéricas Puras */}
                    {Array.from({ length: 20 }).map((__, colIdx) => {
                      const num = gridPagination.paginatedItems[filaIdx * 20 + colIdx];
                      if (num === undefined) {
                        return (
                          <td
                            key={colIdx}
                            className="bg-slate-50 border-r border-slate-100 p-0"
                          />
                        );
                      }

                      const folioOcupado = folioMap.get(num);
                      const isOccupied = !!folioOcupado;
                      const isMatch = isCellMatchingFilter(num, folioOcupado);

                      const isInSelectedRange =
                        selectedRange &&
                        num >= selectedRange.desde &&
                        num <= selectedRange.hasta;

                      return (
                        <td
                          key={colIdx}
                          className="border-r border-slate-200 p-0.5 relative group"
                        >
                          <button
                            type="button"
                            onMouseDown={(e) => handleCellMouseDown(num, e)}
                            onMouseEnter={() => handleCellMouseEnter(num)}
                            onMouseUp={(e) => handleCellMouseUp(num, e)}
                            className={`w-full rounded transition-all cursor-pointer flex items-center justify-center font-mono select-none ${getCellSizeClass()} ${
                              isInSelectedRange
                                ? 'bg-blue-600 text-white font-bold ring-2 ring-blue-400 z-10'
                                : isOccupied
                                ? 'bg-red-600 hover:bg-red-700 text-white font-bold line-through border border-red-700 shadow-2xs'
                                : 'bg-white hover:bg-blue-50 hover:border-blue-400 text-slate-800 border border-slate-200'
                            } ${
                              activeFolioFiltersCount > 0
                                ? isMatch
                                  ? 'ring-2 ring-amber-400 z-10'
                                  : 'opacity-25'
                                : ''
                            }`}
                          >
                            <span>{num}</span>
                          </button>

                          {/* Hover / Tooltip flotante oficial con información del trámite */}
                          {isOccupied && (() => {
                            const linkedMemo = findMemoForFolio(folioOcupado, memosList, seriesList);
                            return (
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden group-hover:block z-50 pointer-events-none w-64 animate-in fade-in duration-150">
                                <div className="bg-slate-900 text-white p-3 rounded-xl shadow-2xl border border-slate-700 text-left text-xs space-y-1">
                                  <div className="flex items-center justify-between border-b border-slate-800 pb-1 font-mono">
                                    <span className="font-bold text-red-400">Folio #{num}</span>
                                    <span className="text-[10px] text-slate-400">
                                      {folioOcupado.fechaAsignacion}
                                    </span>
                                  </div>
                                  <div className="font-bold text-blue-300 font-mono text-xs">
                                    {folioOcupado.codigoCaratula}
                                  </div>
                                  <p className="text-[11px] text-slate-200 line-clamp-2 leading-relaxed">
                                    {folioOcupado.asunto}
                                  </p>
                                  <div className="text-[10px] text-slate-400 pt-0.5">
                                    <span className="text-slate-500">Dest.:</span>{' '}
                                    {folioOcupado.destinatario || '---'}
                                  </div>
                                  {linkedMemo && (
                                    <div className="text-[10px] text-sky-300 font-semibold pt-0.5 flex items-center gap-1">
                                      <BookmarkCheck className="w-3 h-3 shrink-0" />
                                      <span className="truncate">
                                        En Memos y Notas: {linkedMemo.nroFolioMemo}
                                      </span>
                                    </div>
                                  )}
                                  <div className="text-[9px] text-emerald-400 font-semibold pt-1">
                                    ✓ Clic para abrir ficha de detalle y liberación
                                  </div>
                                </div>
                                {/* Flecha del tooltip */}
                                <div className="w-2.5 h-2.5 bg-slate-900 border-r border-b border-slate-700 transform rotate-45 mx-auto -mt-1.5" />
                              </div>
                            );
                          })()}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <PaginationBar
          currentPage={gridPagination.currentPage}
          totalPages={gridPagination.totalPages}
          pageSize={gridPagination.pageSize}
          totalItems={gridPagination.totalItems}
          startIndex={gridPagination.startIndex}
          endIndex={gridPagination.endIndex}
          onPageChange={gridPagination.setCurrentPage}
          onPageSizeChange={gridPagination.setPageSize}
          itemLabel="folios"
        />

        {/* 7. Pie de la Cuadrícula: Botón de Ampliación Dinámica (+100 Números) */}
        <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
          <div className="text-slate-600 font-mono text-[11px]">
            Visualizando casillas del <strong>#1</strong> al <strong>#{limiteDinamico}</strong> (total {limiteDinamico} folios oficiales)
          </div>

          {canCreate && (
            <button
              type="button"
              onClick={handleAmpliarCienNumeros}
              className="bg-white hover:bg-slate-100 text-blue-900 border border-blue-300 font-bold px-4 py-2 rounded-xl flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="Ampliar 100 números adicionales a esta serie"
            >
              <Plus className="w-4 h-4 text-blue-700" />
              <span>Ampliar +100 Números (al #{limiteDinamico + 100})</span>
            </button>
          )}
        </div>
      </div>
        </>
      )}

      {/* 8. Modales del Módulo */}
      {/* Modal Asignar Folio */}
      {isAsignarOpen && activeSerie && (
        <AsignarFolioModal
          isOpen={isAsignarOpen}
          serie={activeSerie}
          initialNumero={asignarInitialNum}
          initialRangoHasta={asignarInitialHasta}
          existingFolios={visibleFolios}
          personalList={personalList}
          onSave={onSaveFolios}
          onClose={() => setIsAsignarOpen(false)}
        />
      )}

      {/* Modal Detalle Folio Ocupado */}
      {selectedFolioDetalle && (
        <DetalleFolioModal
          folio={selectedFolioDetalle}
          serie={activeSerie}
          linkedMemo={findMemoForFolio(selectedFolioDetalle, memosList, sortedSeriesList)}
          canChangeFolioNumber={isJefeUser}
          canEdit={canEdit}
          canDelete={canDelete}
          existingFolios={visibleFolios}
          onUpdate={async (updated) => {
            await onUpdateFolio(updated);
            setSelectedFolioDetalle(updated);
          }}
          onLiberar={onLiberarFolio}
          onClose={() => setSelectedFolioDetalle(null)}
        />
      )}

      {/* Modal Gestión de Series */}
      {isGestionSeriesOpen && (
        <GestionSeriesModal
          isOpen={isGestionSeriesOpen}
          seriesList={canManageSeriesVisibility ? sortedSeriesList : visibleSeries}
          activeSerieId={activeSerie?.id || ''}
          canReorderSeries={isJefeUser}
          canEditVisibility={canManageSeriesVisibility}
          canCreate={canCreate}
          canEdit={canEdit}
          canDelete={canDelete}
          onReorderSeries={onReorderSeries}
          onSaveSerie={onSaveSerie}
          onDeleteSerie={onDeleteSerie}
          onSelectSerie={(id) => {
            setActiveSerieId(id);
            setIsGestionSeriesOpen(false);
          }}
          onClose={() => setIsGestionSeriesOpen(false)}
        />
      )}

      {/* Modal Libro de Folios y Reportes Oficiales */}
      {isLibroFoliosOpen && (
        <LibroFoliosModal
          isOpen={isLibroFoliosOpen}
          seriesList={visibleSeries}
          activeSerieId={activeSerie?.id || ''}
          foliosList={visibleFolios}
          config={config}
          onClose={() => setIsLibroFoliosOpen(false)}
        />
      )}

      {/* Modal Reinicio Seguro por Serie */}
      {isReinicioOpen && activeSerie && (
        <ReinicioSerieModal
          isOpen={isReinicioOpen}
          serie={activeSerie}
          totalOcupados={totalOcupados}
          onConfirmReset={() => onResetSerie(activeSerie.id)}
          onClose={() => setIsReinicioOpen(false)}
        />
      )}

      {/* Modal Confirmar Eliminación de Serie */}
      <ConfirmModal
        isOpen={deleteSerieConfirm.isOpen}
        title="Eliminar Serie de Numerario"
        message={`¿Confirma eliminar la serie "${deleteSerieConfirm.nombre}" y todos sus registros asociados?`}
        confirmLabel="Eliminar Serie"
        isDestructive={true}
        onConfirm={confirmEliminarSerie}
        onClose={() => setDeleteSerieConfirm({ isOpen: false, serieId: '', nombre: '' })}
      />
    </div>
  );
};
