import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AccidentologiaRegistro,
  ActaCambioJefe,
  AvisoNovedad,
  CasoFaltaOficio,
  CharlaAcademia,
  CharlaPrevencion,
  ConfiguracionSistema,
  DelegacionPolicial,
  ExpedienteJudicial,
  FolioAsignado,
  ForenseTurno,
  GrupoPersonal,
  InformeTecnico,
  InspeccionOcular,
  IntervencionParte,
  InventarioBien,
  LicenciadoTurno,
  LicenciaPolicial,
  MemoNota,
  MovilPolicial,
  ParteNovedadesGuardia,
  Personal,
  RecargoOperativo,
  ReparacionDependencia,
  EntregaElemento,
  UsuarioSistema,
} from '../types/police';
import { drawPoliceFooter, drawPoliceHeader } from './pdfService';
import {
  requestPdfExport,
  resolveJsPdfFormat,
  resolveJsPdfOrientation,
} from './pdfExportBus';
import {
  drawChartSectionGrid,
  drawExecutiveKpiStrip,
  renderBarChartPng,
  renderDonutChartPng,
} from '../utils/pdfChartUtils';
import { formatFechaDDMMAAAA } from '../components/charlas/CharlaModal';
import {
  formatResumenPersonalPolicialReporte,
  getPersonalPolicialEfectivos,
} from '../utils/personalPolicialUtils';

export type ModuloReporteGeneralId =
  | 'consolidado'
  | 'personal'
  | 'grupos'
  | 'licencias'
  | 'recargos'
  | 'guardias'
  | 'intervenciones'
  | 'inspecciones'
  | 'causas-policiales'
  | 'accidentologia'
  | 'expedientes'
  | 'falta-oficio'
  | 'informes-tecnicos'
  | 'forense'
  | 'licenciados'
  | 'numerario'
  | 'memos-notas'
  | 'moviles'
  | 'inventario'
  | 'reparaciones-dependencia'
  | 'entregas-elementos'
  | 'charlas-prevencion'
  | 'charlas-academia'
  | 'novedades-delegaciones'
  | 'usuarios';

export interface ModuloReporteGeneralCatalogItem {
  id: ModuloReporteGeneralId;
  label: string;
  desc: string;
}

export const MODULOS_REPORTE_GENERAL: ModuloReporteGeneralCatalogItem[] = [
  {
    id: 'consolidado',
    label: 'Consolidado General Multi-Delegación (Todos los Módulos)',
    desc: 'Matriz comparativa completa de actividad en todas las delegaciones',
  },
  { id: 'personal', label: 'Personal y Legajos', desc: 'Dotación activa, jerarquías y situación' },
  { id: 'grupos', label: 'Grupos de Guardia', desc: 'Secciones y personal asignado' },
  { id: 'licencias', label: 'Licencia Policial', desc: 'Licencias otorgadas y vigentes' },
  { id: 'recargos', label: 'Recargos Operativos', desc: 'Servicios extraordinarios por delegación' },
  { id: 'guardias', label: 'Parte de Novedades de Guardia', desc: 'Libros diarios y novedades' },
  { id: 'intervenciones', label: 'Intervenciones Periciales', desc: 'LC y siniestros en guardias' },
  { id: 'inspecciones', label: 'Inspecciones Oculares (I.O.)', desc: 'Actas criminalísticas realizadas' },
  { id: 'causas-policiales', label: 'Causas c/ Personal Policial', desc: 'Hechos con efectivos involucrados' },
  { id: 'accidentologia', label: 'Accidentología Vial Policial', desc: 'Siniestros con personal policial' },
  { id: 'expedientes', label: 'Expedientes Judiciales', desc: 'Oficios, requerimientos y elevación' },
  { id: 'falta-oficio', label: 'Casos Falta de Oficio', desc: 'Actuaciones preliminares pendientes/agrupadas' },
  { id: 'informes-tecnicos', label: 'Informes Técnicos Periciales', desc: 'Dictámenes y estado de elevación' },
  { id: 'forense', label: 'Forense Policial', desc: 'Turnos médicos y examinados' },
  { id: 'licenciados', label: 'Personal Licenciado', desc: 'Profesionales y licenciados registrados' },
  { id: 'numerario', label: 'Control de Folios', desc: 'Folios asignados por delegación' },
  { id: 'memos-notas', label: 'Memos y Notas', desc: 'Memorándums, Nota V, Notas y anexos' },
  { id: 'moviles', label: 'Parque Automotor', desc: 'Flota vehicular y estado operativo' },
  { id: 'inventario', label: 'Inventario y Cambio de Jefe', desc: 'Bienes patrimoniales y actas de relevo' },
  { id: 'reparaciones-dependencia', label: 'Reparaciones y Mantenimiento Edilicio', desc: 'Obras, arreglos y mejoras de dependencias' },
  { id: 'entregas-elementos', label: 'Entrega de Elementos', desc: 'Provisión de insumos a delegaciones y oficinas' },
  { id: 'charlas-prevencion', label: 'Charlas y Prevención Comunitaria', desc: 'Agenda y actividades preventivas' },
  { id: 'charlas-academia', label: 'Charlas de Academia', desc: 'Academias internas, grupos e informes' },
  { id: 'novedades-delegaciones', label: 'Novedades y Avisos Inter-Delegaciones', desc: 'Comunicaciones y traslados' },
  { id: 'usuarios', label: 'Usuarios del Sistema', desc: 'Cuentas registradas por delegación' },
];

