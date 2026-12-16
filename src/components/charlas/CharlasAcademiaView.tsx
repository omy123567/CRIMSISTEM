import React, { useState, useMemo } from 'react';
import {
  CharlaAcademia,
  Personal,
  GrupoPersonal,
  DelegacionPolicial,
  ConfiguracionSistema,
  UsuarioSistema,
} from '../../types/police';
import {
  GraduationCap,
  Plus,
  Search,
  Calendar,
  Clock,
  Users,
  UserCheck,
  Download,
  Edit2,
  Trash2,
  Eye,
  Paperclip,
  FileText,
  BarChart3,
  X,
  Printer,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { formatFechaDDMMAAAA } from './CharlaModal';
import { AcademiaModal } from './AcademiaModal';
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
} from '../../utils/pdfChartUtils';

interface CharlasAcademiaViewProps {
  academiasList: CharlaAcademia[];
  personalList: Personal[];
  gruposList?: GrupoPersonal[];
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  config: ConfiguracionSistema;
  onSaveAcademia: (academia: CharlaAcademia) => Promise<void> | void;
  onDeleteAcademia: (id: string) => Promise<void> | void;
}

function formatDisertanteLabel(d: CharlaAcademia['disertantes'][number]): string {
  const base =
    d.jerarquia && !d.nombre.toLowerCase().startsWith(d.jerarquia.toLowerCase())
      ? `${d.jerarquia} ${d.nombre}`
      : d.nombre;
  return d.dependencia ? `${base} (${d.dependencia})` : base;
}

