import React, { useState, useMemo } from 'react';
import {
  ParteNovedadesGuardia,
  IntervencionParte,
  AccidentologiaRegistro,
  ConfiguracionSistema,
} from '../../types/police';
import {
  Car,
  Search,
  Download,
  Filter,
  Calendar,
  MapPin,
  Clock,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  Activity,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  Layers,
  FileText,
  BarChart3,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { mergeIntervencionesSources } from '../../utils/accidentologiaSync';
import { ModuleStatsPanel, StatChartConfig, StatKpiItem } from '../common/ModuleStatsPanel';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderBarChartPng,
  renderDonutChartPng,
} from '../../utils/pdfChartUtils';

export interface VehiculoSiniestroConsolidado {
  id: string;
  identificador: string; // "MÓVIL UNO", "MÓVIL DOS", etc.
  dominio: string; // Patente o Dominio
  tipo: string;
  marca?: string;
  modelo?: string;
  propietarioOConductor: string;
  circulacion: string;
  zonaContacto: string;
  lesiones: string;
  intervencionCodigo: string;
  intervencionHecho: string;
  inspeccionFecha: string;
  inspeccionHora: string;
  inspeccionLugar: string;
  parteId: string;
  grupoGuardia: string;
}

export interface VehiculoAgrupado {
  key: string;
  dominio: string;
  tipo: string;
  propietarioHabitual: string;
  totalSiniestros: number;
  siniestros: VehiculoSiniestroConsolidado[];
}

interface VehiculosViewProps {
  partesGuardiaList: ParteNovedadesGuardia[];
  intervencionesList?: IntervencionParte[];
  accidentologiaList?: AccidentologiaRegistro[];
  config: ConfiguracionSistema;
  onNavigateToGuardias?: () => void;
}