export interface ReporteGeneralDataset {
  delegacionesList: DelegacionPolicial[];
  personalList: Personal[];
  gruposList: GrupoPersonal[];
  licenciasPolicialesList: LicenciaPolicial[];
  recargosList: RecargoOperativo[];
  partesGuardiaList: ParteNovedadesGuardia[];
  intervencionesList: IntervencionParte[];
  inspeccionesList: InspeccionOcular[];
  accidentologiaList: AccidentologiaRegistro[];
  expedientesList: ExpedienteJudicial[];
  casosFaltaOficioList: CasoFaltaOficio[];
  informesTecnicosList: InformeTecnico[];
  forensesList: ForenseTurno[];
  licenciadosList: LicenciadoTurno[];
  foliosList: FolioAsignado[];
  memosNotasList: MemoNota[];
  movilesList: MovilPolicial[];
  inventarioBienesList: InventarioBien[];
  actasCambioJefeList: ActaCambioJefe[];
  reparacionesDependenciaList: ReparacionDependencia[];
  entregasElementosList: EntregaElemento[];
  charlasList: CharlaPrevencion[];
  charlasAcademiaList: CharlaAcademia[];
  novedadesList: AvisoNovedad[];
  usuariosList: UsuarioSistema[];
}

function getDelName(delegacionesMap: Map<string, DelegacionPolicial>, delId?: string, fallbackName?: string): string {
  const effective = delId || 'del-laguna-blanca';
  const found = delegacionesMap.get(effective);
  if (found) return found.siglas ? `${found.siglas} - ${found.ciudad || found.nombre}` : found.nombre;
  if (fallbackName) return fallbackName;
  return effective;
}

function filterByDelAndDate<T>(
  list: T[],
  allowedDelSet: Set<string>,
  getDelId: (item: T) => string | undefined,
  getDate: (item: T) => string | undefined,
  fechaDesde?: string,
  fechaHasta?: string
): T[] {
  return (list || []).filter((item) => {
    const dId = getDelId(item) || 'del-laguna-blanca';
    if (!allowedDelSet.has(dId)) return false;
    if (fechaDesde || fechaHasta) {
      const rawDate = (getDate(item) || '').slice(0, 10);
      if (!rawDate) return false;
      if (fechaDesde && rawDate < fechaDesde) return false;
      if (fechaHasta && rawDate > fechaHasta) return false;
    }
    return true;
  });
}