export const CharlasAcademiaView: React.FC<CharlasAcademiaViewProps> = ({
  academiasList,
  personalList,
  gruposList = [],
  delegacionesList,
  activeDelegacionId,
  currentUser,
  config,
  onSaveAcademia,
  onDeleteAcademia,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroMes, setFiltroMes] = useState<string>('todos');
  const [filtroGrupo, setFiltroGrupo] = useState<string>('todos');
  const [filtroDisertante, setFiltroDisertante] = useState<string>('todos');
  const [fechaDesde, setFechaDesde] = useState<string>('');
  const [fechaHasta, setFechaHasta] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [mostrarStats, setMostrarStats] = useState(false);
  const [editingAcademia, setEditingAcademia] = useState<CharlaAcademia | null>(null);
  const [detailAcademia, setDetailAcademia] = useState<CharlaAcademia | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{
    isOpen: boolean;
    academia: CharlaAcademia | null;
  }>({ isOpen: false, academia: null });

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

  const mesesDisponibles = useMemo(() => {
    const set = new Set<string>();
    academiasList.forEach((a) => {
      if (a.fecha && a.fecha.length >= 7) set.add(a.fecha.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [academiasList]);

  const gruposDisponibles = useMemo(() => {
    const set = new Set<string>();
    academiasList.forEach((a) => {
      (a.participantesGrupos || []).forEach((g) => {
        if (g?.trim()) set.add(g.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [academiasList]);

  const disertantesDisponibles = useMemo(() => {
    const set = new Set<string>();
    academiasList.forEach((a) => {
      (a.disertantes || []).forEach((d) => {
        if (d.nombre?.trim()) set.add(d.nombre.trim());
      });
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [academiasList]);

  const stats = useMemo(() => {
    const total = academiasList.length;
    const mesActual = new Date().toISOString().slice(0, 7);
    const esteMes = academiasList.filter((a) => (a.fecha || '').startsWith(mesActual)).length;
    const totalDisertaciones = academiasList.reduce(
      (acc, a) => acc + (a.disertantes?.length || 0),
      0
    );
    const multiDisertante = academiasList.filter(
      (a) => (a.disertantes?.length || 0) > 1
    ).length;
    return {
      total,
      esteMes,
      totalDisertaciones,
      gruposUnicos: gruposDisponibles.length,
      multiDisertante,
    };
  }, [academiasList, gruposDisponibles.length]);

  const filteredAcademias = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return academiasList
      .filter((a) => {
        if (filtroMes !== 'todos' && !(a.fecha || '').startsWith(filtroMes)) return false;
        if (
          filtroGrupo !== 'todos' &&
          !(a.participantesGrupos || []).some((g) => g.trim() === filtroGrupo)
        ) {
          return false;
        }
        if (
          filtroDisertante !== 'todos' &&
          !(a.disertantes || []).some((d) => d.nombre.trim() === filtroDisertante)
        ) {
          return false;
        }
        if (fechaDesde && (a.fecha || '') < fechaDesde) return false;
        if (fechaHasta && (a.fecha || '') > fechaHasta) return false;
        if (q) {
          const gruposText = (a.participantesGrupos || []).join(' ').toLowerCase();
          const disertantesText = (a.disertantes || [])
            .map((d) => `${d.jerarquia || ''} ${d.nombre} ${d.dependencia || ''}`)
            .join(' ')
            .toLowerCase();
          const match =
            (a.tema || '').toLowerCase().includes(q) ||
            gruposText.includes(q) ||
            disertantesText.includes(q) ||
            (a.informeReunion || '').toLowerCase().includes(q) ||
            formatFechaDDMMAAAA(a.fecha).includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
  }, [
    academiasList,
    filtroMes,
    filtroGrupo,
    filtroDisertante,
    fechaDesde,
    fechaHasta,
    searchTerm,
  ]);

  const pagination = usePagination(filteredAcademias, 20);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroMes !== 'todos') count++;
    if (filtroGrupo !== 'todos') count++;
    if (filtroDisertante !== 'todos') count++;
    if (fechaDesde) count++;
    if (fechaHasta) count++;
    return count;
  }, [searchTerm, filtroMes, filtroGrupo, filtroDisertante, fechaDesde, fechaHasta]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroMes('todos');
    setFiltroGrupo('todos');
    setFiltroDisertante('todos');
    setFechaDesde('');
    setFechaHasta('');
  };

  const academiaChartStats = useMemo(() => {
    const kpis: StatKpiItem[] = [
      {
        label: 'Total Academias',
        value: stats.total,
        detail: `${filteredAcademias.length} en vista actual`,
        tone: 'navy',
      },
      {
        label: 'Mes en Curso',
        value: stats.esteMes,
        detail: 'Jornadas registradas',
        tone: 'emerald',
      },
      {
        label: 'Grupos Alcanzados',
        value: stats.gruposUnicos,
        detail: 'Dependencias y secciones',
        tone: 'blue',
      },
      {
        label: 'Interv. Disertantes',
        value: stats.totalDisertaciones,
        detail: `${stats.multiDisertante} con múltiples disertantes`,
        tone: 'amber',
      },
    ];

    const byGrupo = new Map<string, number>();
    const byDisertante = new Map<string, number>();
    academiasList.forEach((a) => {
      (a.participantesGrupos || []).forEach((g) => {
        const key = g.trim() || 'Sin especificar';
        byGrupo.set(key, (byGrupo.get(key) || 0) + 1);
      });
      (a.disertantes || []).forEach((d) => {
        const key = d.nombre.trim() || 'Sin especificar';
        byDisertante.set(key, (byDisertante.get(key) || 0) + 1);
      });
    });

    const charts: StatChartConfig[] = [
      {
        id: 'academias-grupos',
        title: 'Participación por Grupo / Dependencia',
        subtitle: 'Frecuencia de convocatoria en jornadas de academia',
        type: 'horizontal-bar',
        data: Array.from(byGrupo.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        valueLabel: 'Academias',
        primaryColor: '#0f766e',
      },
      {
        id: 'academias-disertantes',
        title: 'Disertantes con Mayor Participación',
        subtitle: 'Distribución de exposiciones en delegaciones',
        type: 'horizontal-bar',
        data: Array.from(byDisertante.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value)
          .slice(0, 8),
        valueLabel: 'Disertaciones',
        primaryColor: '#1d4ed8',
      },
    ];

    return { kpis, charts };
  }, [academiasList, stats, filteredAcademias.length]);

  const handleExportListadoPdf = () => {
    requestPdfExport({
      title: 'Registro de Charlas de Academia en Delegación',
      fileName: `Charlas_Academia_${new Date().toISOString().slice(0, 10)}.pdf`,
      defaultOrientation: 'landscape',
      defaultPaperSize: 'a4',
      buildDoc: ({ orientation, paperSize }) => {
        const doc = new jsPDF({
          orientation: resolveJsPdfOrientation(orientation),
          unit: 'mm',
          format: resolveJsPdfFormat(paperSize),
        });
        let curY = drawPoliceHeader(
          doc,
          config,
          'REGISTRO DE CHARLAS DE ACADEMIA — CAPACITACIÓN INTERNA',
          12
        );

        const filtGrupos = new Set(
          filteredAcademias.flatMap((a) => a.participantesGrupos || [])
        ).size;
        const filtDisertantes = filteredAcademias.reduce(
          (acc, a) => acc + (a.disertantes?.length || 0),
          0
        );
        const filtMulti = filteredAcademias.filter(
          (a) => (a.disertantes?.length || 0) > 1
        ).length;

        curY = drawExecutiveKpiStrip(
          doc,
          curY + 1,
          [
            {
              label: 'Total Academias',
              value: filteredAcademias.length,
              subtitle: 'En período listado',
              accentColor: [17, 38, 77],
            },
            {
              label: 'Grupos / Dependencias',
              value: filtGrupos,
              subtitle: 'Participantes únicos',
              accentColor: [15, 118, 110],
            },
            {
              label: 'Disertaciones',
              value: filtDisertantes,
              subtitle: `${filtMulti} con múltiples oradores`,
              accentColor: [29, 78, 216],
            },
            {
              label: 'Con Informe',
              value: filteredAcademias.filter((a) => a.informeReunion?.trim()).length,
              subtitle: 'Actas documentadas',
              accentColor: [217, 119, 6],
            },
          ],
          12
        );

        const mapGrupo = new Map<string, number>();
        const mapDis = new Map<string, number>();
        filteredAcademias.forEach((a) => {
          (a.participantesGrupos || []).forEach((g) => {
            mapGrupo.set(g, (mapGrupo.get(g) || 0) + 1);
          });
          (a.disertantes || []).forEach((d) => {
            mapDis.set(d.nombre, (mapDis.get(d.nombre) || 0) + 1);
          });
        });

        const imgGrupo = renderBarChartPng(
          Array.from(mapGrupo.entries())
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6),
          { barColor: '#0f766e' }
        );
        const imgDis = renderBarChartPng(
          Array.from(mapDis.entries())
            .map(([label, value]) => ({ label, value }))
            .sort((a, b) => b.value - a.value)
            .slice(0, 6),
          { barColor: '#1d4ed8' }
        );
        curY = drawChartSectionGrid(
          doc,
          curY,
          [
            {
              title: 'Participación por Grupo',
              subtitle: 'Dependencias / secciones convocadas',
              imageDataUrl: imgGrupo,
            },
            {
              title: 'Disertantes Frecuentes',
              subtitle: 'Expositores designados',
              imageDataUrl: imgDis,
            },
          ],
          12
        );

        autoTable(doc, {
          startY: curY + 1,
          head: [
            [
              'Fecha',
              'Hora',
              'Tema',
              'Participantes (Grupos)',
              'Disertante/s',
              'Informe de la Reunión',
            ],
          ],
          body: filteredAcademias.map((a) => [
            formatFechaDDMMAAAA(a.fecha),
            `${a.hora} hs`,
            a.tema,
            (a.participantesGrupos || []).join(' · ') || '—',
            (a.disertantes || []).map((d, i) => `${i + 1}. ${formatDisertanteLabel(d)}`).join('\n') || '—',
            a.informeReunion || '—',
          ]),
          styles: { fontSize: 8, cellPadding: 2.2, valign: 'top' },
          headStyles: { fillColor: [17, 38, 77], textColor: [255, 255, 255], fontStyle: 'bold' },
          alternateRowStyles: { fillColor: [248, 250, 252] },
          columnStyles: {
            0: { cellWidth: 22 },
            1: { cellWidth: 16 },
            2: { cellWidth: 46 },
            3: { cellWidth: 50 },
            4: { cellWidth: 52 },
          },
        });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  const handleExportActaIndividualPdf = (item: CharlaAcademia) => {
    requestPdfExport({
      title: `Acta / Informe de Academia — ${formatFechaDDMMAAAA(item.fecha)}`,
      fileName: `Informe_Academia_${item.fecha}_${item.id.slice(-4)}.pdf`,
      defaultOrientation: 'portrait',
      defaultPaperSize: 'a4',
      buildDoc: ({ orientation, paperSize }) => {
        const doc = new jsPDF({
          orientation: resolveJsPdfOrientation(orientation),
          unit: 'mm',
          format: resolveJsPdfFormat(paperSize),
        });
        const margin = 15;
        let curY = drawPoliceHeader(
          doc,
          config,
          'INFORME DE REUNIÓN — CHARLA DE ACADEMIA EN DELEGACIÓN',
          margin
        );

        autoTable(doc, {
          startY: curY + 2,
          margin: { left: margin, right: margin },
          theme: 'grid',
          styles: { fontSize: 9.5, cellPadding: 3, textColor: [15, 23, 42] },
          headStyles: { fillColor: [17, 38, 77], textColor: [255, 255, 255], fontStyle: 'bold' },
          body: [
            ['Fecha', formatFechaDDMMAAAA(item.fecha), 'Hora', `${item.hora} hs`],
            [
              'Delegación Sede',
              { content: item.delegacionNombre || config.dependencia, colSpan: 3 },
            ],
            ['Tema Tratado', { content: item.tema, colSpan: 3 }],
            [
              'Participantes (Grupos)',
              {
                content: (item.participantesGrupos || []).join('  ·  ') || '—',
                colSpan: 3,
              },
            ],
            [
              'Disertante/s',
              {
                content:
                  (item.disertantes || [])
                    .map((d, idx) => `${idx + 1}. ${formatDisertanteLabel(d)}`)
                    .join('\n') || '—',
                colSpan: 3,
              },
            ],
          ],
          columnStyles: {
            0: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 42 },
            2: { fontStyle: 'bold', fillColor: [241, 245, 249], cellWidth: 24 },
          },
        });

        const afterTableY = ((doc as any).lastAutoTable?.finalY || curY + 50) + 6;
        autoTable(doc, {
          startY: afterTableY,
          margin: { left: margin, right: margin },
          theme: 'grid',
          head: [['INFORME DE LA REUNIÓN / DESARROLLO Y CONCLUSIONES']],
          body: [[item.informeReunion || 'Sin informe redactado.']],
          headStyles: { fillColor: [15, 118, 110], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9.5 },
          bodyStyles: { fontSize: 9.5, cellPadding: 4, textColor: [15, 23, 42] },
        });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Cabecera Institucional */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-emerald-700" />
            <span>Charlas de Academia — Delegación</span>
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Registro de academias internas en la delegación, grupos participantes, múltiples disertantes e informe de la reunión.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMostrarStats((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            disabled={filteredAcademias.length === 0}
            className="flex items-center gap-1.5 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 border border-slate-300 text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-slate-600" />
            <span>Exportar Listado PDF</span>
          </button>

          {puedeCrear && (
            <button
              type="button"
              onClick={() => {
                setEditingAcademia(null);
                setIsModalOpen(true);
              }}
              className="flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white text-xs font-semibold px-4 py-2 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva Academia</span>
            </button>
          )}
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Charlas de Academia"
          subtitle="Participación de grupos/dependencias y frecuencia de disertantes"
          kpis={academiaChartStats.kpis}
          charts={academiaChartStats.charts}
          onExportPdf={filteredAcademias.length > 0 ? handleExportListadoPdf : undefined}
          exportPdfLabel="Exportar Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Total Academias
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-slate-900 tabular-nums font-mono">
            {stats.total}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Este Mes
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-emerald-700 tabular-nums font-mono">
            {stats.esteMes}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Grupos Participantes
          </div>
          <div className="mt-1.5 text-2xl font-extrabold text-blue-800 tabular-nums font-mono">
            {stats.gruposUnicos}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            Disertantes Asignados
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 tabular-nums font-mono">
              {stats.totalDisertaciones}
            </span>
            {stats.multiDisertante > 0 && (
              <span className="text-[11px] text-slate-500">
                ({stats.multiDisertante} múltiples)
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Filtros Plegables */}
      <CollapsibleFilterBar
        title="Filtros de Búsqueda de Charlas de Academia"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span>
            Mostrando <strong>{filteredAcademias.length}</strong> de {academiasList.length} academias
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs items-center">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por tema, grupo participante, disertante, informe o fecha..."
              className="w-full pl-8 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <SearchableSelect
            value={filtroMes}
            onChange={(val) => setFiltroMes(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los meses' },
              ...mesesDisponibles.map((m) => ({ value: m, label: m.split('-').reverse().join('/') })),
            ]}
            allowCustom={false}
            size="sm"
          />

          <SearchableSelect
            value={filtroGrupo}
            onChange={(val) => setFiltroGrupo(val || 'todos')}
            options={[
              { value: 'todos', label: 'Todos los grupos participantes' },
              ...gruposDisponibles.map((grp) => ({ value: grp, label: grp })),
            ]}
            allowCustom={false}
            size="sm"
          />

          <div className="lg:col-span-2">
            <SearchableSelect
              value={filtroDisertante}
              onChange={(val) => setFiltroDisertante(val || 'todos')}
              options={[
                { value: 'todos', label: 'Todos los disertantes' },
                ...disertantesDisponibles.map((dis) => ({ value: dis, label: dis })),
              ]}
              allowCustom={false}
              size="sm"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Desde:</span>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-slate-600 shrink-0">Hasta:</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg text-xs"
            />
          </div>
        </div>
      </CollapsibleFilterBar>

      {/* Listado */}
      {filteredAcademias.length === 0 ? (
        <div className="bg-white p-10 rounded-xl border border-slate-200 text-center space-y-2 text-xs text-slate-500">
          <GraduationCap className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="font-semibold text-slate-700">
            No hay charlas de academia registradas con los filtros aplicados.
          </p>
          {puedeCrear && (
            <button
              type="button"
              onClick={() => {
                setEditingAcademia(null);
                setIsModalOpen(true);
              }}
              className="mt-2 inline-flex items-center gap-1.5 bg-emerald-800 hover:bg-emerald-900 text-white font-semibold px-4 py-2 rounded-lg cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Registrar Primera Charla de Academia</span>
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="px-4 py-3">Fecha y Hora</th>
                  <th className="px-4 py-3">Tema</th>
                  <th className="px-4 py-3">Participantes (Grupos)</th>
                  <th className="px-4 py-3">Disertante/s</th>
                  <th className="px-4 py-3">Informe de la Reunión</th>
                  <th className="px-4 py-3 text-center">Adjuntos</th>
                  <th className="px-4 py-3 text-center">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {pagination.paginatedItems.map((item) => {
                  const adjuntos = item.adjuntos || [];
                  const disertantes = item.disertantes || [];
                  const grupos = item.participantesGrupos || [];

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 transition-colors align-top">
                      {/* Fecha y Hora */}
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="font-mono tabular-nums font-bold text-slate-900 flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                          <span>{formatFechaDDMMAAAA(item.fecha)}</span>
                        </div>
                        <div className="font-mono tabular-nums text-[11px] text-slate-500 flex items-center gap-1.5 mt-0.5">
                          <Clock className="w-3 h-3 text-slate-400 shrink-0" />
                          <span>{item.hora} hs</span>
                        </div>
                      </td>

                      {/* Tema */}
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="font-semibold text-slate-900 leading-snug">
                          {item.tema}
                        </div>
                        {item.delegacionNombre && (
                          <div className="text-[11px] text-slate-500 mt-0.5">
                            {item.delegacionNombre}
                          </div>
                        )}
                      </td>

                      {/* Participantes (Grupos) */}
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="flex items-start gap-1.5 text-slate-700">
                          <Users className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            {grupos.length > 0 ? (
                              grupos.map((g, i) => (
                                <div key={`${g}-${i}`} className="font-medium text-slate-800">
                                  {grupos.length > 1 ? `${i + 1}. ${g}` : g}
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Disertante/s */}
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="flex items-start gap-1.5 text-slate-800">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
                          <div className="space-y-0.5">
                            {disertantes.length > 0 ? (
                              disertantes.map((d, i) => (
                                <div key={d.id || i} className="font-medium">
                                  {disertantes.length > 1 ? `${i + 1}. ` : ''}
                                  {formatDisertanteLabel(d)}
                                </div>
                              ))
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Informe de la Reunión */}
                      <td className="px-4 py-3 max-w-[260px]">
                        <p className="text-slate-600 line-clamp-2 whitespace-pre-line">
                          {item.informeReunion || '—'}
                        </p>
                        {item.informeReunion && (
                          <button
                            type="button"
                            onClick={() => setDetailAcademia(item)}
                            className="mt-1 text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
                          >
                            Leer informe completo
                          </button>
                        )}
                      </td>

                      {/* Adjuntos */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {adjuntos.length > 0 ? (
                          <button
                            type="button"
                            onClick={() =>
                              setPreviewGallery({
                                isOpen: true,
                                files: adjuntos.map((a) => ({
                                  id: a.id,
                                  nombre: a.nombre,
                                  tipo: a.tipo,
                                  dataUrl: a.dataUrl,
                                })),
                                index: 0,
                              })
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 text-[11px] font-semibold cursor-pointer"
                            title="Abrir vista preliminar con zoom"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>Ver ({adjuntos.length})</span>
                          </button>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Acciones */}
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailAcademia(item)}
                            className="p-1.5 text-slate-600 hover:text-emerald-800 hover:bg-emerald-50 rounded cursor-pointer"
                            title="Ver detalle e informe completo"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExportActaIndividualPdf(item)}
                            className="p-1.5 text-slate-600 hover:text-indigo-800 hover:bg-indigo-50 rounded cursor-pointer"
                            title="Exportar Acta / Informe PDF"
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </button>

                          {puedeModificar && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingAcademia(item);
                                setIsModalOpen(true);
                              }}
                              className="p-1.5 text-slate-600 hover:text-blue-800 hover:bg-blue-50 rounded cursor-pointer"
                              title="Editar academia"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {puedeEliminar && (
                            <button
                              type="button"
                              onClick={() => setDeleteConfirm({ isOpen: true, academia: item })}
                              className="p-1.5 text-slate-500 hover:text-rose-700 hover:bg-rose-50 rounded cursor-pointer"
                              title="Eliminar academia"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
            itemLabel="academias"
          />
        </div>
      )}

      {/* Modal de Detalle / Lectura Completa del Informe de Reunión */}
      {detailAcademia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-xl shadow-2xl max-w-3xl w-full border border-slate-200 overflow-hidden my-auto animate-in fade-in duration-150">
            <div className="bg-slate-900 text-white px-5 py-4 flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="w-4 h-4 text-emerald-300 shrink-0" />
                <div className="min-w-0">
                  <h2 className="text-sm sm:text-base font-bold truncate">
                    Informe de Reunión — Charla de Academia
                  </h2>
                  <p className="text-[11px] text-slate-300 font-mono tabular-nums">
                    {formatFechaDDMMAAAA(detailAcademia.fecha)} · {detailAcademia.hora} hs
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDetailAcademia(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Tema de la Academia
                </div>
                <div className="mt-1 text-base font-bold text-slate-900">
                  {detailAcademia.tema}
                </div>
                {detailAcademia.delegacionNombre && (
                  <div className="text-slate-500 mt-0.5">{detailAcademia.delegacionNombre}</div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                    Participantes (Grupos)
                  </div>
                  <ul className="space-y-1 text-slate-800 font-medium">
                    {(detailAcademia.participantesGrupos || []).map((g, i) => (
                      <li key={`${g}-${i}`} className="tabular-nums">
                        {i + 1}. {g}
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                    Disertante/s
                  </div>
                  <ul className="space-y-1 text-slate-800 font-medium">
                    {(detailAcademia.disertantes || []).map((d, i) => (
                      <li key={d.id || i} className="tabular-nums">
                        {i + 1}. {formatDisertanteLabel(d)}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-1.5">
                  Informe de la Reunión
                </div>
                <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 whitespace-pre-wrap leading-relaxed">
                  {detailAcademia.informeReunion}
                </div>
              </div>

              {detailAcademia.adjuntos && detailAcademia.adjuntos.length > 0 && (
                <div className="pt-3 border-t border-slate-200">
                  <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Archivos Adjuntos ({detailAcademia.adjuntos.length})
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewGallery({
                        isOpen: true,
                        files: (detailAcademia.adjuntos || []).map((a) => ({
                          id: a.id,
                          nombre: a.nombre,
                          tipo: a.tipo,
                          dataUrl: a.dataUrl,
                        })),
                        index: 0,
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-semibold cursor-pointer"
                  >
                    <Paperclip className="w-3.5 h-3.5" />
                    <span>Ver Archivos Adjuntos ({detailAcademia.adjuntos.length})</span>
                  </button>
                </div>
              )}
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
              <button
                type="button"
                onClick={() => handleExportActaIndividualPdf(detailAcademia)}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-semibold inline-flex items-center gap-1.5 text-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>Exportar Informe PDF</span>
              </button>
              <button
                type="button"
                onClick={() => setDetailAcademia(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-medium text-xs cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Alta/Edición */}
      {isModalOpen && (
        <AcademiaModal
          academia={editingAcademia}
          personalList={personalList}
          gruposList={gruposList}
          delegacionesList={delegacionesList}
          activeDelegacionId={activeDelegacionId}
          currentUser={currentUser}
          config={config}
          onSave={async (data) => {
            await onSaveAcademia(data);
            setIsModalOpen(false);
            setEditingAcademia(null);
          }}
          onClose={() => {
            setIsModalOpen(false);
            setEditingAcademia(null);
          }}
        />
      )}

      {/* Confirmación de Eliminación */}
      <ConfirmModal
        isOpen={deleteConfirm.isOpen}
        title="Eliminar Charla de Academia"
        message={`¿Confirma eliminar el registro de academia "${deleteConfirm.academia?.tema || ''}" (${formatFechaDDMMAAAA(deleteConfirm.academia?.fecha)})?`}
        confirmLabel="Eliminar Registro"
        isDestructive={true}
        onConfirm={() => {
          if (deleteConfirm.academia) {
            onDeleteAcademia(deleteConfirm.academia.id);
          }
          setDeleteConfirm({ isOpen: false, academia: null });
        }}
        onClose={() => setDeleteConfirm({ isOpen: false, academia: null })}
      />

      {/* Visor Preliminar con Zoom */}
      <FilePreviewModal
        isOpen={previewGallery.isOpen}
        file={previewGallery.files[previewGallery.index] || null}
        files={previewGallery.files}
        initialIndex={previewGallery.index}
        onClose={() => setPreviewGallery({ isOpen: false, files: [], index: 0 })}
      />
    </div>
  );
};