export const VehiculosView: React.FC<VehiculosViewProps> = ({
  partesGuardiaList,
  intervencionesList = [],
  accidentologiaList = [],
  config,
  onNavigateToGuardias,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroLesion, setFiltroLesion] = useState('todas');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroAnio, setFiltroAnio] = useState<string>('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [soloMultiples, setSoloMultiples] = useState<boolean>(false);
  const [modoOrganizacion, setModoOrganizacion] = useState<'agrupado' | 'detallado'>('agrupado');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(new Set());
  const [mostrarStats, setMostrarStats] = useState(false);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => {
      const copy = new Set(prev);
      if (copy.has(key)) {
        copy.delete(key);
      } else {
        copy.add(key);
      }
      return copy;
    });
  };

  const expandAll = () => {
    const allKeys = new Set(vehiculosAgrupados.map((v) => v.key));
    setExpandedKeys(allKeys);
  };

  const collapseAll = () => {
    setExpandedKeys(new Set());
  };

  // Consolidar todos los vehículos siniestrados (partes de guardia + intervenciones directas + registros manuales de Accidentología)
  const vehiculosConsolidados: VehiculoSiniestroConsolidado[] = useMemo(() => {
    const list: VehiculoSiniestroConsolidado[] = [];
    const partesMap = new Map(partesGuardiaList.map((p) => [p.id, p]));
    const allIntervenciones = mergeIntervencionesSources(intervencionesList, partesGuardiaList);
    const coveredIntervIds = new Set<string>();

    allIntervenciones.forEach((interv) => {
      const parte = interv.parteId ? partesMap.get(interv.parteId) : undefined;
      const grupoLabel = parte
        ? parte.tipoGuardia || parte.grupoGuardia || 'Guardia'
        : 'Intervención Directa';

      const vehs = interv.vehiculosSiniestro || [];
      if (vehs.length > 0) {
        coveredIntervIds.add(interv.id);
      }

      vehs.forEach((v, idx) => {
        list.push({
          id: `veh-${interv.id}-${v.id || idx}`,
          identificador: v.identificador || `MÓVIL #${idx + 1}`,
          dominio: v.dominio?.trim().toUpperCase() || 'S/D',
          tipo: v.tipo || 'Vehículo',
          marca: v.marca,
          modelo: v.modelo,
          propietarioOConductor: v.propietarioOConductor || 'S/D',
          circulacion: v.circulacion || 'S/D',
          zonaContacto: v.zonaContacto || 'S/D',
          lesiones: v.lesiones || 'Sin datos',
          intervencionCodigo: interv.codigoIntervencion,
          intervencionHecho: interv.hecho,
          inspeccionFecha: interv.inspeccionFecha,
          inspeccionHora: interv.inspeccionHora,
          inspeccionLugar: interv.inspeccionLugar,
          parteId: interv.parteId || '',
          grupoGuardia: grupoLabel,
        });
      });
    });

    // Incluir vehículos cargados directamente en Accidentología cuando la intervención no trajo rodados o fue carga directa
    accidentologiaList.forEach((acc) => {
      if (acc.intervencionId && coveredIntervIds.has(acc.intervencionId)) return;

      if (acc.tipoRodadoPolicial && acc.tipoRodadoPolicial !== 'No involucra') {
        list.push({
          id: `veh-acc-pol-${acc.id}`,
          identificador: 'MÓVIL POLICIAL',
          dominio: 'S/D',
          tipo: acc.tipoRodadoPolicial,
          propietarioOConductor:
            acc.situacionLaboral === 'CIVIL / PARTICULAR'
              ? acc.apellidoYNombre || 'S/D'
              : `${acc.jerarquia || ''} ${acc.apellidoYNombre || ''}`.trim() || 'Efectivo Policial',
          circulacion: acc.tipoVia || 'S/D',
          zonaContacto: acc.resultadoPolicial || 'S/D',
          lesiones: acc.tipoLesiones || 'Sin datos',
          intervencionCodigo: acc.codigo,
          intervencionHecho: acc.tipoSiniestro,
          inspeccionFecha: acc.fecha,
          inspeccionHora: acc.horarioOcurrido,
          inspeccionLugar: acc.lugarOcurrido,
          parteId: acc.intervencionId || '',
          grupoGuardia: 'Accidentología Vial',
        });
      }

      if (
        acc.tipoRodadoOtros &&
        acc.tipoRodadoOtros.toLowerCase() !== 'ninguno' &&
        acc.tipoRodadoOtros.toLowerCase() !== 'no aplica'
      ) {
        list.push({
          id: `veh-acc-otro-${acc.id}`,
          identificador: 'OTRO RODADO',
          dominio: 'S/D',
          tipo: acc.tipoRodadoOtros,
          propietarioOConductor: acc.otrosInvolucrados || acc.apellidoYNombre || 'S/D',
          circulacion: acc.tipoVia || 'S/D',
          zonaContacto: acc.personalPolicialDinamica || 'S/D',
          lesiones: acc.tipoLesiones || 'Sin datos',
          intervencionCodigo: acc.codigo,
          intervencionHecho: acc.tipoSiniestro,
          inspeccionFecha: acc.fecha,
          inspeccionHora: acc.horarioOcurrido,
          inspeccionLugar: acc.lugarOcurrido,
          parteId: acc.intervencionId || '',
          grupoGuardia: 'Accidentología Vial',
        });
      }
    });

    return list.sort((a, b) => (b.inspeccionFecha || '').localeCompare(a.inspeccionFecha || ''));
  }, [partesGuardiaList, intervencionesList, accidentologiaList]);

  // Agrupamiento por vehículo único (por Dominio / Patente o Identificador)
  const vehiculosAgrupados: VehiculoAgrupado[] = useMemo(() => {
    const map = new Map<string, VehiculoAgrupado>();

    vehiculosConsolidados.forEach((v) => {
      const cleanDominio = v.dominio && v.dominio !== 'S/D' ? v.dominio.trim().toUpperCase() : null;
      const key = cleanDominio ? `DOM:${cleanDominio}` : `ID:${(v.tipo || '').toUpperCase()}-${(v.propietarioOConductor || '').toUpperCase()}`;

      if (!map.has(key)) {
        map.set(key, {
          key,
          dominio: v.dominio,
          tipo: v.tipo,
          propietarioHabitual: v.propietarioOConductor,
          totalSiniestros: 0,
          siniestros: [],
        });
      }

      const item = map.get(key)!;
      item.totalSiniestros += 1;
      item.siniestros.push(v);
      if (v.propietarioOConductor && v.propietarioOConductor !== 'S/D') {
        item.propietarioHabitual = v.propietarioOConductor;
      }
    });

    return Array.from(map.values()).sort((a, b) => b.totalSiniestros - a.totalSiniestros);
  }, [vehiculosConsolidados]);

  // Conteo de vehículos con múltiples siniestros
  const totalMultiplesSiniestros = useMemo(() => {
    return vehiculosAgrupados.filter((v) => v.totalSiniestros > 1).length;
  }, [vehiculosAgrupados]);

  // Tipos únicos para filtro
  const tiposUnicos = useMemo(() => {
    const set = new Set<string>();
    vehiculosConsolidados.forEach((v) => {
      if (v.tipo) set.add(v.tipo);
    });
    return Array.from(set);
  }, [vehiculosConsolidados]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroLesion !== 'todas') count++;
    if (filtroTipo !== 'todos') count++;
    if (filtroAnio !== 'todos') count++;
    if (fechaDesde) count++;
    if (fechaHasta) count++;
    if (soloMultiples) count++;
    return count;
  }, [searchTerm, filtroLesion, filtroTipo, filtroAnio, fechaDesde, fechaHasta, soloMultiples]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroLesion('todas');
    setFiltroTipo('todos');
    setFiltroAnio('todos');
    setFechaDesde('');
    setFechaHasta('');
    setSoloMultiples(false);
  };

  // Filtrado agrupado
  const filteredAgrupados = useMemo(() => {
    return vehiculosAgrupados.filter((v) => {
      const term = searchTerm.toLowerCase();
      const matchSearch =
        !term ||
        (v.dominio || '').toLowerCase().includes(term) ||
        (v.tipo || '').toLowerCase().includes(term) ||
        (v.propietarioHabitual || '').toLowerCase().includes(term) ||
        v.siniestros.some(
          (s) =>
            (s.intervencionHecho || '').toLowerCase().includes(term) ||
            (s.inspeccionLugar || '').toLowerCase().includes(term) ||
            (s.intervencionCodigo || '').toLowerCase().includes(term) ||
            (s.zonaContacto || '').toLowerCase().includes(term)
        );

      const matchTipo = filtroTipo === 'todos' || (v.tipo || '').toLowerCase().includes(filtroTipo.toLowerCase());

      const matchLesion =
        filtroLesion === 'todas' ||
        v.siniestros.some((s) => (s.lesiones || '').toLowerCase().includes(filtroLesion.toLowerCase()));

      const matchAnio =
        filtroAnio === 'todos' ||
        v.siniestros.some((s) => s.inspeccionFecha && s.inspeccionFecha.startsWith(filtroAnio));

      const matchDesde =
        !fechaDesde || v.siniestros.some((s) => s.inspeccionFecha && s.inspeccionFecha >= fechaDesde);
      const matchHasta =
        !fechaHasta || v.siniestros.some((s) => s.inspeccionFecha && s.inspeccionFecha <= fechaHasta);

      const matchMultiples = !soloMultiples || v.totalSiniestros > 1;

      return matchSearch && matchTipo && matchLesion && matchAnio && matchDesde && matchHasta && matchMultiples;
    });
  }, [vehiculosAgrupados, searchTerm, filtroTipo, filtroLesion, filtroAnio, fechaDesde, fechaHasta, soloMultiples]);

  // Filtrado de lista detallada
  const filteredListDetallada = useMemo(() => {
    return vehiculosConsolidados.filter((v) => {
      const term = searchTerm.toLowerCase();
      const matchSearch =
        !term ||
        (v.dominio || '').toLowerCase().includes(term) ||
        (v.identificador || '').toLowerCase().includes(term) ||
        (v.tipo || '').toLowerCase().includes(term) ||
        (v.propietarioOConductor || '').toLowerCase().includes(term) ||
        (v.intervencionHecho || '').toLowerCase().includes(term) ||
        (v.inspeccionLugar || '').toLowerCase().includes(term) ||
        (v.intervencionCodigo || '').toLowerCase().includes(term);

      const matchTipo = filtroTipo === 'todos' || (v.tipo || '').toLowerCase().includes(filtroTipo.toLowerCase());

      const vLes = (v.lesiones || '').toLowerCase();
      const matchLesion =
        filtroLesion === 'todas' ||
        (filtroLesion === 'ileso' && vLes.includes('ileso')) ||
        (filtroLesion === 'fallec' && (vLes.includes('fallec') || vLes.includes('óbito'))) ||
        (filtroLesion === 'lesionado' && !vLes.includes('ileso'));

      const matchAnio =
        filtroAnio === 'todos' || (v.inspeccionFecha && v.inspeccionFecha.startsWith(filtroAnio));

      const matchDesde = !fechaDesde || (v.inspeccionFecha && v.inspeccionFecha >= fechaDesde);
      const matchHasta = !fechaHasta || (v.inspeccionFecha && v.inspeccionFecha <= fechaHasta);

      return matchSearch && matchTipo && matchLesion && matchAnio && matchDesde && matchHasta;
    });
  }, [vehiculosConsolidados, searchTerm, filtroTipo, filtroLesion, filtroAnio, fechaDesde, fechaHasta]);

  const agrupadosPagination = usePagination(filteredAgrupados, 20);
  const detalladaPagination = usePagination(filteredListDetallada, 20);

  const vehiculosStats = useMemo(() => {
    const kpis: StatKpiItem[] = [
      {
        label: 'Rodados Únicos',
        value: vehiculosAgrupados.length,
        detail: `${vehiculosConsolidados.length} participaciones en siniestros`,
        tone: 'navy',
      },
      {
        label: 'Siniestros Múltiples',
        value: totalMultiplesSiniestros,
        detail: 'Rodados en >1 intervención',
        tone: 'rose',
      },
      {
        label: 'Tipos de Rodado',
        value: tiposUnicos.length,
        detail: 'Categorías intervinientes',
        tone: 'amber',
      },
      {
        label: 'Con Lesiones Graves/Óbito',
        value: vehiculosConsolidados.filter((v) => {
          const l = (v.lesiones || '').toLowerCase();
          return l.includes('fallec') || l.includes('óbito') || l.includes('grave');
        }).length,
        detail: 'Según planilla vial',
        tone: 'blue',
      },
    ];

    const byTipo = new Map<string, number>();
    const byLesion = new Map<string, number>();
    vehiculosConsolidados.forEach((v) => {
      const t = v.tipo || 'Vehículo';
      byTipo.set(t, (byTipo.get(t) || 0) + 1);
      const l = v.lesiones || 'Sin datos';
      byLesion.set(l, (byLesion.get(l) || 0) + 1);
    });

    const charts: StatChartConfig[] = [
      {
        id: 'vehiculos-tipo',
        title: 'Rodados por Categoría',
        subtitle: 'Frecuencia de participación en siniestros',
        type: 'bar',
        data: Array.from(byTipo.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
        valueLabel: 'Rodados',
        primaryColor: '#b45309',
      },
      {
        id: 'vehiculos-lesiones',
        title: 'Gravedad / Lesiones Declaradas',
        subtitle: 'Resultado asociado a ocupantes',
        type: 'donut',
        data: Array.from(byLesion.entries())
          .map(([name, value]) => ({ name, value }))
          .sort((a, b) => b.value - a.value),
      },
    ];

    return { kpis, charts };
  }, [vehiculosAgrupados.length, vehiculosConsolidados, totalMultiplesSiniestros, tiposUnicos.length]);

  // Exportar a PDF con KPIs y gráficos
  const handleExportPdf = () => {
    requestPdfExport({
      title: 'Registro Centralizado de Vehículos en Siniestros',
      fileName: `SISPOL_Registro_Vehiculos_${new Date().toISOString().slice(0, 10)}.pdf`,
      defaultOrientation: 'landscape',
      defaultPaperSize: 'a4',
      buildDoc: ({ orientation, paperSize }) => {
        const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
        let curY = drawPoliceHeader(
          doc,
          config,
          'REGISTRO CENTRALIZADO DE VEHÍCULOS / RODADOS EN SINIESTROS VIALES',
          10
        );

        curY = drawExecutiveKpiStrip(
          doc,
          curY + 1,
          [
            { label: 'Rodados Únicos', value: filteredAgrupados.length, subtitle: 'En vista agrupada', accentColor: [17, 38, 77] },
            { label: 'Participaciones', value: filteredListDetallada.length, subtitle: 'Siniestros detallados', accentColor: [180, 83, 9] },
            { label: 'Reincidentes', value: filteredAgrupados.filter((v) => v.totalSiniestros > 1).length, subtitle: 'Múltiples siniestros', accentColor: [220, 38, 38] },
            { label: 'Tipos Registrados', value: new Set(filteredListDetallada.map((v) => v.tipo)).size, subtitle: 'Categorías vehiculares', accentColor: [15, 118, 110] },
          ],
          10
        );

        const mapTipo = new Map<string, number>();
        const mapLes = new Map<string, number>();
        filteredListDetallada.forEach((v) => {
          mapTipo.set(v.tipo || 'Vehículo', (mapTipo.get(v.tipo || 'Vehículo') || 0) + 1);
          mapLes.set(v.lesiones || 'Sin datos', (mapLes.get(v.lesiones || 'Sin datos') || 0) + 1);
        });
        const imgTipo = renderBarChartPng(
          Array.from(mapTipo.entries()).map(([label, value]) => ({ label, value })),
          { barColor: '#b45309' }
        );
        const imgLes = renderDonutChartPng(
          Array.from(mapLes.entries()).map(([label, value]) => ({ label, value })),
          { centerLabel: 'RODADOS' }
        );
        curY = drawChartSectionGrid(
          doc,
          curY,
          [
            { title: 'Rodados por Categoría', subtitle: 'Participación en hechos viales', imageDataUrl: imgTipo },
            { title: 'Lesiones Declaradas', subtitle: 'Gravedad en siniestros', imageDataUrl: imgLes },
          ],
          10
        );

        if (modoOrganizacion === 'agrupado') {
          const rows = filteredAgrupados.map((v, i) => [
            i + 1,
            v.dominio,
            v.tipo,
            v.propietarioHabitual,
            `${v.totalSiniestros} siniestro(s)`,
            v.siniestros.map((s) => `${s.inspeccionFecha}: ${s.intervencionHecho} (${s.zonaContacto} - ${s.lesiones})`).join('\n'),
          ]);

          autoTable(doc, {
            startY: curY + 1,
            head: [['#', 'Dominio/Patente', 'Tipo de Rodado', 'Titular / Conductor', 'Total Siniestros', 'Historial de Intervenciones']],
            body: rows,
            styles: { fontSize: 7.5, cellPadding: 2 },
            headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
            columnStyles: {
              0: { cellWidth: 8 },
              1: { cellWidth: 26, fontStyle: 'bold' },
              2: { cellWidth: 28 },
              3: { cellWidth: 38 },
              4: { cellWidth: 24, fontStyle: 'bold' },
              5: { cellWidth: 'auto' },
            },
            didDrawPage: () => {
              drawPoliceFooter(doc, config);
            },
          });
        } else {
          const rows = filteredListDetallada.map((v, i) => [
            i + 1,
            v.dominio,
            v.identificador,
            v.tipo,
            v.propietarioOConductor,
            v.circulacion,
            v.zonaContacto,
            v.lesiones,
            v.inspeccionFecha,
          ]);

          autoTable(doc, {
            startY: curY + 1,
            head: [['#', 'Dominio', 'Identificador', 'Tipo', 'Propietario / Conductor', 'Circulación', 'Zona Contacto', 'Lesiones', 'Fecha']],
            body: rows,
            styles: { fontSize: 7.5, cellPadding: 2 },
            headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255], fontStyle: 'bold' },
            didDrawPage: () => {
              drawPoliceFooter(doc, config);
            },
          });
        }

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5 animate-in fade-in duration-200">
      {/* Header Institucional */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Car className="w-6 h-6 text-amber-700" />
              <span>Vehículos (Rodados Intervinientes en Siniestros Viales)</span>
            </h1>
            <span className="bg-amber-100 text-amber-950 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {vehiculosAgrupados.length} vehículos registrados
            </span>
            {totalMultiplesSiniestros > 0 && (
              <span className="bg-red-100 text-red-900 text-xs px-2.5 py-0.5 rounded-full font-bold border border-red-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-red-700" />
                <span>{totalMultiplesSiniestros} con siniestros múltiples</span>
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Consolidación de automóviles, motovehículos y rodados peritados en colisiones, despistes y siniestros de tránsito.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Selector de Modo de Organización */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-600 text-xs">
            <button
              onClick={() => setModoOrganizacion('agrupado')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                modoOrganizacion === 'agrupado'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'hover:text-slate-900 text-slate-600'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Historial por Vehículo</span>
            </button>
            <button
              onClick={() => setModoOrganizacion('detallado')}
              className={`px-2.5 py-1 rounded-md font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                modoOrganizacion === 'detallado'
                  ? 'bg-amber-700 text-white shadow-xs'
                  : 'hover:text-slate-900 text-slate-600'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Detalle por Hecho</span>
            </button>
          </div>

          {/* Alternancia de vistas */}
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1 text-slate-600">
            <button
              onClick={() => setViewMode('cards')}
              title="Vista de Tarjetas"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'cards' ? 'bg-white text-amber-800 shadow-xs' : 'hover:text-slate-900'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('table')}
              title="Vista de Tabla"
              className={`p-1.5 rounded-md cursor-pointer ${
                viewMode === 'table' ? 'bg-white text-amber-800 shadow-xs' : 'hover:text-slate-900'
              }`}
            >
              <TableIcon className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMostrarStats((prev) => !prev)}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mostrarStats
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white hover:bg-slate-50 text-slate-700 border-slate-300'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Estadísticas</span>
          </button>

          <button
            onClick={handleExportPdf}
            className="flex items-center gap-1.5 bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-xs transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar PDF</span>
          </button>
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Vehículos en Siniestros"
          subtitle="Composición por tipo de rodado, reincidencia y gravedad declarada"
          kpis={vehiculosStats.kpis}
          charts={vehiculosStats.charts}
          onExportPdf={handleExportPdf}
          exportPdfLabel="Exportar Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Barra de Filtros y Búsqueda Colapsable */}
      <CollapsibleFilterBar
        title="Búsqueda y Filtros de Vehículos y Rodados"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span className="text-slate-500 text-[11px]">
            Mostrando{' '}
            <strong className="text-slate-800">
              {modoOrganizacion === 'agrupado' ? filteredAgrupados.length : filteredListDetallada.length}
            </strong>{' '}
            {modoOrganizacion === 'agrupado' ? 'vehículos' : 'siniestros'}
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Buscador */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Dominio/Patente, Tipo, Titular o Lugar..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-600"
            />
          </div>

          <SearchableSelect
            size="sm"
            value={filtroTipo}
            onChange={setFiltroTipo}
            options={[
              { value: 'todos', label: 'Todos los Tipos de Rodado' },
              ...tiposUnicos.map((t) => ({ value: t, label: t })),
            ]}
            placeholder="Tipo de rodado..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroLesion}
            onChange={setFiltroLesion}
            options={[
              { value: 'todas', label: 'Todas las Lesiones' },
              { value: 'ileso', label: 'Ileso / Sin Lesiones' },
              { value: 'lesionado', label: 'Con Lesiones / Hospitalizados' },
              { value: 'fallec', label: 'Con Fallecido' },
            ]}
            placeholder="Lesiones..."
            allowCustom={false}
          />

          <SearchableSelect
            size="sm"
            value={filtroAnio}
            onChange={setFiltroAnio}
            options={[
              { value: 'todos', label: 'Todos los Años' },
              { value: '2026', label: 'Año 2026' },
              { value: '2025', label: 'Año 2025' },
              { value: '2024', label: 'Año 2024' },
            ]}
            placeholder="Año..."
            allowCustom={false}
          />

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              title="Fecha Siniestro Desde"
              className="w-full text-xs px-2 py-2 rounded-lg border border-slate-300 text-slate-700"
            />
            <span className="text-slate-400 text-[11px]">a</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              title="Fecha Siniestro Hasta"
              className="w-full text-xs px-2 py-2 rounded-lg border border-slate-300 text-slate-700"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSoloMultiples(!soloMultiples)}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-colors cursor-pointer border ${
                soloMultiples
                  ? 'bg-red-600 text-white border-red-700 shadow-xs'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <AlertTriangle className={`w-3.5 h-3.5 ${soloMultiples ? 'text-white' : 'text-red-600'}`} />
              <span>Solo rodados en múltiples siniestros ({totalMultiplesSiniestros})</span>
            </button>

            {modoOrganizacion === 'agrupado' && (
              <div className="flex items-center gap-1.5 text-[11px] text-slate-600">
                <button
                  type="button"
                  onClick={expandAll}
                  className="hover:text-amber-900 font-semibold cursor-pointer underline"
                >
                  Expandir Todos
                </button>
                <span>•</span>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="hover:text-amber-900 font-semibold cursor-pointer underline"
                >
                  Colapsar Todos
                </button>
              </div>
            )}
          </div>
        </div>
      </CollapsibleFilterBar>

      {/* Contenido: MODO HISTORIAL AGRUPADO POR VEHÍCULO */}
      {modoOrganizacion === 'agrupado' && (
        <>
          {filteredAgrupados.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Car className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-slate-800 text-sm">No se encontraron vehículos</h3>
              <p className="text-xs text-slate-500 mt-1">Ajuste los filtros o registre un hecho de Seguridad Vial.</p>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {agrupadosPagination.paginatedItems.map((v) => {
                const isExpanded = expandedKeys.has(v.key);
                const hasMultiple = v.totalSiniestros > 1;

                return (
                  <div
                    key={v.key}
                    className={`bg-white rounded-2xl border transition-all shadow-xs flex flex-col overflow-hidden ${
                      hasMultiple
                        ? 'border-red-300 hover:border-red-400 ring-1 ring-red-200/50'
                        : 'border-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {/* Header del Vehículo */}
                    <div className="p-4 bg-gradient-to-r from-amber-50/50 to-white border-b border-slate-100 flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
                            hasMultiple
                              ? 'bg-red-100 text-red-900 border border-red-300'
                              : 'bg-amber-100 text-amber-900 border border-amber-200'
                          }`}
                        >
                          <Car className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black text-sm font-mono tracking-wider text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                              {v.dominio}
                            </span>
                            <span className="text-xs font-semibold text-slate-600">
                              {v.tipo}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1">
                            Titular / Conductor: <strong className="text-slate-800">{v.propietarioHabitual}</strong>
                          </div>
                        </div>
                      </div>

                      <span
                        className={`text-[11px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1 border shrink-0 ${
                          hasMultiple
                            ? 'bg-red-600 text-white border-red-700 shadow-xs'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {hasMultiple && <AlertTriangle className="w-3 h-3 text-white" />}
                        <span>{v.totalSiniestros} {v.totalSiniestros === 1 ? 'Siniestro' : 'Siniestros'}</span>
                      </span>
                    </div>

                    {/* Historial Desplegable */}
                    <div className="p-4 flex-1 space-y-2">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-700">
                        <span className="flex items-center gap-1 text-slate-600">
                          <History className="w-3.5 h-3.5 text-amber-800" />
                          <span>Historial de Hechos / Siniestros ({v.siniestros.length})</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleExpand(v.key)}
                          className="text-amber-800 hover:text-amber-950 font-bold flex items-center gap-1 cursor-pointer text-[11px]"
                        >
                          <span>{isExpanded ? 'Ocultar Detalle' : 'Ver Detalle'}</span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Lista de Siniestros */}
                      <div className="space-y-2 pt-1">
                        {(isExpanded ? v.siniestros : v.siniestros.slice(0, 1)).map((s, sIdx) => (
                          <div
                            key={s.id || sIdx}
                            className={`p-3 rounded-xl border text-xs space-y-1.5 transition-all ${
                              sIdx === 0 && !isExpanded
                                ? 'bg-white border-slate-200'
                                : 'bg-slate-50 border-slate-200 hover:border-amber-300'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-blue-900 font-mono text-[11px] truncate">
                                {s.intervencionCodigo}
                              </span>
                              <span className="text-[10px] bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded font-mono shrink-0">
                                {s.inspeccionFecha} • {s.inspeccionHora}
                              </span>
                            </div>

                            <div className="font-bold text-slate-800 text-[11px] leading-tight">
                              {s.intervencionHecho}
                            </div>

                            <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-600 bg-white p-2 rounded border border-slate-200">
                              <div>
                                <span className="text-slate-400 font-medium">Impacto / Daños:</span>{' '}
                                <strong className="text-slate-800 block truncate">{s.zonaContacto}</strong>
                              </div>
                              <div>
                                <span className="text-slate-400 font-medium">Lesiones:</span>{' '}
                                <strong className="text-red-700 block truncate">{s.lesiones}</strong>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 text-[10px] text-slate-500 pt-1">
                              <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate">{s.inspeccionLugar}</span>
                              <span className="text-slate-400 font-mono">({s.identificador})</span>
                            </div>
                          </div>
                        ))}

                        {!isExpanded && v.siniestros.length > 1 && (
                          <button
                            type="button"
                            onClick={() => toggleExpand(v.key)}
                            className="w-full text-center py-1 text-[11px] text-amber-800 hover:text-amber-950 font-bold bg-amber-50/60 rounded-lg border border-amber-200 cursor-pointer"
                          >
                            + {v.siniestros.length - 1} siniestro(s) más. Clic para ver historial completo.
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* Vista de Tabla Agrupada */
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3">Dominio / Patente</th>
                      <th className="py-3 px-3">Tipo de Rodado</th>
                      <th className="py-3 px-3">Titular / Conductor</th>
                      <th className="py-3 px-3">Siniestros</th>
                      <th className="py-3 px-3">Último Hecho</th>
                      <th className="py-3 px-3 text-right">Acción</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {agrupadosPagination.paginatedItems.map((v) => {
                      const isExpanded = expandedKeys.has(v.key);
                      const hasMultiple = v.totalSiniestros > 1;

                      return (
                        <React.Fragment key={v.key}>
                          <tr className={`hover:bg-slate-50 transition-colors ${hasMultiple ? 'bg-red-50/20' : ''}`}>
                            <td className="py-3 px-3 font-mono font-bold text-slate-900">
                              {v.dominio}
                            </td>
                            <td className="py-3 px-3 text-slate-700">{v.tipo}</td>
                            <td className="py-3 px-3 text-slate-700">{v.propietarioHabitual}</td>
                            <td className="py-3 px-3">
                              <span
                                className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full inline-flex items-center gap-1 border ${
                                  hasMultiple
                                    ? 'bg-red-600 text-white border-red-700'
                                    : 'bg-amber-100 text-amber-900 border-amber-200'
                                }`}
                              >
                                {hasMultiple && <AlertTriangle className="w-2.5 h-2.5" />}
                                <span>{v.totalSiniestros} siniestros</span>
                              </span>
                            </td>
                            <td className="py-3 px-3 text-slate-600 max-w-xs truncate">
                              {v.siniestros[0]?.intervencionHecho} ({v.siniestros[0]?.inspeccionFecha})
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => toggleExpand(v.key)}
                                className="text-amber-800 hover:text-amber-950 font-bold text-[11px] cursor-pointer"
                              >
                                {isExpanded ? 'Ocultar' : 'Ver Historial'}
                              </button>
                            </td>
                          </tr>

                          {isExpanded && (
                            <tr className="bg-amber-50/30">
                              <td colSpan={6} className="p-3 pl-8">
                                <div className="space-y-2 border-l-2 border-amber-600 pl-3">
                                  <div className="text-[11px] font-bold text-slate-800">
                                    Detalle de siniestros viales registrados ({v.siniestros.length}):
                                  </div>
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                    {v.siniestros.map((s, i) => (
                                      <div key={i} className="bg-white p-2.5 rounded-lg border border-amber-200 text-xs space-y-1">
                                        <div className="flex items-center justify-between font-mono text-[10px]">
                                          <span className="font-bold text-blue-900">{s.intervencionCodigo}</span>
                                          <span className="text-slate-500">{s.inspeccionFecha} {s.inspeccionHora}</span>
                                        </div>
                                        <div className="font-semibold text-slate-800 text-[11px]">{s.intervencionHecho}</div>
                                        <div className="text-[10px] text-slate-600">
                                          Daños: <strong>{s.zonaContacto}</strong> • Lesiones: <strong className="text-red-700">{s.lesiones}</strong>
                                        </div>
                                        <div className="text-[10px] text-slate-500">
                                          Lugar: {s.inspeccionLugar}
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          <PaginationBar
            totalItems={agrupadosPagination.totalItems}
            currentPage={agrupadosPagination.currentPage}
            pageSize={agrupadosPagination.pageSize}
            totalPages={agrupadosPagination.totalPages}
            onPageChange={agrupadosPagination.setCurrentPage}
            onPageSizeChange={agrupadosPagination.setPageSize}
            itemLabel="vehículos"
          />
        </>
      )}

      {/* Contenido: MODO DETALLADO POR HECHO */}
      {modoOrganizacion === 'detallado' && (
        <>
          {filteredListDetallada.length === 0 ? (
            <div className="bg-white p-12 text-center rounded-2xl border border-slate-200">
              <Car className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <h3 className="font-bold text-slate-800 text-sm">No hay registros de vehículos</h3>
            </div>
          ) : viewMode === 'cards' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {detalladaPagination.paginatedItems.map((v) => (
                <div
                  key={v.id}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs hover:border-amber-400 transition-all space-y-3 flex flex-col justify-between text-xs"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-2.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-xs bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                            {v.dominio}
                          </span>
                          <span className="font-bold text-amber-900">{v.identificador}</span>
                        </div>
                        <h4 className="font-semibold text-xs text-slate-800 mt-1">{v.tipo}</h4>
                      </div>
                      <span className="text-[10px] font-mono text-slate-500">{v.inspeccionFecha}</span>
                    </div>

                    <div className="space-y-1.5 text-slate-600">
                      <div>
                        <span className="font-semibold text-slate-500">Propietario / Conductor:</span>{' '}
                        <strong className="text-slate-800">{v.propietarioOConductor}</strong>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Impacto / Daños:</span>{' '}
                        <span className="font-medium text-slate-800">{v.zonaContacto}</span>
                      </div>
                      <div>
                        <span className="font-semibold text-slate-500">Lesiones:</span>{' '}
                        <strong className="text-red-700">{v.lesiones}</strong>
                      </div>
                      <div className="flex items-center gap-1 text-[11px] text-slate-500 pt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{v.inspeccionLugar}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span className="font-bold text-blue-900">{v.intervencionCodigo}</span>
                    <span>{v.grupoGuardia}</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900 text-white uppercase text-[10px] tracking-wider">
                      <th className="py-3 px-3">#</th>
                      <th className="py-3 px-3">Dominio</th>
                      <th className="py-3 px-3">Identificador</th>
                      <th className="py-3 px-3">Tipo de Rodado</th>
                      <th className="py-3 px-3">Propietario / Conductor</th>
                      <th className="py-3 px-3">Impacto / Contacto</th>
                      <th className="py-3 px-3">Lesiones</th>
                      <th className="py-3 px-3">Fecha y Lugar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {detalladaPagination.paginatedItems.map((v, idx) => (
                      <tr key={v.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-2.5 px-3 font-mono text-slate-400">
                          {(detalladaPagination.currentPage - 1) * detalladaPagination.pageSize + idx + 1}
                        </td>
                        <td className="py-2.5 px-3 font-mono font-bold text-slate-900">{v.dominio}</td>
                        <td className="py-2.5 px-3 font-bold text-amber-900">{v.identificador}</td>
                        <td className="py-2.5 px-3 text-slate-700">{v.tipo}</td>
                        <td className="py-2.5 px-3 text-slate-800">{v.propietarioOConductor}</td>
                        <td className="py-2.5 px-3 text-slate-700">{v.zonaContacto}</td>
                        <td className="py-2.5 px-3 font-semibold text-red-700">{v.lesiones}</td>
                        <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px]">
                          {v.inspeccionFecha} • {v.inspeccionLugar}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <PaginationBar
            totalItems={detalladaPagination.totalItems}
            currentPage={detalladaPagination.currentPage}
            pageSize={detalladaPagination.pageSize}
            totalPages={detalladaPagination.totalPages}
            onPageChange={detalladaPagination.setCurrentPage}
            onPageSizeChange={detalladaPagination.setPageSize}
            itemLabel="siniestros"
          />
        </>
      )}
    </div>
  );
};