export function generarPdfReporteGeneralDelegaciones(params: {
  moduloId: ModuloReporteGeneralId;
  selectedDelegacionIds: string[];
  fechaDesde?: string;
  fechaHasta?: string;
  dataset: ReporteGeneralDataset;
  config: ConfiguracionSistema;
  solicitadoPor?: string;
}) {
  const { moduloId, selectedDelegacionIds, fechaDesde, fechaHasta, dataset, config, solicitadoPor } = params;
  const allowedDelSet = new Set(selectedDelegacionIds);
  const delegacionesSel = dataset.delegacionesList.filter((d) => allowedDelSet.has(d.id));
  const delMap = new Map(dataset.delegacionesList.map((d) => [d.id, d]));

  const moduloMeta =
    MODULOS_REPORTE_GENERAL.find((m) => m.id === moduloId) || MODULOS_REPORTE_GENERAL[0];

  const periodoStr =
    fechaDesde || fechaHasta
      ? `Período: ${fechaDesde ? formatFechaDDMMAAAA(fechaDesde) : 'Inicio'} al ${
          fechaHasta ? formatFechaDDMMAAAA(fechaHasta) : 'Actualidad'
        }`
      : 'Período: Histórico completo';

  const delResumenStr =
    delegacionesSel.length === dataset.delegacionesList.length
      ? `Todas las Delegaciones (${delegacionesSel.length})`
      : `${delegacionesSel.length} Delegación(es) seleccionada(s)`;

  requestPdfExport({
    title: `Reporte General Multi-Delegación · ${moduloMeta.label}`,
    fileName: `SisPol_ReporteGeneral_${moduloId}_${new Date().toISOString().slice(0, 10)}.pdf`,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc: (opts) => {
      const doc = new jsPDF(
        resolveJsPdfOrientation(opts.orientation),
        'mm',
        resolveJsPdfFormat(opts.paperSize)
      );

      let y = drawPoliceHeader(
        doc,
        config,
        `REPORTE GENERAL MULTI-DELEGACIÓN — ${moduloMeta.label.toUpperCase()}`
      );

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `${delResumenStr}  |  ${periodoStr}${solicitadoPor ? `  |  Emitido por: ${solicitadoPor}` : ''}`,
        14,
        y + 1
      );
      y += 5;

      // Filtrado común por delegación y rango de fechas
      const persF = filterByDelAndDate(dataset.personalList, allowedDelSet, (x) => x.delegacionId, () => undefined);
      const grpsF = filterByDelAndDate(dataset.gruposList, allowedDelSet, (x) => x.delegacionId, (x) => x.createdAt);
      const licsF = filterByDelAndDate(dataset.licenciasPolicialesList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaSalida);
      const recsF = filterByDelAndDate(dataset.recargosList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha);
      const guardiasF = filterByDelAndDate(dataset.partesGuardiaList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaInicio);
      const intsF = filterByDelAndDate(
        dataset.intervencionesList,
        allowedDelSet,
        (x) => (x as any).delegacionId,
        (x) => x.inspeccionFecha || (x as any).fecha || x.createdAt,
        fechaDesde,
        fechaHasta
      );
      const inspsF = filterByDelAndDate(dataset.inspeccionesList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const accF = filterByDelAndDate(dataset.accidentologiaList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const expF = filterByDelAndDate(dataset.expedientesList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaRegistro, fechaDesde, fechaHasta);
      const cfoF = filterByDelAndDate(dataset.casosFaltaOficioList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaRegistro, fechaDesde, fechaHasta);
      const infF = filterByDelAndDate(dataset.informesTecnicosList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const forF = filterByDelAndDate(dataset.forensesList, allowedDelSet, (x) => x.delegacionId, () => undefined);
      const licdF = filterByDelAndDate(dataset.licenciadosList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha || x.createdAt, fechaDesde, fechaHasta);
      const folF = filterByDelAndDate(dataset.foliosList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaAsignacion, fechaDesde, fechaHasta);
      const memF = filterByDelAndDate(dataset.memosNotasList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const movF = filterByDelAndDate(dataset.movilesList, allowedDelSet, (x) => x.delegacionId, () => undefined);
      const invF = filterByDelAndDate(dataset.inventarioBienesList, allowedDelSet, (x) => x.delegacionId, (x) => x.fechaAlta || x.createdAt, fechaDesde, fechaHasta);
      const actasF = filterByDelAndDate(dataset.actasCambioJefeList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const repDepF = filterByDelAndDate(dataset.reparacionesDependenciaList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const entF = (dataset.entregasElementosList || []).filter((e) => {
        const orig = e.delegacionId || 'del-laguna-blanca';
        const dest = e.destinoDelegacionId;
        const matchDel = allowedDelSet.has(orig) || (Boolean(dest) && allowedDelSet.has(dest!));
        if (!matchDel) return false;
        if (fechaDesde || fechaHasta) {
          const rawDate = (e.fecha || '').slice(0, 10);
          if (!rawDate) return false;
          if (fechaDesde && rawDate < fechaDesde) return false;
          if (fechaHasta && rawDate > fechaHasta) return false;
        }
        return true;
      });
      const chPrevF = filterByDelAndDate(dataset.charlasList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const chAcadF = filterByDelAndDate(dataset.charlasAcademiaList, allowedDelSet, (x) => x.delegacionId, (x) => x.fecha, fechaDesde, fechaHasta);
      const novF = dataset.novedadesList.filter((n) => {
        const o = n.origenDelegacionId || 'del-laguna-blanca';
        const d = n.destinoDelegacionId || n.destinatarioDelegacionId || '';
        const matchDel = allowedDelSet.has(o) || (d && allowedDelSet.has(d)) || d === 'todas';
        if (!matchDel) return false;
        if (fechaDesde || fechaHasta) {
          const f = (n.fechaHora || n.createdAt || '').slice(0, 10);
          if (!f) return false;
          if (fechaDesde && f < fechaDesde) return false;
          if (fechaHasta && f > fechaHasta) return false;
        }
        return true;
      });
      const usrsF = dataset.usuariosList.filter((u) => allowedDelSet.has(u.delegacionId || 'del-laguna-blanca'));

      if (moduloId === 'consolidado') {
        const rows = delegacionesSel.map((del) => {
          const id = del.id;
          const cntPers = persF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntGuard = guardiasF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntInt = intsF.filter((x) => ((x as any).delegacionId || 'del-laguna-blanca') === id).length;
          const cntIO = inspsF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntExp = expF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntCfo = cfoF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntInf = infF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntAcc = accF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntMov = movF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntInv = invF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntRepDep = repDepF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntEnt = entF.filter(
            (x) =>
              (x.delegacionId || 'del-laguna-blanca') === id ||
              (x.destinoTipo === 'Delegación Policial' && x.destinoDelegacionId === id)
          ).length;
          const cntCharlas =
            chPrevF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length +
            chAcadF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const cntMemos = memF.filter((x) => (x.delegacionId || 'del-laguna-blanca') === id).length;
          const totalAct =
            cntGuard + cntInt + cntIO + cntExp + cntCfo + cntInf + cntAcc + cntRepDep + cntEnt + cntCharlas + cntMemos;
          return {
            delLabel: del.siglas || del.ciudad || del.nombre,
            delNombre: del.nombre,
            cntPers,
            cntGuard,
            cntInt,
            cntIO,
            cntExp,
            cntCfo,
            cntInf,
            cntAcc,
            cntMov,
            cntInv,
            cntRepDep,
            cntEnt,
            cntCharlas,
            cntMemos,
            totalAct,
          };
        });

        y = drawExecutiveKpiStrip(doc, y, [
          {
            label: 'Delegaciones',
            value: delegacionesSel.length,
            subtitle: 'Comprendidas en informe',
            accentColor: [17, 38, 77],
          },
          {
            label: 'Personal Total',
            value: persF.length,
            subtitle: `${movF.length} móviles en flota`,
            accentColor: [29, 78, 216],
          },
          {
            label: 'Actuaciones Periciales',
            value: expF.length + inspsF.length + intsF.length,
            subtitle: `${infF.length} informes · ${cfoF.length} s/ oficio`,
            accentColor: [5, 150, 105],
          },
          {
            label: 'Logística y Academias',
            value: invF.length + repDepF.length + entF.length + chPrevF.length + chAcadF.length,
            subtitle: `${repDepF.length} reparac. · ${entF.length} entregas · ${chPrevF.length + chAcadF.length} charlas`,
            accentColor: [217, 119, 6],
          },
        ]);

        const chartDel = renderBarChartPng(
          rows.map((r) => ({ label: r.delLabel, value: r.totalAct })),
          { barColor: '#11264d' }
        );
        const chartMod = renderDonutChartPng([
          { label: 'Expedientes/Oficios', value: expF.length + cfoF.length },
          { label: 'Interv./I.O./Guardias', value: intsF.length + inspsF.length + guardiasF.length },
          { label: 'Informes/Memos', value: infF.length + memF.length },
          { label: 'Logística/Charlas', value: repDepF.length + entF.length + chPrevF.length + chAcadF.length },
        ]);

        y = drawChartSectionGrid(doc, y + 2, [
          { title: 'Actividad Operativa Total por Delegación', imageDataUrl: chartDel },
          { title: 'Composición Global de Actuaciones', imageDataUrl: chartMod },
        ]);

        autoTable(doc, {
          startY: y + 2,
          head: [
            [
              'Delegación Policial',
              'Pers.',
              'Guard.',
              'Interv.',
              'I.O.',
              'Expts.',
              'F.Of.',
              'Inf.T.',
              'Accid.',
              'Móv.',
              'Bienes',
              'Rep.Dep',
              'Entreg.',
              'Charlas',
              'Memos',
            ],
          ],
          body: [
            ...rows.map((r) => [
              r.delNombre,
              String(r.cntPers),
              String(r.cntGuard),
              String(r.cntInt),
              String(r.cntIO),
              String(r.cntExp),
              String(r.cntCfo),
              String(r.cntInf),
              String(r.cntAcc),
              String(r.cntMov),
              String(r.cntInv),
              String(r.cntRepDep),
              String(r.cntEnt),
              String(r.cntCharlas),
              String(r.cntMemos),
            ]),
            [
              'TOTAL CONSOLIDADO',
              String(persF.length),
              String(guardiasF.length),
              String(intsF.length),
              String(inspsF.length),
              String(expF.length),
              String(cfoF.length),
              String(infF.length),
              String(accF.length),
              String(movF.length),
              String(invF.length),
              String(repDepF.length),
              String(entF.length),
              String(chPrevF.length + chAcadF.length),
              String(memF.length),
            ],
          ],
          theme: 'grid',
          headStyles: { fillColor: [17, 38, 77], fontSize: 7.5 },
          styles: { fontSize: 7.5, cellPadding: 2, halign: 'center' },
          columnStyles: { 0: { halign: 'left', cellWidth: 52, fontStyle: 'bold' } },
        });

        drawPoliceFooter(doc, config);
        return doc;
      }

      // Reporte por módulo específico en todas las delegaciones seleccionadas
      let head: string[] = [];
      let body: string[][] = [];
      const countByDel = new Map<string, number>();
      delegacionesSel.forEach((d) => countByDel.set(d.siglas || d.ciudad || d.nombre, 0));

      const incDel = (delId?: string) => {
        const d = delMap.get(delId || 'del-laguna-blanca');
        const key = d ? d.siglas || d.ciudad || d.nombre : delId || 'Otra';
        countByDel.set(key, (countByDel.get(key) || 0) + 1);
      };

      switch (moduloId) {
        case 'personal':
          head = ['Delegación', 'Jerarquía', 'Apellido y Nombre', 'DNI', 'Plaza / Cred.', 'Sección/Grupo', 'Estado'];
          body = persF.map((p) => {
            incDel(p.delegacionId);
            return [
              getDelName(delMap, p.delegacionId),
              p.jerarquia || '-',
              p.apellidoYNombre || '-',
              p.dni || '-',
              p.plaza || p.credencialNro || '-',
              p.seccionGrupo || '-',
              p.estado || '-',
            ];
          });
          break;
        case 'grupos':
          head = ['Delegación', 'Grupo / Sección', 'Descripción', 'Efectivos Asignados', 'Estado'];
          body = grpsF.map((g) => {
            incDel(g.delegacionId);
            const cant = persF.filter((p) => p.seccionGrupo === g.nombre).length;
            return [
              getDelName(delMap, g.delegacionId),
              g.nombre,
              g.descripcion || '-',
              String(cant),
              g.activo ? 'Activo' : 'Inactivo',
            ];
          });
          break;
        case 'licencias':
          head = ['Delegación', 'Efectivo', 'Tipo / Artículo', 'Salida', 'Días', 'Reanudación', 'Estado'];
          body = licsF.map((l) => {
            incDel(l.delegacionId);
            return [
              getDelName(delMap, l.delegacionId),
              `${l.jerarquia} ${l.apellidoYNombre}`,
              `${l.tipoLicencia}${l.articuloReglamento ? ` (${l.articuloReglamento})` : ''}`,
              formatFechaDDMMAAAA(l.fechaSalida),
              String(l.diasHabilesSolicitados || 0),
              formatFechaDDMMAAAA(l.fechaReanudacion),
              l.fueInterrumpida ? 'Interrumpida' : 'Activa / Cumplida',
            ];
          });
          break;
        case 'recargos':
          head = ['Delegación', 'Fecha', 'Tipo de Recargo', 'Lugar / Servicio', 'Personal Asignado', 'Estado'];
          body = recsF.map((r) => {
            incDel(r.delegacionId);
            return [
              getDelName(delMap, r.delegacionId),
              formatFechaDDMMAAAA(r.fecha),
              r.tipoRecargo || '-',
              r.lugar || '-',
              String(r.personalIds?.length || 0),
              r.estado || '-',
            ];
          });
          break;
        case 'guardias':
          head = ['Delegación', 'Fecha Inicio', 'Grupo de Guardia', 'Oficial de Servicio', 'Intervenciones', 'Estado'];
          body = guardiasF.map((g) => {
            incDel(g.delegacionId);
            const oficial =
              g.funcionesPersonal?.find((fp) =>
                (fp.funcion || '').toLowerCase().includes('oficial')
              )?.personalNombre ||
              g.funcionesPersonal?.[0]?.personalNombre ||
              '-';
            return [
              getDelName(delMap, g.delegacionId),
              formatFechaDDMMAAAA(g.fechaInicio),
              g.grupoGuardia || '-',
              oficial,
              String(g.intervenciones?.length || 0),
              g.cerrado ? 'Cerrado' : 'Abierto',
            ];
          });
          break;
        case 'intervenciones':
          head = ['Delegación', 'Fecha', 'N° / Tipo', 'Hecho / Motivo', 'Dependencia Solicitante', 'Personal Policial'];
          body = intsF.map((i) => {
            incDel((i as any).delegacionId);
            return [
              getDelName(delMap, (i as any).delegacionId),
              formatFechaDDMMAAAA(i.inspeccionFecha || (i as any).fecha || ''),
              `${i.nroCorrelativo || '-'} (${i.tipoIntervencion || '-'})`,
              i.hecho || '-',
              i.dependencia || '-',
              formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(i)) || 'No',
            ];
          });
          break;
        case 'inspecciones':
          head = ['Delegación', 'N° I.O.', 'Fecha', 'Tipo', 'Hecho / Resumen', 'Dependencia Solicitante', 'Personal Policial'];
          body = inspsF.map((io) => {
            incDel(io.delegacionId);
            return [
              getDelName(delMap, io.delegacionId),
              io.nroIO || '-',
              formatFechaDDMMAAAA(io.fecha),
              io.tipo || '-',
              io.hecho || io.resumen || '-',
              io.dependenciaSolicitante || '-',
              formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(io)) || 'No',
            ];
          });
          break;
        case 'causas-policiales': {
          const causasExp = expF.filter(
            (e) => e.ppi?.tienePPI || e.involucraPersonalPolicial || getPersonalPolicialEfectivos(e).length > 0
          );
          const causasInsps = inspsF.filter(
            (i) => i.involucraPersonalPolicial || getPersonalPolicialEfectivos(i).length > 0
          );
          const causasInts = intsF.filter(
            (i) => i.involucraPersonalPolicial || getPersonalPolicialEfectivos(i).length > 0
          );
          head = ['Delegación', 'Origen', 'Fecha', 'Expediente / Nro.', 'Carátula / Hecho', 'Efectivo/s Policial/es Involucrado/s'];
          body = [
            ...causasExp.map((e) => {
              incDel(e.delegacionId);
              return [
                getDelName(delMap, e.delegacionId),
                'Expediente',
                formatFechaDDMMAAAA(e.fechaRegistro),
                e.nroOficioLetras || e.nroExpediente || '-',
                e.caratulaOrigen || '-',
                formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(e)) || '-',
              ];
            }),
            ...causasInsps.map((i) => {
              incDel(i.delegacionId);
              return [
                getDelName(delMap, i.delegacionId),
                'Insp. Ocular',
                formatFechaDDMMAAAA(i.fecha),
                i.nroIO || '-',
                i.hecho || i.resumen || '-',
                formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(i)) || '-',
              ];
            }),
            ...causasInts.map((i) => {
              incDel((i as any).delegacionId);
              return [
                getDelName(delMap, (i as any).delegacionId),
                'Intervención',
                formatFechaDDMMAAAA(i.inspeccionFecha || ''),
                String(i.nroCorrelativo || '-'),
                i.hecho || '-',
                formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(i)) || '-',
              ];
            }),
          ];
          break;
        }
        case 'accidentologia':
          head = ['Delegación', 'Código', 'Fecha', 'Lugar / Localidad', 'Tipo Siniestro', 'Efectivo(s) Policial(es)', 'Lesiones / Alcohotest'];
          body = accF.map((a) => {
            incDel(a.delegacionId);
            const extras = (a.personalPolicialAdicional || [])
              .map((ef) => `${ef.jerarquia} ${ef.apellidoYNombre} (${ef.tipoLesion || 'S/D'})`)
              .join('; ');
            return [
              getDelName(delMap, a.delegacionId),
              a.codigo || '-',
              formatFechaDDMMAAAA(a.fecha),
              `${a.lugarOcurrido || '-'} (${a.localidad || '-'})`,
              a.tipoSiniestro || '-',
              `${a.jerarquia} ${a.apellidoYNombre}${extras ? ` | + ${extras}` : ''}`,
              `${a.tipoLesiones || '-'} / ${a.alcohotest || '-'}`,
            ];
          });
          break;
        case 'expedientes':
          head = ['Delegación', 'Fecha', 'N° Oficio / Exp.', 'Requerimiento', 'Carátula', 'Juzgado / Dependencia', 'Estado'];
          body = expF.map((e) => {
            incDel(e.delegacionId);
            return [
              getDelName(delMap, e.delegacionId),
              formatFechaDDMMAAAA(e.fechaRegistro),
              e.nroOficioLetras || e.nroExpediente || '-',
              e.tipoRequerimiento || '-',
              e.caratulaOrigen || '-',
              `${e.juzgadoFiscalia || '-'} / ${e.dependenciaSolicitante || '-'}`,
              e.estadoEntrega || '-',
            ];
          });
          break;
        case 'falta-oficio':
          head = ['Delegación', 'Fecha', 'Origen', 'Dependencia Solicitante', 'Requerimiento / Tarea', 'Estado', 'Oficio Asignado'];
          body = cfoF.map((c) => {
            incDel(c.delegacionId);
            return [
              getDelName(delMap, c.delegacionId),
              formatFechaDDMMAAAA(c.fechaRegistro),
              c.origenIntervencion || '-',
              c.dependenciaSolicitante || '-',
              `${c.tipoRequerimiento || '-'}: ${c.tareaRealizada || ''}`,
              c.estado || '-',
              c.nroOficioAsignado || '-',
            ];
          });
          break;
        case 'informes-tecnicos':
          head = ['Delegación', 'Fecha', 'Oficio / Exp.', 'Carátula', 'Juzgado', 'Perito / Licenciado', 'Estado'];
          body = infF.map((it) => {
            incDel(it.delegacionId);
            return [
              getDelName(delMap, it.delegacionId),
              formatFechaDDMMAAAA(it.fecha),
              it.oficioNro || it.nroExpediente || '-',
              it.caratula || '-',
              it.juzgado || '-',
              it.licenciadoACargoNombre || '-',
              it.estado || '-',
            ];
          });
          break;
        case 'forense':
          head = ['Delegación', 'Médico Forense', 'Turno / Guardia', 'Horario / Examinados', 'Observaciones'];
          body = forF.map((f) => {
            incDel(f.delegacionId);
            return [
              getDelName(delMap, f.delegacionId),
              f.nombreMedico || '-',
              f.turno || '-',
              `${f.horaIngreso || '-'}${f.horaEgreso ? ` a ${f.horaEgreso}` : ''} · ${f.totalExaminados ?? 0} exam.`,
              f.observaciones || '-',
            ];
          });
          break;
        case 'licenciados':
          head = ['Delegación', 'Licenciado / Profesional', 'Especialidad', 'Turno', 'Fecha'];
          body = licdF.map((l) => {
            incDel(l.delegacionId);
            return [
              getDelName(delMap, l.delegacionId),
              l.nombreLicenciado || '-',
              l.especialidad || '-',
              l.turno || '-',
              formatFechaDDMMAAAA(l.fecha || ''),
            ];
          });
          break;
        case 'numerario':
          head = ['Delegación', 'Fecha', 'Código / Carátula', 'Categoría', 'Asunto', 'Destinatario'];
          body = folF.map((f) => {
            incDel(f.delegacionId);
            return [
              getDelName(delMap, f.delegacionId),
              formatFechaDDMMAAAA(f.fechaAsignacion),
              f.codigoCaratula || String(f.numero),
              f.categoriaDocumento || '-',
              f.asunto || '-',
              f.destinatario || '-',
            ];
          });
          break;
        case 'memos-notas':
          head = ['Delegación', 'Fecha', 'Tipo', 'N° Folio', 'Destino', 'Asunto / Extracto', 'Estado'];
          body = memF.map((m) => {
            incDel(m.delegacionId);
            return [
              getDelName(delMap, m.delegacionId),
              formatFechaDDMMAAAA(m.fecha),
              m.tipo || '-',
              m.nroFolioMemo || '-',
              m.destino || '-',
              m.asunto || '-',
              m.estado || '-',
            ];
          });
          break;
        case 'moviles':
          head = ['Delegación', 'N° Interno', 'Patente', 'Tipo / Marca-Modelo', 'Kilometraje', 'Estado Operativo', 'Condición'];
          body = movF.map((m) => {
            incDel(m.delegacionId);
            return [
              getDelName(delMap, m.delegacionId),
              m.nroMovilInterno || '-',
              m.dominioPatente || '-',
              `${m.tipo || ''} ${m.marca || ''} ${m.modelo || ''}`.trim() || '-',
              `${(m.kilometrajeActual || 0).toLocaleString('es-AR')} km`,
              m.estadoOperativo || '-',
              m.condicionGeneral || '-',
            ];
          });
          break;
        case 'inventario':
          head = ['Delegación', 'N° Inv.', 'Categoría', 'Denominación', 'Ubicación / Sector', 'Estado Conservación', 'Situación'];
          body = [
            ...invF.map((b) => {
              incDel(b.delegacionId);
              return [
                getDelName(delMap, b.delegacionId),
                b.nroInventario || '-',
                b.categoria || '-',
                b.denominacion || '-',
                b.ubicacionSector || '-',
                b.estadoConservacion || '-',
                b.situacionPatrimonial || '-',
              ];
            }),
            ...actasF.map((a) => {
              incDel(a.delegacionId);
              const sal = a.jefeSaliente
                ? `${a.jefeSaliente.jerarquia} ${a.jefeSaliente.apellidoYNombre}`.trim()
                : '-';
              const ent = a.jefeEntrante
                ? `${a.jefeEntrante.jerarquia} ${a.jefeEntrante.apellidoYNombre}`.trim()
                : '-';
              return [
                getDelName(delMap, a.delegacionId),
                a.nroActa || '-',
                'Acta Relevo Jefe',
                `${a.tipoCambio} (${formatFechaDDMMAAAA(a.fecha)})`,
                `Sal.: ${sal} -> Ent.: ${ent}`,
                a.estado || '-',
                `${a.totalBienesActa || 0} bienes`,
              ];
            }),
          ];
          break;
        case 'reparaciones-dependencia':
          head = ['Delegación', 'Fecha', 'Tipo', 'Sector / Área', 'Tarea Realizada', 'Materiales Utilizados', 'Estado / Costo', 'Imgs'];
          body = repDepF.map((r) => {
            incDel(r.delegacionId);
            return [
              getDelName(delMap, r.delegacionId, r.delegacionNombre),
              formatFechaDDMMAAAA(r.fecha),
              r.tipoTrabajo || '-',
              r.sectorArea || '-',
              r.tareaRealizada || '-',
              r.materialesUtilizados || '-',
              `${r.estado}${r.costoEstimado ? ` ($${r.costoEstimado.toLocaleString('es-AR')})` : ''}`,
              String(r.imagenes?.length || 0),
            ];
          });
          break;
        case 'entregas-elementos':
          head = ['Origen', 'Fecha / Hora', 'Tipo', 'Elemento', 'Cant.', 'Destino (Del./Oficina)', 'Personal Recibe', 'Observaciones'];
          body = entF.map((e) => {
            incDel(e.destinoTipo === 'Delegación Policial' && e.destinoDelegacionId ? e.destinoDelegacionId : e.delegacionId);
            const destLabel =
              e.destinoTipo === 'Oficina / Sección Interna'
                ? `[Oficina] ${e.destinoOficina || '-'}`
                : e.destinoDelegacionNombre || getDelName(delMap, e.destinoDelegacionId);
            const receptor = [e.personalRecibeJerarquia, e.personalRecibeNombre].filter(Boolean).join(' ').trim() || '-';
            return [
              getDelName(delMap, e.delegacionId, e.delegacionOrigenNombre),
              `${formatFechaDDMMAAAA(e.fecha)} ${e.hora || ''}`,
              e.tipo || '-',
              e.elemento || '-',
              `${e.cantidad} ${e.unidad || ''}`.trim(),
              destLabel,
              receptor,
              e.observaciones || '-',
            ];
          });
          break;
        case 'charlas-prevencion':
          head = ['Delegación', 'Fecha / Hora', 'Tema', 'Lugar / Institución', 'Localidad', 'Disertante', 'Estado'];
          body = chPrevF.map((c) => {
            incDel(c.delegacionId);
            return [
              getDelName(delMap, c.delegacionId, c.delegacionNombre),
              `${formatFechaDDMMAAAA(c.fecha)} ${c.hora || ''}`,
              c.tema || '-',
              c.lugarInstitucion || '-',
              c.localidad || '-',
              c.disertanteNombre || '-',
              c.estado || '-',
            ];
          });
          break;
        case 'charlas-academia':
          head = ['Delegación', 'Fecha / Hora', 'Tema', 'Participantes (Grupos)', 'Disertante/s', 'Informe / Resumen'];
          body = chAcadF.map((a) => {
            incDel(a.delegacionId);
            return [
              getDelName(delMap, a.delegacionId, a.delegacionNombre),
              `${formatFechaDDMMAAAA(a.fecha)} ${a.hora || ''}`,
              a.tema || '-',
              (a.participantesGrupos || []).join(', ') || '-',
              (a.disertantes || []).map((d) => d.nombre).join(', ') || '-',
              (a.informeReunion || '').slice(0, 140),
            ];
          });
          break;
        case 'novedades-delegaciones':
          head = ['Origen', 'Destino', 'Fecha/Hora', 'Prioridad', 'Tipo', 'Mensaje'];
          body = novF.map((n) => {
            incDel(n.origenDelegacionId);
            return [
              n.origenDelegacionNombre || getDelName(delMap, n.origenDelegacionId),
              n.destinoDelegacionNombre || n.destinatarioDelegacionNombre || 'Todas',
              formatFechaDDMMAAAA((n.fechaHora || n.createdAt || '').slice(0, 10)),
              n.prioridad || '-',
              n.tipo || 'Aviso',
              n.mensaje || '-',
            ];
          });
          break;
        case 'usuarios':
          head = ['Delegación', 'Apellido y Nombre', 'Usuario', 'Rol', 'Multi-Deleg.', 'Estado'];
          body = usrsF.map((u) => {
            incDel(u.delegacionId);
            return [
              getDelName(delMap, u.delegacionId),
              u.apellidoYNombre || '-',
              `@${u.username}`,
              u.rol || '-',
              u.puedeVerOtrasDelegaciones || u.rol === 'superusuario' ? 'Sí' : 'No',
              u.activo ? 'Activo' : 'Inactivo',
            ];
          });
          break;
      }

      y = drawExecutiveKpiStrip(doc, y, [
        {
          label: 'Total Registros',
          value: body.length,
          subtitle: moduloMeta.label,
          accentColor: [17, 38, 77],
        },
        {
          label: 'Delegaciones',
          value: delegacionesSel.length,
          subtitle: 'Alcance multi-delegación',
          accentColor: [29, 78, 216],
        },
        {
          label: 'Con Datos',
          value: Array.from(countByDel.values()).filter((v) => v > 0).length,
          subtitle: 'Delegaciones con registros',
          accentColor: [5, 150, 105],
        },
        {
          label: 'Filtro Temporal',
          value: fechaDesde || fechaHasta ? 'Activo' : 'Completo',
          subtitle: periodoStr,
          accentColor: [217, 119, 6],
        },
      ]);

      const chartPng = renderBarChartPng(
        Array.from(countByDel.entries()).map(([label, value]) => ({ label, value })),
        { barColor: '#11264d' }
      );
      y = drawChartSectionGrid(doc, y + 2, [
        { title: `Comparativa por Delegación — ${moduloMeta.label}`, imageDataUrl: chartPng },
      ]);

      autoTable(doc, {
        startY: y + 2,
        head: [head],
        body: body.length > 0 ? body : [[`Sin registros encontrados para ${moduloMeta.label} con los filtros seleccionados.`]],
        theme: 'grid',
        headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
      });

      drawPoliceFooter(doc, config);
      return doc;
    },
  });
}

export function generarPdfCasosFaltaOficio(
  casos: CasoFaltaOficio[],
  config: ConfiguracionSistema
) {
  requestPdfExport({
    title: 'Reporte de Casos Falta de Oficio',
    fileName: `SisPol_Casos_Falta_Oficio_${new Date().toISOString().slice(0, 10)}.pdf`,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc: (opts) => {
      const doc = new jsPDF(
        resolveJsPdfOrientation(opts.orientation),
        'mm',
        resolveJsPdfFormat(opts.paperSize)
      );
      let y = drawPoliceHeader(doc, config, 'REGISTRO OFICIAL DE CASOS POR FALTA DE OFICIO');
      const pendientes = casos.filter((c) => c.estado === 'Pendiente').length;
      const recepcionados = casos.length - pendientes;

      y = drawExecutiveKpiStrip(doc, y + 2, [
        {
          label: 'Total Casos',
          value: casos.length,
          subtitle: 'Actuaciones preliminares',
          accentColor: [17, 38, 77],
        },
        {
          label: 'Pendientes de Oficio',
          value: pendientes,
          subtitle: 'Requieren seguimiento',
          accentColor: [217, 119, 6],
        },
        {
          label: 'Oficio Recepcionado / Agrup.',
          value: recepcionados,
          subtitle: 'Regularizados',
          accentColor: [5, 150, 105],
        },
      ]);

      autoTable(doc, {
        startY: y + 3,
        head: [
          [
            'Fecha',
            'Origen Intervención',
            'Dependencia Solicitante',
            'Requerimiento',
            'Tarea Realizada / Resumen',
            'Personal Policial',
            'Estado / Oficio',
          ],
        ],
        body: casos.map((c) => [
          formatFechaDDMMAAAA(c.fechaRegistro),
          c.origenIntervencion || '-',
          c.dependenciaSolicitante || '-',
          c.tipoRequerimiento || '-',
          [c.tareaRealizada, c.resumen].filter(Boolean).join(' — ') || '-',
          formatResumenPersonalPolicialReporte(getPersonalPolicialEfectivos(c)) || 'No',
          `${c.estado}${c.nroOficioAsignado ? ` (${c.nroOficioAsignado})` : ''}`,
        ]),
        theme: 'grid',
        headStyles: { fillColor: [153, 27, 27], fontSize: 8 },
        styles: { fontSize: 7.5, cellPadding: 2, overflow: 'linebreak' },
      });

      drawPoliceFooter(doc, config);
      return doc;
    },
  });
}
