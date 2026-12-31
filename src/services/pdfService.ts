import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ConfiguracionSistema,
  ParteNovedadesGuardia,
  ExpedienteJudicial,
  MovilPolicial,
  ReparacionMecanica,
  RecargoOperativo,
  Personal,
  InspeccionOcular,
  AccidentologiaRegistro,
  LicenciaPolicial,
  IntervencionParte,
  InformeTecnico,
  PdfExportOptions,
} from '../types/police';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation, getActivePdfFirmante } from './pdfExportBus';
import { formatFechaDisplay, getLicenciaActivaPersonal } from './licenciaService';
import {
  drawExecutiveKpiStrip,
  drawChartSectionGrid,
  renderBarChartPng,
  renderHorizontalBarChartPng,
  renderDonutChartPng,
  renderGroupedBarChartPng,
} from '../utils/pdfChartUtils';
import {
  formatResumenPersonalPolicialReporte,
  getAccidentologiaEfectivos,
  getCibercrimenPpiList,
  getPersonalPolicialEfectivos,
} from '../utils/personalPolicialUtils';

// Colores institucionales de la Policía
const POLICE_NAVY: [number, number, number] = [17, 38, 77]; // #11264d
const POLICE_LIGHT_BLUE: [number, number, number] = [217, 230, 243]; // #d9e6f3
const POLICE_BORDER: [number, number, number] = [30, 41, 59];
const TEXT_DARK: [number, number, number] = [15, 23, 42];

export function drawRightSignatureBlock(doc: jsPDF, currentY: number, title: string, subtitle = 'Firma, Aclaración y Sello Oficial') {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  let y = currentY;
  if (y > pageHeight - 40) {
    doc.addPage();
    y = 36;
  }
  const rightMargin = pageWidth - 16;
  const lineWidth = Math.min(76, pageWidth * 0.36);
  const leftX = rightMargin - lineWidth;
  const centerX = leftX + lineWidth / 2;

  const firmante = getActivePdfFirmante();
  const displayTitle = firmante
    ? (firmante.cargo || title).toUpperCase()
    : title;
  const displayName = firmante
    ? `${firmante.jerarquia ? `${firmante.jerarquia} ` : ''}${firmante.nombreCompleto}`.trim().toUpperCase()
    : '';
  const displaySubtitle = firmante
    ? `${firmante.dni ? `D.N.I. N° ${firmante.dni} — ` : ''}${subtitle}`
    : subtitle;

  doc.setDrawColor(50, 60, 75);
  doc.setLineWidth(0.4);
  doc.line(leftX, y + 12, rightMargin, y + 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text(displayTitle, centerX, y + 16.5, { align: 'center' });
  if (displayName) {
    doc.setFontSize(7.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(15, 23, 42);
    doc.text(displayName, centerX, y + 20.2, { align: 'center' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(71, 85, 105);
    doc.text(displaySubtitle, centerX, y + 23.8, { align: 'center' });
  } else {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(displaySubtitle, centerX, y + 20.5, { align: 'center' });
  }
}

// Dibuja membrete oficial policial estándar (soporta múltiples líneas personalizadas, logos y lemas)
export function drawPoliceHeader(
  doc: jsPDF,
  config: ConfiguracionSistema,
  title: string,
  startY = 10
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const centerX = pageWidth / 2;
  const leftX = 14;
  const rightX = pageWidth - 14;

  let currentY = startY;

  // Si hay líneas de membrete personalizadas configuradas
  if (config.lineasMembrete && config.lineasMembrete.length > 0) {
    // Dibujar líneas centrales
    config.lineasMembrete.forEach((linea) => {
      if (!linea.texto.trim()) return;

      doc.setFont('helvetica', linea.negrita ? 'bold' : 'normal');

      // Tamaños
      if (linea.tamano === 'xl') doc.setFontSize(11);
      else if (linea.tamano === 'lg') doc.setFontSize(9.5);
      else if (linea.tamano === 'base') doc.setFontSize(8.5);
      else doc.setFontSize(7.5);

      // Colores
      if (linea.color === 'azul') {
        doc.setTextColor(POLICE_NAVY[0], POLICE_NAVY[1], POLICE_NAVY[2]);
      } else if (linea.color === 'gris') {
        doc.setTextColor(80, 95, 115);
      } else {
        doc.setTextColor(15, 23, 42);
      }

      doc.text(linea.texto, centerX, currentY, { align: 'center' });

      // Subrayado opcional
      if (linea.subrayado) {
        const textWidth = doc.getTextWidth(linea.texto);
        doc.setLineWidth(0.3);
        doc.setDrawColor(
          linea.color === 'azul' ? POLICE_NAVY[0] : 15,
          linea.color === 'azul' ? POLICE_NAVY[1] : 23,
          linea.color === 'azul' ? POLICE_NAVY[2] : 42
        );
        doc.line(centerX - textWidth / 2, currentY + 0.8, centerX + textWidth / 2, currentY + 0.8);
      }

      // Incremento de espacio vertical según tamaño
      currentY += linea.tamano === 'xl' || linea.tamano === 'lg' ? 4.5 : 3.8;
    });

    // Texto debajo del logo izquierdo (si está configurado)
    if (config.textoDebajoLogoIzquierdo) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 115, 130);
      const splitLeft = doc.splitTextToSize(config.textoDebajoLogoIzquierdo, 38);
      doc.text(splitLeft, 22, currentY - 1, { align: 'center' });
    }

    // Texto debajo del logo derecho (si está configurado)
    if (config.textoDebajoLogoDerecho) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.5);
      doc.setTextColor(POLICE_NAVY[0], POLICE_NAVY[1], POLICE_NAVY[2]);
      doc.text(config.textoDebajoLogoDerecho, rightX - 12, currentY - 1, { align: 'center' });
    }
  } else {
    // Formato clásico de fallback
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor(POLICE_NAVY[0], POLICE_NAVY[1], POLICE_NAVY[2]);
    doc.text((config.nombreInstitucion || 'POLICÍA DE LA PROVINCIA').toUpperCase(), centerX, currentY, { align: 'center' });

    doc.setFontSize(9.5);
    doc.setTextColor(50, 65, 85);
    doc.text((config.unidadRegional || '').toUpperCase(), centerX, currentY + 4.8, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text((config.dependencia || '').toUpperCase(), centerX, currentY + 9, { align: 'center' });

    currentY += 13;
  }

  // Doble línea oficial de separación
  doc.setDrawColor(POLICE_NAVY[0], POLICE_NAVY[1], POLICE_NAVY[2]);
  doc.setLineWidth(0.8);
  doc.line(leftX, currentY + 2, rightX, currentY + 2);
  doc.setLineWidth(0.3);
  doc.line(leftX, currentY + 3.2, rightX, currentY + 3.2);

  if (title) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(POLICE_NAVY[0], POLICE_NAVY[1], POLICE_NAVY[2]);
    doc.text(title.toUpperCase(), centerX, currentY + 8.5, { align: 'center' });
    return currentY + 13;
  }

  return currentY + 6;
}

// Dibuja pie de página oficial con numeración responsive
export function drawPoliceFooter(doc: jsPDF, config: ConfiguracionSistema) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setDrawColor(180, 190, 205);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(config.pieDePagina || '', 14, pageHeight - 8);
    doc.setFont('helvetica', 'normal');
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 8, { align: 'right' });
  }
}

export interface OpcionesPdfParte {
  orientacion?: 'portrait' | 'landscape';
  tamano?: 'a4' | 'oficio' | 'legal' | 'letter';
  secciones?: {
    encabezado?: boolean;
    funcionesPersonal?: boolean;
    forenses?: boolean;
    moviles?: boolean;
    lc?: boolean;
    siniestros?: boolean;
    cibercrimen?: boolean;
    novedadesRelevo?: boolean;
    firmaOficial?: boolean;
    firmaJefe?: boolean;
  };
  incluirFirmaOficial?: boolean;
  incluirFirmaJefe?: boolean;
  previewOnly?: boolean;
  licenciasPoliciales?: LicenciaPolicial[];
  personalList?: Personal[];
}

function buildParteGuardiaPdfDoc(
  parte: ParteNovedadesGuardia,
  config: ConfiguracionSistema,
  opts: OpcionesPdfParte
): jsPDF {
  const orient = resolveJsPdfOrientation(opts.orientacion || 'portrait');
  const paper = resolveJsPdfFormat(opts.tamano || 'a4');
  const sec = opts.secciones;
  const licenciasPol = opts.licenciasPoliciales || [];
  const persCatalog = opts.personalList || [];

  const doc = new jsPDF(orient, 'mm', paper);
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  let currentY = 10;
  if (sec?.encabezado !== false) {
    currentY = drawPoliceHeader(
      doc,
      config,
      `PARTE DE NOVEDADES DE GUARDIA - ${(parte.grupoGuardia || 'GUARDIA').toUpperCase()}`,
      10
    );
  }

  // Cuadro superior: Título con período exacto del modelo
  if (sec?.funcionesPersonal !== false && parte.funcionesPersonal && parte.funcionesPersonal.length > 0) {
    const tituloPeriodo = `NOVEDADES SERVICIO DE GUARDIA DE ${parte.horaInicio} HS. DEL ${parte.fechaInicio} A ${parte.horaFin} HS. DEL ${parte.fechaFin}`;

    autoTable(doc, {
      startY: currentY,
      head: [[{ content: tituloPeriodo, colSpan: 2, styles: { halign: 'center', fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 9 } }]],
      body: parte.funcionesPersonal.map((f) => {
        const cond = f.personalNombre
          ? getLicenciaActivaPersonal(f.personalNombre, parte.fechaInicio, licenciasPol, persCatalog)
          : null;
        const persTxt = f.personalNombre
          ? cond
            ? `${f.personalNombre} [DE LICENCIA: ${cond.tipoLicencia}${cond.fechaReanudacion ? ` - Reanuda ${formatFechaDisplay(cond.fechaReanudacion)} 08:00 hs` : ''}]`
            : f.personalNombre
          : '---';
        return [
          { content: f.funcionSecundaria ? `${f.funcion} / ${f.funcionSecundaria}` : f.funcion, styles: { fontStyle: 'bold', cellWidth: Math.min(85, pageWidth * 0.4), textColor: TEXT_DARK } },
          { content: persTxt, styles: { textColor: cond ? [180, 83, 9] : TEXT_DARK, fontStyle: cond ? 'bold' : 'normal' } },
        ];
      }),
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 1.5;

    // Personal con licencia policial vigente en la fecha del parte
    if (persCatalog.length > 0 && (licenciasPol.length > 0 || persCatalog.some((p) => p.estado === 'Licencia Anual' || p.estado === 'Licencia Médica'))) {
      const enLicenciaRows: any[] = [];
      for (const p of persCatalog) {
        const cond = getLicenciaActivaPersonal(p.id, parte.fechaInicio, licenciasPol, persCatalog);
        if (cond) {
          enLicenciaRows.push([
            { content: `${p.jerarquia} ${p.apellidoYNombre} (DNI ${p.dni})`, styles: { fontStyle: 'bold', textColor: [146, 64, 14] } },
            {
              content: `Licencia ${cond.tipoLicencia}${
                cond.fechaSalida && cond.fechaReanudacion
                  ? ` • Salida: ${formatFechaDisplay(cond.fechaSalida)} • Reanuda: ${formatFechaDisplay(cond.fechaReanudacion)} (${cond.horaReanudacion || '08:00'} hs.)`
                  : ''
              }`,
              styles: { textColor: [120, 53, 15] },
            },
          ]);
        }
      }
      if (enLicenciaRows.length > 0) {
        autoTable(doc, {
          startY: currentY,
          head: [[{ content: `PERSONAL CON LICENCIA POLICIAL VIGENTE (${formatFechaDisplay(parte.fechaInicio)})`, colSpan: 2, styles: { halign: 'center', fillColor: [254, 243, 199], textColor: [120, 53, 15], fontStyle: 'bold', fontSize: 8 } }]],
          body: enLicenciaRows,
          theme: 'grid',
          styles: { fontSize: 7.5, cellPadding: 1.5, lineColor: POLICE_BORDER, lineWidth: 0.2 },
          margin: { left: 14, right: 14 },
        });
        currentY = (doc as any).lastAutoTable.finalY + 1.5;
      }
    }
  }

  // Cuadro: FORENSE DE TURNO Y RELEVOS POLICIALES + TOTAL DE INTERVENCIONES
  if (sec?.forenses !== false) {
    const forensesRows: any[] = [];
    if (parte.forensesTurno && parte.forensesTurno.length > 0) {
      parte.forensesTurno.forEach((f) => {
        forensesRows.push([
          {
            content: `${f.medicoNombre}${f.turno ? ` (${f.turno}: ${f.horaIngreso} a ${f.horaEgreso || '--:--'} hs.)` : ''}`,
            styles: { fontStyle: 'bold' },
          },
          {
            content: `(- ${f.totalExaminados || 0} -) examinados${f.examinadosHastaHs ? ` hasta hs. ${f.examinadosHastaHs}` : ''}`,
            styles: { halign: 'center', fontStyle: 'bold' },
          },
        ]);
      });
    } else {
      forensesRows.push([
        { content: parte.forense?.medicoNombre || 'Médico Policial Forense en Turno', styles: { fontStyle: 'bold' } },
        { content: `Total (- ${parte.forense?.totalExaminados || 0} -) examinados hasta hs. ${parte.forense?.examinadosHastaHs || '07:00'}`, styles: { halign: 'center', fontStyle: 'bold' } },
      ]);
    }

    // Total de intervenciones row
    forensesRows.push([
      {
        content: `TOTAL DE INTERVENCIONES [ - ${String(parte.intervenciones.length).padStart(2, '0')} - ]`,
        colSpan: 2,
        styles: { halign: 'center', fontStyle: 'bold', fillColor: [240, 244, 250], textColor: POLICE_NAVY },
      },
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [[{ content: 'MÉDICO(S) FORENSE(S) DE TURNO & RELEVOS POLICIALES', colSpan: 2, styles: { halign: 'center', fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold', fontSize: 8.5 } }]],
      body: forensesRows,
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 1.5;
  }

  // Cuadro: MÓVILES AFECTADOS
  if (sec?.moviles !== false) {
    autoTable(doc, {
      startY: currentY,
      head: [[{ content: 'MÓVILES AFECTADOS', colSpan: 2, styles: { halign: 'center', fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold', fontSize: 8.5 } }]],
      body: parte.movilesAfectados.length > 0
        ? parte.movilesAfectados.map((m) => [
            { content: m.descripcion, styles: { textColor: TEXT_DARK } },
            { content: m.estado, styles: { fontStyle: 'bold', halign: 'center', textColor: m.estado === 'En servicio' ? [22, 101, 52] : [185, 28, 28] } },
          ])
        : [['Sin móviles asignados registrados en guardia', '']],
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  }

  // AHORA: Renderizado exacto de cada INTERVENCIÓN (Criminalística y Accidentológica) filtrado por sección
  const intervencionesFiltradas = parte.intervenciones.filter((interv) => {
    const esSiniestro =
      interv.tipoIntervencion === 'Accidentológica' ||
      (interv.hecho || '').toUpperCase().includes('SINIESTRO') ||
      (interv.hecho || '').toUpperCase().includes('VIAL') ||
      (interv.hecho || '').toUpperCase().includes('TRÁNSITO') ||
      (interv.hecho || '').toUpperCase().includes('COLISIÓN');
    if (esSiniestro) {
      return sec?.siniestros !== false;
    }
    return sec?.lc !== false;
  });

  intervencionesFiltradas.forEach((interv, idx) => {
    // Si queda poco espacio en la página, saltar a nueva página
    if (currentY > pageHeight - 60) {
      doc.addPage();
      currentY = drawPoliceHeader(doc, config, 'PARTE DE NOVEDADES DE GUARDIA (CONTINUACIÓN)', 10);
    }

    const nroItem = String(idx + 1).padStart(2, '0');
    const anioParte = parte.fechaInicio && !Number.isNaN(new Date(parte.fechaInicio).getFullYear())
      ? new Date(parte.fechaInicio).getFullYear()
      : new Date().getFullYear();
    const headerTitle = interv.tipoIntervencion === 'Accidentológica'
      ? `INTERVENCIÓN ACCIDENTOLÓGICA Nº    ${interv.nroCorrelativo}    /${anioParte}-${config.siglasDependencia || 'DPC'}.`
      : `INTERVENCIÓN CRIMINALÍSTICA Nº    ${interv.nroCorrelativo}    /${anioParte}-${config.siglasDependencia || 'DPC'}.`;

    // Armamos las filas de la tabla según el modelo de las fotos
    const bodyRows: any[] = [
      [
        { content: 'HECHO:', styles: { fontStyle: 'bold', cellWidth: 26 } },
        { content: `"${(interv.hecho || '').toUpperCase()}"`, styles: { fontStyle: 'bold', cellWidth: 70 } },
        { content: 'SOLICITUD\nREQUERIMIENTO:', styles: { fontStyle: 'bold', cellWidth: 32 } },
        { content: `${interv.solicitudHora} ${interv.solicitudVia}`, styles: { cellWidth: 54 } },
      ],
      [
        { content: 'INSPECCIÓN OCULAR\nOCURRIDO', colSpan: 2, styles: { halign: 'center', fontStyle: 'bold', fillColor: [245, 248, 252] } },
        { content: `FECHA: ${interv.inspeccionFecha}  |  HORA: ${interv.inspeccionHora}\nLUGAR: ${interv.inspeccionLugar}`, colSpan: 2, styles: {} },
      ],
      [
        { content: 'DEPENDENCIA:', styles: { fontStyle: 'bold' } },
        { content: interv.dependencia, colSpan: 3, styles: {} },
      ],
    ];

    if (interv.involucrados && interv.involucrados.length > 0) {
      const invTexto = interv.involucrados
        .map((inv) => `${inv.apellidoYNombre} (DNI: ${inv.dni}, Edad: ${inv.edad} años) - Función: ${inv.funcionEnHecho}`)
        .join('; ');
      bodyRows.push([
        { content: 'DEMORADO /\nINVOLUCRADO:', styles: { fontStyle: 'bold' } },
        { content: invTexto, colSpan: 3, styles: {} },
      ]);
    }

    const efectivosPolInterv = getPersonalPolicialEfectivos(interv);
    if (interv.involucraPersonalPolicial || efectivosPolInterv.length > 0) {
      bodyRows.push([
        {
          content: efectivosPolInterv.length > 1 ? 'PERSONAL POLICIAL\n(MÚLTIPLES):' : 'PERSONAL POLICIAL\nINVOLUCRADO:',
          styles: { fontStyle: 'bold', textColor: [153, 27, 27] },
        },
        {
          content:
            efectivosPolInterv.length > 0
              ? formatResumenPersonalPolicialReporte(efectivosPolInterv)
              : `${interv.personalPolicial?.jerarquia || ''} ${interv.personalPolicial?.apellidoYNombre || ''}`.trim() ||
                'Efectivo policial involucrado',
          colSpan: 3,
          styles: { fontStyle: efectivosPolInterv.length > 1 ? 'bold' : 'normal' },
        },
      ]);
    }

    if (interv.referencia) {
      bodyRows.push([
        { content: 'REFERENCIA:', styles: { fontStyle: 'bold' } },
        { content: interv.referencia, colSpan: 3, styles: {} },
      ]);
    }

    // Testigos de Acta (N° 1 y N° 2)
    const t1 = interv.testigos?.[0] ? `${interv.testigos[0].apellidoYNombre} - DNI: ${interv.testigos[0].dni} (${interv.testigos[0].edad} años)` : 'Sin testigos registrados';
    const t2 = interv.testigos?.[1] ? `${interv.testigos[1].apellidoYNombre} - DNI: ${interv.testigos[1].dni} (${interv.testigos[1].edad} años)` : '---';
    bodyRows.push([
      { content: 'TESTIGOS DE ACTA', styles: { fontStyle: 'bold' } },
      { content: `N° 1: ${t1}\nN° 2: ${t2}`, colSpan: 3, styles: {} },
    ]);

    // Personal Técnico Interviniente
    bodyRows.push([
      { content: 'PERSONAL TÉCNICO INTERVINIENTE', colSpan: 4, styles: { halign: 'center', fontStyle: 'bold', fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY } },
    ]);
    bodyRows.push([
      { content: `PERITO / AUXILIAR:\n${interv.personalTecnico?.peritoAuxiliar || '---'}`, colSpan: 2, styles: { halign: 'center' } },
      { content: `CHOFER / FOTÓGRAFO:\n${interv.personalTecnico?.choferFotografo || '---'}`, styles: { halign: 'center' } },
      { content: `AUXILIAR:\n${interv.personalTecnico?.auxiliar || '---'}`, styles: { halign: 'center' } },
    ]);

    // Si es Accidentológica, incluir los vehículos/rodados (MÓVIL UNO, MÓVIL DOS...)
    if (interv.tipoIntervencion === 'Accidentológica' && interv.vehiculosSiniestro) {
      interv.vehiculosSiniestro.forEach((v) => {
        bodyRows.push([
          { content: (v.identificador || 'RODADO').toUpperCase(), colSpan: 4, styles: { halign: 'center', fontStyle: 'bold', fillColor: [235, 240, 248], textColor: POLICE_NAVY } },
        ]);
        bodyRows.push([
          { content: 'TIPO:', styles: { fontStyle: 'bold' } },
          { content: v.tipo, colSpan: 3, styles: {} },
        ]);
        bodyRows.push([
          { content: 'PROPIETARIO / CONDUCTOR:', styles: { fontStyle: 'bold' } },
          { content: v.propietarioOConductor, colSpan: 3, styles: {} },
        ]);
        bodyRows.push([
          { content: 'CIRCULACIÓN:', styles: { fontStyle: 'bold' } },
          { content: v.circulacion, colSpan: 3, styles: {} },
        ]);
        bodyRows.push([
          { content: 'ZONA DE CONTACTO:', styles: { fontStyle: 'bold' } },
          { content: v.zonaContacto, colSpan: v.lesiones ? 1 : 3, styles: {} },
          ...(v.lesiones ? [
            { content: 'LESIONES:', styles: { fontStyle: 'bold' } },
            { content: v.lesiones, styles: { fontStyle: 'bold', textColor: [180, 30, 30] } }
          ] : [])
        ]);
      });
    }

    // Síntesis del Hecho y Labor Criminalística
    bodyRows.push([
      { content: 'SÍNTESIS DEL HECHO', colSpan: 4, styles: { halign: 'center', fontStyle: 'bold', fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY } },
    ]);
    bodyRows.push([
      { content: interv.sintesisHecho || 'Sin síntesis registrada.', colSpan: 4, styles: { cellPadding: 2 } },
    ]);
    bodyRows.push([
      { content: 'LABOR CRIMINALÍSTICA', colSpan: 4, styles: { halign: 'center', fontStyle: 'bold', fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY } },
    ]);
    bodyRows.push([
      { content: interv.laborCriminalistica || 'Sin labor criminalística descripta.', colSpan: 4, styles: { cellPadding: 2 } },
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          { content: nroItem, styles: { halign: 'center', fontStyle: 'bold', cellWidth: 16, fillColor: POLICE_NAVY, textColor: [255, 255, 255] } },
          { content: headerTitle, colSpan: 3, styles: { halign: 'center', fontStyle: 'bold', fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontSize: 8.5 } },
        ],
      ],
      body: bodyRows,
      theme: 'grid',
      styles: { fontSize: 7.8, cellPadding: 1.5, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;
  });

  // SECCIÓN OFICIAL AL FINAL: DIVISIÓN CIBERCRIMEN (CON RESUMEN Y REGISTROS OPERATIVOS)
  if (sec?.cibercrimen !== false && parte.cibercrimenRegistros && parte.cibercrimenRegistros.length > 0) {
    if (currentY > pageHeight - 65) {
      doc.addPage();
      currentY = drawPoliceHeader(doc, config, 'PARTE DE NOVEDADES DE GUARDIA (CONTINUACIÓN)', 10);
    }

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'DIVISIÓN CIBERCRIMEN',
            colSpan: 4,
            styles: {
              halign: 'center',
              fontStyle: 'bold',
              fillColor: [30, 27, 75],
              textColor: [255, 255, 255],
              fontSize: 9.5,
              cellPadding: 2.2,
            },
          },
        ],
        [
          {
            content: 'REGISTRO DE ACTUACIONES, RESGUARDO DE EVIDENCIA Y TAREAS PERICIALES INFORMÁTICAS',
            colSpan: 4,
            styles: {
              halign: 'center',
              fontStyle: 'bold',
              fillColor: [240, 243, 250],
              textColor: [30, 27, 75],
              fontSize: 8,
              cellPadding: 1.5,
            },
          },
        ],
      ],
      body: [],
      theme: 'grid',
      styles: { fontSize: 8, cellPadding: 1.5, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 2.5;

    parte.cibercrimenRegistros.forEach((ciber, cIdx) => {
      if (currentY > pageHeight - 55) {
        doc.addPage();
        currentY = drawPoliceHeader(doc, config, 'PARTE DE NOVEDADES DE GUARDIA - DIVISIÓN CIBERCRIMEN', 10);
      }

      const ciberRows: any[] = [
        [
          { content: 'HORA:', styles: { fontStyle: 'bold', cellWidth: 26 } },
          { content: `${ciber.horaRegistro || '---'} hs.`, styles: { fontStyle: 'bold', cellWidth: 64 } },
          { content: 'PERSONAL A CARGO:', styles: { fontStyle: 'bold', cellWidth: 40 } },
          { content: ciber.personalACargo, styles: { fontStyle: 'bold', cellWidth: 52 } },
        ],
        [
          { content: 'DEPENDENCIA:', styles: { fontStyle: 'bold' } },
          { content: ciber.dependenciaSolicitante, colSpan: 3, styles: {} },
        ],
        [
          { content: 'TAREA REALIZADA:', styles: { fontStyle: 'bold' } },
          {
            content: ciber.tareaRealizada === 'Otro' ? ciber.otraTarea || 'Otro' : ciber.tareaRealizada,
            styles: { fontStyle: 'bold', textColor: [30, 27, 75] },
          },
          { content: 'PERSONA / DNI:', styles: { fontStyle: 'bold' } },
          {
            content: ciber.apellidoYNombre ? `${ciber.apellidoYNombre} (DNI: ${ciber.dni || '---'})` : 'Sin datos de persona / causante',
            styles: {},
          },
        ],
      ];

      const ciberPpiList = getCibercrimenPpiList(ciber);
      if (ciber.conPersonalPolicialInvolucrado || ciberPpiList.length > 0) {
        const ppiTxt =
          ciberPpiList.length > 0
            ? formatResumenPersonalPolicialReporte(ciberPpiList)
            : `SÍ: ${ciber.personalPolicial?.jerarquia || ''} (Plaza: ${ciber.personalPolicial?.plaza || 's/p'}) - Destino: ${ciber.personalPolicial?.destino || '---'} - ${ciber.personalPolicial?.unidadRegional || ''}`;
        ciberRows.push([
          {
            content:
              ciberPpiList.length > 1
                ? 'PERSONAL POLICIAL INVOLUCRADO (MÚLTIPLES):'
                : 'PERSONAL POLICIAL INVOLUCRADO (PPI):',
            colSpan: 2,
            styles: { fontStyle: 'bold', textColor: [180, 30, 30] },
          },
          { content: ppiTxt, colSpan: 2, styles: { fontStyle: 'bold' } },
        ]);
      }

      // Resumen de la Tarea Realizada
      ciberRows.push([
        {
          content: 'RESUMEN DE LA TAREA REALIZADA',
          colSpan: 4,
          styles: { halign: 'center', fontStyle: 'bold', fillColor: [243, 244, 246], textColor: [30, 27, 75] },
        },
      ]);
      ciberRows.push([
        {
          content: ciber.resumenTarea || 'Sin resumen registrado.',
          colSpan: 4,
          styles: { cellPadding: 2.2, fontStyle: 'normal' },
        },
      ]);

      if (ciber.observaciones) {
        ciberRows.push([
          { content: 'OBSERVACIONES:', styles: { fontStyle: 'bold' } },
          { content: ciber.observaciones, colSpan: 3, styles: {} },
        ]);
      }

      autoTable(doc, {
        startY: currentY,
        head: [
          [
            {
              content: String(cIdx + 1).padStart(2, '0'),
              styles: { halign: 'center', fontStyle: 'bold', cellWidth: 16, fillColor: [49, 46, 129], textColor: [255, 255, 255] },
            },
            {
              content: `ACTUACIÓN CIBERCRIMEN Nº ${String(cIdx + 1).padStart(2, '0')} - ${(ciber.tareaRealizada === 'Otro' ? ciber.otraTarea || 'OTRO' : ciber.tareaRealizada).toUpperCase()}`,
              colSpan: 3,
              styles: { halign: 'center', fontStyle: 'bold', fillColor: [49, 46, 129], textColor: [255, 255, 255], fontSize: 8.5 },
            },
          ],
        ],
        body: ciberRows,
        theme: 'grid',
        styles: { fontSize: 7.8, cellPadding: 1.5, lineColor: POLICE_BORDER, lineWidth: 0.2 },
        margin: { left: 14, right: 14 },
      });

      currentY = (doc as any).lastAutoTable.finalY + 3.5;
    });
  }

  // Bloque de firma(s): si se marcaron efectivos con "firmaParte", mostrar sus firmas; sino bloque genérico
  const incluirFirma =
    opts.incluirFirmaOficial !== false &&
    opts.incluirFirmaJefe !== false &&
    sec?.firmaOficial !== false &&
    sec?.firmaJefe !== false;
  if (incluirFirma) {
    const firmantesParte = (parte.funcionesPersonal || []).filter(
      (f) => f.firmaParte && f.personalNombre && f.personalNombre.trim().length > 0
    );

    if (firmantesParte.length === 0) {
      if (currentY > pageHeight - 45) {
        doc.addPage();
        currentY = 40;
      }
      const rightMargin = pageWidth - 20;
      const signWidth = 76;
      const signLeftX = rightMargin - signWidth;
      const signCenterX = signLeftX + signWidth / 2;

      doc.setDrawColor(50, 60, 75);
      doc.setLineWidth(0.4);
      doc.line(signLeftX, currentY + 14, rightMargin, currentY + 14);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(30, 41, 59);
      doc.text('OFICIAL DE SERVICIO / OFICIAL DE GUARDIA', signCenterX, currentY + 18, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.text('Firma, Aclaración y Sello Oficial', signCenterX, currentY + 22, { align: 'center' });
    } else if (firmantesParte.length === 1) {
      if (currentY > pageHeight - 48) {
        doc.addPage();
        currentY = 40;
      }
      const fm = firmantesParte[0];
      const cargo = fm.funcionSecundaria
        ? `${fm.funcion} / ${fm.funcionSecundaria}`
        : fm.funcion || 'Firma del Parte';
      const rightMargin = pageWidth - 20;
      const signWidth = 82;
      const signLeftX = rightMargin - signWidth;
      const signCenterX = signLeftX + signWidth / 2;

      doc.setDrawColor(50, 60, 75);
      doc.setLineWidth(0.4);
      doc.line(signLeftX, currentY + 14, rightMargin, currentY + 14);

      doc.setFontSize(8);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(fm.personalNombre.toUpperCase(), signCenterX, currentY + 18, {
        align: 'center',
        maxWidth: signWidth,
      });
      doc.setFontSize(7.3);
      doc.setTextColor(30, 41, 59);
      doc.text(cargo.toUpperCase(), signCenterX, currentY + 22, {
        align: 'center',
        maxWidth: signWidth,
      });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(71, 85, 105);
      doc.text('Firma, Aclaración y Sello Oficial', signCenterX, currentY + 25.5, { align: 'center' });
    } else {
      const cols = Math.min(3, firmantesParte.length);
      const marginX = 16;
      const usableWidth = pageWidth - marginX * 2;
      const gap = 8;
      const signWidth = Math.min(76, (usableWidth - gap * (cols - 1)) / cols);
      const rowHeight = 32;

      for (let i = 0; i < firmantesParte.length; i += cols) {
        if (currentY > pageHeight - 44) {
          doc.addPage();
          currentY = 30;
        }
        const rowItems = firmantesParte.slice(i, i + cols);
        const totalRowW = rowItems.length * signWidth + (rowItems.length - 1) * gap;
        const startX = (pageWidth - totalRowW) / 2;

        rowItems.forEach((fm, idxInRow) => {
          const leftX = startX + idxInRow * (signWidth + gap);
          const centerX = leftX + signWidth / 2;
          const cargo = fm.funcionSecundaria
            ? `${fm.funcion} / ${fm.funcionSecundaria}`
            : fm.funcion || 'Firma del Parte';

          doc.setDrawColor(50, 60, 75);
          doc.setLineWidth(0.4);
          doc.line(leftX, currentY + 14, leftX + signWidth, currentY + 14);

          doc.setFontSize(7.5);
          doc.setFont('helvetica', 'bold');
          doc.setTextColor(15, 23, 42);
          doc.text(fm.personalNombre.toUpperCase(), centerX, currentY + 18, {
            align: 'center',
            maxWidth: signWidth,
          });
          doc.setFontSize(6.8);
          doc.setTextColor(30, 41, 59);
          doc.text(cargo.toUpperCase(), centerX, currentY + 21.8, {
            align: 'center',
            maxWidth: signWidth,
          });
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(71, 85, 105);
          doc.text('Firma, Aclaración y Sello', centerX, currentY + 25.2, { align: 'center' });
        });

        currentY += rowHeight;
      }
    }
  }

  drawPoliceFooter(doc, config);
  return doc;
}

/**
 * Devuelve los bytes Uint8Array del Parte de Novedades de Guardia para vista previa
 * directa en canvas sin depender de fetch() sobre URLs blob:.
 */
export function generarPdfParteGuardiaBytes(
  parte: ParteNovedadesGuardia,
  config: ConfiguracionSistema,
  opts?: OpcionesPdfParte
): Uint8Array {
  const doc = buildParteGuardiaPdfDoc(parte, config, opts || {});
  const arr = doc.output('arraybuffer');
  return new Uint8Array(arr);
}

/**
 * 1. PARTE DE NOVEDADES DE GUARDIA OFICIAL
 */
export function generarPdfParteGuardia(
  parte: ParteNovedadesGuardia,
  config: ConfiguracionSistema,
  optionsOrPreview?: boolean | OpcionesPdfParte
): string {
  const opts: OpcionesPdfParte =
    typeof optionsOrPreview === 'boolean'
      ? { previewOnly: optionsOrPreview }
      : optionsOrPreview || {};

  const filename = `Parte_Guardia_${parte.grupoGuardia.replace(/\s+/g, '_')}_${parte.fechaInicio}.pdf`;

  if (opts.previewOnly) {
    const doc = buildParteGuardiaPdfDoc(parte, config, opts);
    return doc.output('bloburl').toString();
  }

  // Si ya viene con opciones elegidas desde ModalOpcionesImpresion, descargar directo; caso contrario abrir visor/configurador
  if (opts.orientacion || opts.tamano || opts.secciones) {
    const doc = buildParteGuardiaPdfDoc(parte, config, opts);
    doc.save(filename);
    return '';
  }

  requestPdfExport({
    title: `Parte de Novedades de Guardia - ${parte.grupoGuardia}`,
    fileName: filename,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc: ({ orientation, paperSize }) =>
      buildParteGuardiaPdfDoc(parte, config, {
        ...opts,
        orientacion: orientation,
        tamano: paperSize,
      }),
  });
  return '';
}

/**
 * 2. LIBRO DE REGISTRO DE EXPEDIENTES JUDICIALES
 */
export function generarPdfLibroExpedientes(
  expedientes: ExpedienteJudicial[],
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'LIBRO DE REGISTRO GENERAL DE EXPEDIENTES JUDICIALES Y OFICIOS',
      10
    );

    const totalExp = expedientes.length;
    const entregados = expedientes.filter((e) => e.estadoEntrega === 'Entregado').length;
    const pendientes = totalExp - entregados;
    const ppiTotal = expedientes.filter(
      (e) => e.ppi?.tienePPI || e.involucraPersonalPolicial || getPersonalPolicialEfectivos(e).length > 0
    ).length;
    const multiPpiTotal = expedientes.filter((e) => getPersonalPolicialEfectivos(e).length > 1).length;
    let resguardoPersonas = 0;
    const reqCounts: Record<string, number> = {};
    expedientes.forEach((exp) => {
      const req = exp.tipoRequerimiento || 'Otro';
      const weight =
        req === 'Resguardo de Evidencia' ? exp.personasVinculadas?.length || 1 : 1;
      if (req === 'Resguardo de Evidencia') resguardoPersonas += weight;
      reqCounts[req] = (reqCounts[req] || 0) + weight;
    });

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        {
          label: 'Total Expedientes',
          value: totalExp,
          subtitle: `${totalExp > 0 ? Math.round((entregados / totalExp) * 100) : 0}% elevados`,
          accentColor: [17, 38, 77],
        },
        {
          label: 'Elevados / Entregados',
          value: entregados,
          subtitle: 'Con constancia de entrega',
          accentColor: [15, 118, 110],
        },
        {
          label: 'Pendientes de Entrega',
          value: pendientes,
          subtitle: multiPpiTotal > 0 ? `Con PPI: ${ppiTotal} (${multiPpiTotal} c/ múltiples)` : `Con PPI involucrado: ${ppiTotal}`,
          accentColor: [217, 119, 6],
        },
        {
          label: 'Resguardo Evidencia',
          value: resguardoPersonas,
          subtitle: 'Personas vinculadas totales',
          accentColor: [29, 78, 216],
        },
      ],
      10
    );

    const reqChartItems = Object.entries(reqCounts).map(([label, value]) => ({ label, value }));
    const chartReqImg = renderHorizontalBarChartPng(reqChartItems, { width: 560, height: 245 });
    const chartEstadoImg = renderDonutChartPng(
      [
        { label: 'Entregado', value: entregados, color: '#0f766e' },
        { label: 'Pendiente', value: pendientes, color: '#d97706' },
      ],
      { width: 560, height: 245, centerLabel: 'EXPEDIENTES' }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        {
          title: 'Distribución por Tipo de Requerimiento',
          subtitle: 'Conteo ponderado (Resguardo de Evidencia por personas vinculadas)',
          imageDataUrl: chartReqImg,
        },
        {
          title: 'Estado de Elevación Judicial',
          subtitle: 'Proporción de expedientes elevados vs pendientes',
          imageDataUrl: chartEstadoImg,
        },
      ],
      10
    );

  const tableData = expedientes.map((exp, idx) => {
    // Si es Resguardo de Evidencia, especificar cantidad de personas
    let cantPersonas = '';
    if (exp.personasVinculadas && exp.personasVinculadas.length > 0) {
      cantPersonas = `\n(${exp.personasVinculadas.length} pers. vinculadas)`;
    }

    const efectivosExp = getPersonalPolicialEfectivos(exp);
    const ppiTexto =
      efectivosExp.length > 0
        ? formatResumenPersonalPolicialReporte(efectivosExp)
        : exp.ppi?.tienePPI
        ? `SÍ: ${exp.ppi.jerarquia || ''} ${exp.ppi.apellidoYNombre || ''} (DNI ${exp.ppi.dni || ''})`
        : 'NO';

    return [
      idx + 1,
      exp.fechaRegistro,
      exp.nroOficioLetras || '---',
      exp.nroExpediente || '---',
      exp.caratulaOrigen || '---',
      exp.dependenciaSolicitante || '---',
      `${exp.tipoRequerimiento}${cantPersonas}`,
      ppiTexto,
      exp.estadoEntrega === 'Entregado'
        ? `Entregado (${exp.fechaElevacion || 's/f'})`
        : 'Pendiente',
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [[
      'N°',
      'Fecha',
      'N° Oficio / Letras',
      'N° Expediente',
      'Carátula / Origen',
      'Dependencia Solicitante',
      'Tipo Requerimiento',
      'PPI',
      'Estado Elevación'
    ]],
    body: tableData,
    theme: 'striped',
    headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2, lineColor: [200, 210, 225], lineWidth: 0.1 },
    margin: { left: 10, right: 10 },
  });

    // Firma oficial exclusiva del Jefe (A la derecha)
    const finalY = (doc as any).lastAutoTable.finalY + 10;
    drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / UNIDAD');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Libro_Expedientes_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Libro de Registro de Expedientes Judiciales',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 3. FICHA TÉCNICA VEHICULAR CON FILTRO MODAL DE SECCIONES Y FECHAS DE REPARACIONES
 */
export interface OpcionesFichaVehicular {
  incluirIdentificacion: boolean;
  incluirCondicion: boolean;
  incluirService: boolean;
  incluirRtoYSeguro: boolean;
  incluirReparaciones: boolean;
  incluirFirma: boolean;
  periodoReparaciones: 'todas' | 'semanal' | 'mensual' | 'anual' | 'rango';
  fechaDesde?: string;
  fechaHasta?: string;
}

export function generarPdfFichaTecnicaVehicular(
  movil: MovilPolicial,
  todasReparaciones: ReparacionMecanica[],
  opciones: OpcionesFichaVehicular,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    const pageWidth = doc.internal.pageSize.getWidth();
    let currentY = drawPoliceHeader(
      doc,
      config,
      'FICHA TÉCNICA VEHICULAR',
      10
    );

  // Filtrado de reparaciones según el período
  let reparacionesFiltradas = todasReparaciones.filter((r) => r.movilId === movil.id);
  const now = new Date();

  if (opciones.periodoReparaciones === 'semanal') {
    const haceUnaSemana = new Date();
    haceUnaSemana.setDate(now.getDate() - 7);
    reparacionesFiltradas = reparacionesFiltradas.filter((r) => new Date(r.fecha) >= haceUnaSemana);
  } else if (opciones.periodoReparaciones === 'mensual') {
    const mesActual = now.getMonth();
    const anioActual = now.getFullYear();
    reparacionesFiltradas = reparacionesFiltradas.filter((r) => {
      const d = new Date(r.fecha);
      return d.getMonth() === mesActual && d.getFullYear() === anioActual;
    });
  } else if (opciones.periodoReparaciones === 'anual') {
    const anioActual = now.getFullYear();
    reparacionesFiltradas = reparacionesFiltradas.filter((r) => new Date(r.fecha).getFullYear() === anioActual);
  } else if (opciones.periodoReparaciones === 'rango' && opciones.fechaDesde && opciones.fechaHasta) {
    const desde = new Date(opciones.fechaDesde);
    const hasta = new Date(opciones.fechaHasta);
    reparacionesFiltradas = reparacionesFiltradas.filter((r) => {
      const d = new Date(r.fecha);
      return d >= desde && d <= hasta;
    });
  }

  const HEADER_FILL: [number, number, number] = [239, 246, 255]; // Azul claro de la imagen
  const HEADER_TEXT: [number, number, number] = [23, 37, 84]; // Azul marino oscuro
  const HEADER_BORDER: [number, number, number] = [191, 219, 254]; // Borde celeste

  // I. IDENTIFICACIÓN Y DATOS REGISTRALES
  if (opciones.incluirIdentificacion) {
    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'I. IDENTIFICACIÓN Y DATOS REGISTRALES',
            colSpan: 4,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
      ],
      body: [
        [
          { content: 'Interno Policial:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: `N° ${movil.nroMovilInterno}`, styles: { fontStyle: 'bold', textColor: [15, 23, 42] } },
          { content: 'Dominio (Patente):', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.dominioPatente, styles: { fontStyle: 'bold', textColor: [15, 23, 42] } },
        ],
        [
          { content: 'Tipo de Móvil:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.tipo },
          { content: 'Año / Modelo:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: String(movil.anioModelo || '2022') },
        ],
        [
          { content: 'Marca:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.marca },
          { content: 'Modelo:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.modelo },
        ],
        [
          { content: 'Chasis N°:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.chasisNro || '8CHMD3410LP006518', styles: { fontStyle: 'normal' } },
          { content: 'Motor N°:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.motorNro || 'MD34EL007923', styles: { fontStyle: 'normal' } },
        ],
        [
          { content: 'Dependencia Asig.:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.dependenciaAsignada || config.dependencia || 'Delegación Policía Científica Laguna Blanca', colSpan: 3 },
        ],
      ],
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // II. ESTADO OPERATIVO Y CONDICIÓN MECÁNICA
  if (opciones.incluirCondicion) {
    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'II. ESTADO OPERATIVO Y CONDICIÓN MECÁNICA',
            colSpan: 4,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
      ],
      body: [
        [
          { content: 'Estado de Revista:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: (movil.estadoOperativo || 'Sin definir').toUpperCase(), styles: { fontStyle: 'bold', textColor: movil.estadoOperativo === 'En Servicio' ? [22, 101, 52] : [185, 28, 28] } },
          { content: 'Condición General:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: (movil.condicionGeneral || 'Sin definir').toUpperCase(), styles: { fontStyle: 'bold', textColor: [15, 23, 42] } },
        ],
      ],
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // III. MANTENIMIENTO PREVENTIVO (SERVICE)
  if (opciones.incluirService) {
    const kmRestantes = movil.proximoServiceKm - movil.kilometrajeActual;
    const faltanText = kmRestantes > 0
      ? `Faltan ${kmRestantes.toLocaleString('es-AR')} Km para el próximo servis (Faltan: ${kmRestantes.toLocaleString('es-AR')} Km)`
      : `¡Service vencido por ${Math.abs(kmRestantes).toLocaleString('es-AR')} Km!`;

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'III. MANTENIMIENTO PREVENTIVO (SERVICE)',
            colSpan: 4,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
      ],
      body: [
        [
          { content: 'Odómetro Actual:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: `${movil.kilometrajeActual.toLocaleString('es-AR')} Km`, styles: { fontStyle: 'bold' } },
          { content: 'Próximo Service (+3000):', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: `${movil.proximoServiceKm.toLocaleString('es-AR')} Km`, styles: { fontStyle: 'bold' } },
        ],
        [
          { content: 'Último Service:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.ultimoServiceFecha || '15/09/2026' },
          { content: 'Km Último Service:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: `${movil.ultimoServiceKm.toLocaleString('es-AR')} Km` },
        ],
        [
          { content: 'Diagnóstico Service:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          {
            content: faltanText,
            colSpan: 3,
            styles: {
              fontStyle: 'bold',
              textColor: kmRestantes > 0 ? [21, 128, 61] : [185, 28, 28],
            },
          },
        ],
      ],
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 1.5;

    // Barra gráfica de progreso de service responsive
    const barWidth = Math.max(80, pageWidth - 28);
    const barHeight = 2.4;
    const progressPercent = Math.min(
      1,
      Math.max(
        0.1,
        (movil.kilometrajeActual - movil.ultimoServiceKm) /
          Math.max(1, movil.proximoServiceKm - movil.ultimoServiceKm)
      )
    );
    doc.setFillColor(238, 242, 255); // Fondo azul muy claro
    doc.roundedRect(14, currentY, barWidth, barHeight, 1.2, 1.2, 'F');
    doc.setFillColor(37, 99, 235); // Barra azul cargada
    doc.roundedRect(14, currentY, barWidth * progressPercent, barHeight, 1.2, 1.2, 'F');
    currentY += 4.5;
  }

  // IV. VERIFICACIÓN TÉCNICA VEHICULAR (RTO / VTV)
  if (opciones.incluirRtoYSeguro) {
    const rtoText = movil.tipo === 'Motovehículo'
      ? 'No exigible para este tipo de vehículo (Motocicleta)'
      : `Vencimiento RTO/VTV: ${movil.vencimientoRTO || '15/10/2027'} (Al día)`;

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'IV. VERIFICACIÓN TÉCNICA VEHICULAR (RTO / VTV)',
            colSpan: 2,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
      ],
      body: [
        [
          { content: rtoText, colSpan: 2, styles: { textColor: [51, 65, 85] } },
        ],
      ],
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;

    // V. PÓLIZA Y COBERTURA DE SEGURO AUTOMOTOR
    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'V. PÓLIZA Y COBERTURA DE SEGURO AUTOMOTOR',
            colSpan: 4,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
      ],
      body: [
        [
          { content: 'Aseguradora:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.aseguradora || 'La Caja' },
          { content: 'Póliza N°:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.nroPoliza || '51900187668' },
        ],
        [
          { content: 'Vencimiento Seguro:', styles: { fontStyle: 'bold', textColor: [51, 65, 85] } },
          { content: movil.vencimientoSeguro || '13/10/2026', colSpan: 3 },
        ],
      ],
      theme: 'plain',
      styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // VI. HISTORIAL DE REPARACIONES Y MANTENIMIENTO CORRECTIVO
  if (opciones.incluirReparaciones) {
    const rowsRep = reparacionesFiltradas.map((r) => [
      r.fecha,
      `[${r.tipoIntervencion}] ${r.descripcion}`,
      r.repuestosCambiados || r.descripcion,
      `${r.tallerProveedor} [Reparado] $${r.costoPresupuesto.toLocaleString('es-AR')}`,
    ]);

    autoTable(doc, {
      startY: currentY,
      head: [
        [
          {
            content: 'VI. HISTORIAL DE REPARACIONES Y MANTENIMIENTO CORRECTIVO',
            colSpan: 4,
            styles: {
              fillColor: HEADER_FILL,
              textColor: HEADER_TEXT,
              fontStyle: 'bold',
              fontSize: 8.5,
              halign: 'left',
              lineWidth: 0.2,
              lineColor: HEADER_BORDER,
            },
          },
        ],
        ['Fecha', 'Avería / Novedad', 'Reparación / Solución', 'Taller / Estado'],
      ],
      body:
        rowsRep.length > 0
          ? rowsRep
          : [
              [
                {
                  content: 'Sin reparaciones mecánicas registradas en el período seleccionado.',
                  colSpan: 4,
                  styles: { halign: 'center', fontStyle: 'italic', textColor: [100, 116, 139] },
                },
              ],
            ],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.6, lineColor: [203, 213, 225], lineWidth: 0.15 },
      headStyles: { fillColor: [241, 245, 249], textColor: [30, 41, 59], fontStyle: 'bold' },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 3;
  }

  // VII. OBSERVACIONES GENERALES Y NOVEDADES
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: 'VII. OBSERVACIONES GENERALES Y NOVEDADES',
          colSpan: 2,
          styles: {
            fillColor: HEADER_FILL,
            textColor: HEADER_TEXT,
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'left',
            lineWidth: 0.2,
            lineColor: HEADER_BORDER,
          },
        },
      ],
    ],
    body: [
      [
        {
          content: movil.observaciones || 'Sin observaciones mecánicas registradas a la fecha.',
          colSpan: 2,
          styles: { textColor: [51, 65, 85], fontStyle: 'normal' },
        },
      ],
    ],
    theme: 'plain',
    styles: { fontSize: 8, cellPadding: 1.6, lineColor: [226, 232, 240], lineWidth: 0.1 },
    margin: { left: 14, right: 14 },
  });
  currentY = (doc as any).lastAutoTable.finalY + 8;

  // Firma oficial exclusiva del Jefe (A la derecha)
  if (opciones.incluirFirma) {
    drawRightSignatureBlock(doc, currentY, 'JEFE DE DIVISIÓN / UNIDAD');
  }

  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Ficha_Tecnica_Movil_${movil.nroMovilInterno}_${movil.dominioPatente}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: `Ficha Técnica Vehicular - Interno ${movil.nroMovilInterno}`,
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 4. PLANILLA OFICIAL DE RECARGOS OPERATIVOS PARA FIRMA
 */
export function generarPdfPlanillaRecargos(
  recargos: RecargoOperativo[],
  personalMap: Map<string, Personal>,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'PLANILLA OFICIAL DE LIQUIDACIÓN Y CUMPLIMIENTO DE RECARGOS DE SERVICIO',
      10
    );

    const totalRecargos = recargos.length;
    const totalAsignaciones = recargos.reduce((acc, r) => acc + (r.personalIds?.length || 0), 0);
    const totalHoras = recargos.reduce((acc, r) => acc + (Number(r.horasCalculadas) || 0) * Math.max(1, r.personalIds?.length || 1), 0);
    const vigentesCount = recargos.filter((r) => r.estado === 'Vigente').length;

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        { label: 'Servicios de Recargo', value: totalRecargos, subtitle: 'Órdenes registradas', accentColor: [17, 38, 77] },
        { label: 'Efectivos Asignados', value: totalAsignaciones, subtitle: 'Turnos cubiertos', accentColor: [29, 78, 216] },
        { label: 'Carga Horaria Total', value: `${Math.round(totalHoras * 10) / 10} hs`, subtitle: 'Horas hombre computadas', accentColor: [15, 118, 110] },
        { label: 'Recargos Vigentes', value: vigentesCount, subtitle: `Finalizados/Susp.: ${totalRecargos - vigentesCount}`, accentColor: [217, 119, 6] },
      ],
      10
    );

    const tipoCounts: Record<string, number> = {};
    const estadoCounts: Record<string, number> = {};
    recargos.forEach((r) => {
      const t = r.tipoRecargo || r.tipoServicio || 'Otro';
      tipoCounts[t] = (tipoCounts[t] || 0) + Math.max(1, r.personalIds?.length || 1);
      const est = r.estado || 'Vigente';
      estadoCounts[est] = (estadoCounts[est] || 0) + 1;
    });

    const chartTipos = renderHorizontalBarChartPng(
      Object.entries(tipoCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245 }
    );
    const chartEstados = renderDonutChartPng(
      Object.entries(estadoCounts).map(([label, value]) => ({
        label,
        value,
        color: label === 'Vigente' ? '#0f766e' : label === 'Finalizado' ? '#1d4ed8' : '#d97706',
      })),
      { width: 560, height: 245, centerLabel: 'RECARGOS' }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Efectivos por Tipo de Recargo', subtitle: 'Distribución de asignaciones operativas', imageDataUrl: chartTipos },
        { title: 'Estado de los Servicios', subtitle: 'Vigentes, finalizados y suspendidos', imageDataUrl: chartEstados },
      ],
      10
    );

  const tableRows: any[] = [];
  let index = 1;

  recargos.forEach((rec) => {
    rec.personalIds.forEach((pid) => {
      const p = personalMap.get(pid);
      tableRows.push([
        index++,
        rec.fecha || rec.fechaServicio || '---',
        p ? `${p.jerarquia} ${p.apellidoYNombre}` : 'No encontrado',
        p ? p.dni : '---',
        p ? p.plaza : '---',
        rec.tipoRecargo || rec.tipoServicio || '---',
        rec.lugarCobertura || rec.lugar || '---',
        `${rec.horaDesde || rec.horaInicio || '--:--'} a ${rec.horaHasta || rec.horaFin || '--:--'} (${rec.horasCalculadas || 0} hs)`,
        rec.seEncuentraDeGuardia ? 'SÍ' : 'NO',
        rec.estado,
        '____________________', // Espacio para firma
      ]);
    });
  });

  autoTable(doc, {
    startY: currentY,
    head: [[
      'N°',
      'Fecha',
      'Personal Policial',
      'DNI',
      'Plaza',
      'Tipo de Recargo',
      'Lugar de Cobertura',
      'Horario / Horas',
      'De Guardia',
      'Estado',
      'Firma Efectivo'
    ]],
    body: tableRows,
    theme: 'grid',
    headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    styles: { fontSize: 7, cellPadding: 1.6, lineColor: [200, 210, 225], lineWidth: 0.1 },
    margin: { left: 10, right: 10 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / UNIDAD');
  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Planilla_Recargos_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Planilla Oficial de Recargos de Servicio',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 5. LEGAJO INDIVIDUAL DE PERSONAL POLICIAL
 */
export function generarPdfLegajoPersonal(
  personal: Personal,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      `LEGAJO POLICIAL INDIVIDUAL - ${(personal.jerarquia || '').toUpperCase()} ${(personal.apellidoYNombre || '').toUpperCase()}`,
      12
    );

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'DATOS PERSONALES Y SITUACIÓN DE REVISTA', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
    body: [
      [
        { content: 'APELLIDO Y NOMBRE:', styles: { fontStyle: 'bold' } },
        { content: personal.apellidoYNombre },
        { content: 'JERARQUÍA:', styles: { fontStyle: 'bold' } },
        { content: personal.jerarquia, styles: { fontStyle: 'bold', textColor: POLICE_NAVY } },
      ],
      [
        { content: 'DNI / CÉDULA PROV.:', styles: { fontStyle: 'bold' } },
        { content: `${personal.dni}${personal.cedulaProvincial ? `  |  CP: ${personal.cedulaProvincial}` : ''}  (${personal.sexo})` },
        { content: 'PLAZA / LEGAJO:', styles: { fontStyle: 'bold' } },
        { content: personal.plaza },
      ],
      [
        { content: 'ESTADO DE REVISTA:', styles: { fontStyle: 'bold' } },
        { content: personal.estado, styles: { fontStyle: 'bold', textColor: personal.estado === 'Activo' ? [22, 101, 52] : [185, 28, 28] } },
        { content: 'SECCIÓN / GRUPO:', styles: { fontStyle: 'bold' } },
        { content: personal.seccionGrupo },
      ],
      [
        { content: 'FECHA NACIMIENTO:', styles: { fontStyle: 'bold' } },
        { content: personal.fechaNacimiento || '---' },
        { content: 'ESTADO CIVIL:', styles: { fontStyle: 'bold' } },
        { content: personal.estadoCivil || '---' },
      ],
      [
        { content: 'DOMICILIO:', styles: { fontStyle: 'bold' } },
        { content: personal.domicilio || '---', colSpan: 3 },
      ],
      [
        { content: 'TELÉFONO / EMAIL:', styles: { fontStyle: 'bold' } },
        { content: `${personal.telefono}  |  ${personal.email}`, colSpan: 3 },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'LICENCIA DE CONDUCIR Y COBERTURA MÉDICA', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
    body: [
      [
        { content: 'LICENCIA DE CONDUCIR N°:', styles: { fontStyle: 'bold' } },
        { content: personal.licenciaNro || 'Sin registrar' },
        { content: 'CATEGORÍA / VTO:', styles: { fontStyle: 'bold' } },
        { content: `${personal.licenciaCategoria || '---'} (Vto: ${personal.licenciaVencimiento || '---'})` },
      ],
      [
        { content: 'OBRA SOCIAL N°:', styles: { fontStyle: 'bold' } },
        { content: personal.obraSocialNro || '---' },
        { content: 'CREDENCIAL POLICIAL N°:', styles: { fontStyle: 'bold' } },
        { content: personal.credencialNro || '---' },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // Equipamiento a Cargo: Armamento y Chaleco Balístico (Con verificación de retención)
  const arm = personal.armamento;
  const chal = personal.chaleco;

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'EQUIPAMIENTO POLICIAL PROVISTO A CARGO', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
    body: [
      [
        { content: 'ARMAMENTO:', styles: { fontStyle: 'bold' } },
        { content: `${arm.marca} ${arm.modelo} Cal. ${arm.calibre} - Serie N°: ${arm.serieNro}` },
        { content: 'ESTADO ARMA:', styles: { fontStyle: 'bold' } },
        {
          content: arm.secuestradoORetenido ? `RETENIDA/SECUESTRADA: ${arm.causaSecuestro || 'Sin causa especificada'}` : 'VIGENTE EN PODER DEL EFECTIVO',
          styles: { fontStyle: 'bold', textColor: arm.secuestradoORetenido ? [185, 28, 28] : [22, 101, 52] },
        },
      ],
      [
        { content: 'CHALECO BALÍSTICO:', styles: { fontStyle: 'bold' } },
        { content: `Serie N°: ${chal.serieNro || '---'} - Talla: ${chal.talla || '---'} - Lote: ${chal.lote || '---'}` },
        { content: 'ESTADO CHALECO:', styles: { fontStyle: 'bold' } },
        {
          content: chal.secuestradoORetenido ? `RETENIDO: ${chal.causaSecuestro || 'Sin causa'}` : 'VIGENTE ASIGNADO',
          styles: { fontStyle: 'bold', textColor: chal.secuestradoORetenido ? [185, 28, 28] : [22, 101, 52] },
        },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  // Firma oficial del Jefe o Personal a Cargo (A la derecha)
  const finalY = (doc as any).lastAutoTable.finalY + 10;
  drawRightSignatureBlock(
    doc,
    finalY,
    'JEFE / PERSONAL A CARGO',
    'Firma, Aclaración y Sello Oficial'
  );

  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Legajo_${personal.dni || 'SD'}_${(personal.apellidoYNombre || 'Personal').replace(/\s+/g, '_')}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: `Legajo Policial - ${personal.jerarquia} ${personal.apellidoYNombre}`,
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 6. REPORTE EJECUTIVO DE GESTIÓN Y ESTADÍSTICAS
 */
export function generarPdfReporteEjecutivo(
  stats: {
    totalPersonalActivo: number;
    personalLicencia: number;
    expedientesPeriodo: number;
    faltaOficio: number;
    ppiCount: number;
    movilesOperativos: number;
    movilesTaller: number;
    resguardoTotalPersonas: number;
    periodoNombre: string;
    tareasDistribucion: { name: string; count: number }[];
    dependenciasDistribucion: { name: string; count: number }[];
    mensualData?: Array<{ mes: string; expedientes: number; intervenciones?: number; io?: number }>;
    intervencionesTotal?: number;
    ioTotal?: number;
    foliosTotal?: number;
    memosTotal?: number;
    recargosTotal?: number;
    licenciasVigentes?: number;
  },
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      `REPORTE OFICIAL EJECUTIVO DE GESTIÓN Y ESTADÍSTICAS - ${(stats.periodoNombre || 'PERÍODO').toUpperCase()}`,
      10
    );

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        {
          label: 'Personal Activo',
          value: stats.totalPersonalActivo,
          subtitle: `En licencia: ${stats.personalLicencia}`,
          accentColor: [17, 38, 77],
        },
        {
          label: 'Expedientes Período',
          value: stats.expedientesPeriodo,
          subtitle: `Falta Oficio: ${stats.faltaOficio} · PPI: ${stats.ppiCount}`,
          accentColor: [29, 78, 216],
        },
        {
          label: 'Móviles Operativos',
          value: `${stats.movilesOperativos}/${stats.movilesOperativos + stats.movilesTaller}`,
          subtitle: `En taller / F.S.: ${stats.movilesTaller}`,
          accentColor: [15, 118, 110],
        },
        {
          label: 'Resguardo Evidencia',
          value: stats.resguardoTotalPersonas,
          subtitle: 'Personas vinculadas (regla oficial)',
          accentColor: [217, 119, 6],
        },
      ],
      14
    );

    const chartLeftImg =
      stats.mensualData && stats.mensualData.length > 0
        ? renderGroupedBarChartPng(
            stats.mensualData.map((m) => ({
              label: m.mes,
              values: [
                { name: 'Expedientes', value: m.expedientes, color: '#11264d' },
                { name: 'Intervenciones', value: m.intervenciones ?? 0, color: '#0284c7' },
                { name: 'I.O.', value: m.io ?? 0, color: '#0f766e' },
              ],
            })),
            [
              { name: 'Expedientes', color: '#11264d' },
              { name: 'Intervenciones', color: '#0284c7' },
              { name: 'I.O.', color: '#0f766e' },
            ],
            { width: 560, height: 245 }
          )
        : renderHorizontalBarChartPng(
            stats.tareasDistribucion.map((t) => ({ label: t.name, value: t.count })),
            { width: 560, height: 245 }
          );

    const chartRightImg = renderDonutChartPng(
      stats.dependenciasDistribucion.map((d) => ({ label: d.name, value: d.count })),
      { width: 560, height: 245, centerLabel: 'REQUERIMIENTOS' }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        {
          title:
            stats.mensualData && stats.mensualData.length > 0
              ? 'Evolución Mensual de Actuaciones'
              : 'Distribución por Tarea Operativa',
          subtitle: 'Comparativa integral del período seleccionado',
          imageDataUrl: chartLeftImg,
        },
        {
          title: 'Dependencias Solicitantes',
          subtitle: 'Participación proporcional por origen',
          imageDataUrl: chartRightImg,
        },
      ],
      14
    );

  const kpiBody: any[] = [
    ['Total Personal de Planta Activo', `${stats.totalPersonalActivo} efectivos`],
    ['Personal en Uso de Licencia (Médica / Anual)', `${stats.personalLicencia} efectivos`],
    ['Expedientes Judiciales Tramitados en Período', `${stats.expedientesPeriodo} causas`],
    ['Intervenciones Urgentes sin Oficio Formal (Falta de Oficio)', `${stats.faltaOficio} casos`],
    ['Causas Judiciales con Personal Policial Involucrado (PPI)', `${stats.ppiCount} causas`],
    ['Parque Automotor Operativo vs Taller', `${stats.movilesOperativos} operativos / ${stats.movilesTaller} en taller`],
    ['Total Personas en Resguardo de Evidencia (Regla de Conteo)', `${stats.resguardoTotalPersonas} personas vinculadas`],
  ];
  if (typeof stats.intervencionesTotal === 'number') {
    kpiBody.push(['Intervenciones Periciales / de Guardia', `${stats.intervencionesTotal} actuaciones`]);
  }
  if (typeof stats.ioTotal === 'number') {
    kpiBody.push(['Inspecciones Oculares (I.O.)', `${stats.ioTotal} actas relevadas`]);
  }
  if (typeof stats.recargosTotal === 'number') {
    kpiBody.push(['Recargos de Servicio Registrados', `${stats.recargosTotal} órdenes`]);
  }
  if (typeof stats.foliosTotal === 'number' || typeof stats.memosTotal === 'number') {
    kpiBody.push([
      'Numerario y Despacho Administrativo',
      `${stats.foliosTotal ?? 0} folios asignados · ${stats.memosTotal ?? 0} memos/notas visibles`,
    ]);
  }
  if (typeof stats.licenciasVigentes === 'number') {
    kpiBody.push(['Licencias Policiales Registradas', `${stats.licenciasVigentes} trámites`]);
  }

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'INDICADORES CLAVE DE RENDIMIENTO OPERATIVO (KPIS)', colSpan: 2, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
    body: kpiBody,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255] },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'DISTRIBUCIÓN POR TAREA OPERATIVA / REQUERIMIENTO', colSpan: 2, styles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' } }]],
    body: stats.tareasDistribucion.map((t) => [t.name, `${t.count} intervenciones/personas`]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'DISTRIBUCIÓN POR DEPENDENCIA JUDICIAL / SOLICITANTE', colSpan: 2, styles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' } }]],
    body: stats.dependenciasDistribucion.map((d) => [d.name, `${d.count} requerimientos`]),
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / UNIDAD');
  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Reporte_Gestion_${stats.periodoNombre.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: `Reporte Ejecutivo de Gestión - ${stats.periodoNombre}`,
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 7. ACTA OFICIAL DE INSPECCIÓN OCULAR (I.O.)
 */
export function generarPdfInspeccionOcular(
  io: any,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      `ACTA OFICIAL DE INSPECCIÓN OCULAR - ${io.nroIO}`,
      12
    );

  const efectivosIo = getPersonalPolicialEfectivos(io);
  const ioBodyRows: any[] = [
    [
      { content: 'N° INSPECCIÓN OCULAR:', styles: { fontStyle: 'bold' } },
      { content: io.nroIO, styles: { fontStyle: 'bold', textColor: POLICE_NAVY } },
      { content: 'TIPO DE INSPECCIÓN:', styles: { fontStyle: 'bold' } },
      { content: io.tipo },
    ],
    [
      { content: 'FECHA Y HORA:', styles: { fontStyle: 'bold' } },
      { content: `${io.fecha} a las ${io.hora} hs.` },
      { content: 'CANTIDAD FOTOGRAFÍAS:', styles: { fontStyle: 'bold' } },
      { content: `${io.cantidadFotografias} tomas fotográficas` },
    ],
    [
      { content: 'LUGAR OCURRIDO:', styles: { fontStyle: 'bold' } },
      { content: io.lugar, colSpan: 3 },
    ],
    [
      { content: 'DEPENDENCIA SOLICITANTE:', styles: { fontStyle: 'bold' } },
      { content: io.dependenciaSolicitante, colSpan: 3 },
    ],
    [
      { content: 'EXPEDIENTE / CAUSA:', styles: { fontStyle: 'bold' } },
      { content: io.expedienteVinculado || 'Sin expediente formal vinculado aún', colSpan: 3 },
    ],
    [
      { content: 'PERSONAL TÉCNICO INTERVINIENTE:', styles: { fontStyle: 'bold' } },
      { content: io.personalInterviniente || 'Personal Pericial de Guardia', colSpan: 3 },
    ],
  ];

  if (io.involucraPersonalPolicial || efectivosIo.length > 0) {
    ioBodyRows.push([
      {
        content: efectivosIo.length > 1 ? 'PERSONAL POLICIAL (MÚLTIPLES):' : 'PERSONAL POLICIAL INVOLUCRADO:',
        styles: { fontStyle: 'bold', textColor: [153, 27, 27] },
      },
      {
        content:
          efectivosIo.length > 0
            ? formatResumenPersonalPolicialReporte(efectivosIo)
            : `${io.personalPolicial?.jerarquia || ''} ${io.personalPolicial?.apellidoYNombre || ''}`.trim() ||
              'Efectivo policial involucrado',
        colSpan: 3,
        styles: { fontStyle: efectivosIo.length > 1 ? 'bold' : 'normal' },
      },
    ]);
  }

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'DATOS DE LA INSPECCIÓN OCULAR PERICIAL', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
    body: ioBodyRows,
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  autoTable(doc, {
    startY: currentY,
    head: [[{ content: 'DESCRIPCIÓN DE LA ESCENA Y RELEVAMIENTO OCULAR', colSpan: 1, styles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' } }]],
    body: [
      [{ content: io.resumen || 'Sin descripción.', styles: { cellPadding: 3, fontSize: 8.5 } }],
    ],
    theme: 'grid',
    styles: { lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  if (io.conclusiones) {
    autoTable(doc, {
      startY: currentY,
      head: [[{ content: 'CONCLUSIONES PERICIALES PRELIMINARES', colSpan: 1, styles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' } }]],
      body: [
        [{ content: io.conclusiones, styles: { cellPadding: 3, fontSize: 8.5 } }],
      ],
      theme: 'grid',
      styles: { lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });
    currentY = (doc as any).lastAutoTable.finalY + 12;
  } else {
    currentY += 12;
  }

  drawRightSignatureBlock(doc, currentY, 'JEFE DE DIVISIÓN / UNIDAD');
  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Inspeccion_Ocular_${io.nroIO.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: `Acta Oficial de Inspección Ocular - ${io.nroIO}`,
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 8. REPORTE ESTADÍSTICO DE INSPECCIONES OCULARES POR TIPO
 */
export function generarPdfReporteInspeccionesOcularesPorTipo(
  inspecciones: InspeccionOcular[],
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'REPORTE OFICIAL DE INSPECCIONES OCULARES PERICIALES POR TIPO',
      12
    );

  // Estadísticas agrupadas por Tipo
  const porTipo: Record<string, { count: number; fotos: number }> = {};
  let totalFotos = 0;
  let fotosConfirmadas = 0;

  inspecciones.forEach((io) => {
    const t = io.tipo || 'Otras';
    if (!porTipo[t]) {
      porTipo[t] = { count: 0, fotos: 0 };
    }
    porTipo[t].count += 1;
    porTipo[t].fotos += io.cantidadFotografias || 0;
    totalFotos += io.cantidadFotografias || 0;
    if (io.fotosConfirmadas || io.fotosConformeFotografo) fotosConfirmadas += 1;
  });

  currentY = drawExecutiveKpiStrip(
    doc,
    currentY,
    [
      { label: 'Total Actas I.O.', value: inspecciones.length, subtitle: 'Relevamientos registrados', accentColor: [17, 38, 77] },
      { label: 'Tomas Fotográficas', value: totalFotos, subtitle: 'Evidencia visual capturada', accentColor: [29, 78, 216] },
      { label: 'Promedio Fotos/Acta', value: inspecciones.length > 0 ? Math.round((totalFotos / inspecciones.length) * 10) / 10 : 0, subtitle: 'Cobertura pericial', accentColor: [2, 132, 199] },
      { label: 'Fotos Confirmadas', value: `${fotosConfirmadas}/${inspecciones.length}`, subtitle: 'Control de conformidad', accentColor: [15, 118, 110] },
    ],
    14
  );

  const chartIoTipos = renderDonutChartPng(
    Object.entries(porTipo).map(([label, d]) => ({ label, value: d.count })),
    { width: 560, height: 245, centerLabel: 'ACTAS I.O.' }
  );
  const chartIoFotos = renderBarChartPng(
    Object.entries(porTipo).map(([label, d]) => ({ label, value: d.fotos })),
    { width: 560, height: 245, barColor: '#1d4ed8' }
  );
  currentY = drawChartSectionGrid(
    doc,
    currentY,
    [
      { title: 'Inspecciones por Tipo Pericial', subtitle: 'Participación porcentual de actas', imageDataUrl: chartIoTipos },
      { title: 'Volumen de Fotografías por Tipo', subtitle: 'Total de tomas fotográficas relevadas', imageDataUrl: chartIoFotos },
    ],
    14
  );

  const resumenFilas = Object.entries(porTipo).map(([tipo, data]) => [
    tipo,
    `${data.count} actas`,
    `${data.fotos} fotos`,
    `${Math.round((data.count / (inspecciones.length || 1)) * 100)} %`,
  ]);

  // Tabla Resumen por Tipo
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: `RESUMEN GENERAL: ${inspecciones.length} INSPECCIONES OCULARES (${totalFotos} FOTOGRAFÍAS RELEVADAS)`,
          colSpan: 4,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
      ['Tipo de Inspección Ocular', 'Total Actas', 'Fotografías Periciales', 'Proporción'],
    ],
    body:
      resumenFilas.length > 0
        ? resumenFilas
        : [['Sin inspecciones registradas', '0', '0', '0%']],
    theme: 'grid',
    styles: { fontSize: 8.5, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 5;

  // Tabla Detallada de Inspecciones
  const detalleFilas = inspecciones.map((io, idx) => {
    const efectivosIo = getPersonalPolicialEfectivos(io);
    const ppiResumen = efectivosIo.length > 0 ? `\n\n${formatResumenPersonalPolicialReporte(efectivosIo)}` : '';
    return [
      idx + 1,
      io.nroIO,
      `${io.fecha}\n${io.hora} hs`,
      io.tipo,
      io.lugar,
      io.dependenciaSolicitante,
      `${io.cantidadFotografias} f.`,
      `${io.resumen || '---'}${ppiResumen}`,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: 'NÓMINA DETALLADA DE INSPECCIONES OCULARES REALIZADAS',
          colSpan: 8,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
      ['N°', 'N° I.O.', 'Fecha/Hora', 'Tipo', 'Lugar', 'Dependencia Solicitante', 'Fotos', 'Resumen / Hecho'],
    ],
    body:
      detalleFilas.length > 0
        ? detalleFilas
        : [['---', 'Sin inspecciones registradas', '', '', '', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' },
    columnStyles: {
      0: { cellWidth: 8, halign: 'center' },
      1: { cellWidth: 26, fontStyle: 'bold' },
      2: { cellWidth: 22 },
      3: { cellWidth: 24 },
      4: { cellWidth: 35 },
      5: { cellWidth: 30 },
      6: { cellWidth: 14, halign: 'center', fontStyle: 'bold' },
      7: { cellWidth: 'auto' },
    },
    margin: { left: 10, right: 10 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / UNIDAD');
  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Reporte_Inspecciones_Oculares_Por_Tipo_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Reporte de Inspecciones Oculares por Tipo',
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 9. FORMULARIO OFICIAL EN BLANCO PARA REGISTRO DE PERSONAL A MANO
 */
export function generarPdfFormularioRegistroMano(
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    const pageWidth = doc.internal.pageSize.getWidth();
    let currentY = drawPoliceHeader(
      doc,
      config,
      'FORMULARIO OFICIAL DE DECLARACIÓN JURADA E INSCRIPCIÓN DE PERSONAL',
      12
    );

  // Cuadro informativo superior
  autoTable(doc, {
    startY: currentY,
    body: [
      [
        {
          content:
            'INSTRUCCIONES DE LLENADO: El presente formulario debe ser completado a mano con letra imprenta clara, legible y tinta indeleble (azul o negra). Los datos consignados tienen carácter de Declaración Jurada oficial ante la Institución Policial.',
          styles: {
            fontSize: 7.5,
            cellPadding: 2,
            fillColor: [241, 245, 249],
            textColor: [30, 41, 59],
            fontStyle: 'italic',
          },
        },
      ],
    ],
    theme: 'grid',
    styles: { lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // SECCIÓN 1: DATOS PERSONALES Y FILIATORIOS
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: '1. DATOS DE IDENTIFICACIÓN PERSONAL Y DOMICILIO (LLENADO A MANO)',
          colSpan: 2,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
    ],
    body: [
      [
        { content: 'APELLIDO Y NOMBRES COMPLETOS:\n\n____________________________________________________________________', styles: { cellPadding: 2.5 } },
        { content: 'D.N.I. N°:\n\n[   ][   ] . [   ][   ][   ] . [   ][   ][   ]', styles: { cellPadding: 2.5 } },
      ],
      [
        { content: 'SEXO:    [   ] Masculino (M)        [   ] Femenino (F)        [   ] Otro', styles: { cellPadding: 2.2 } },
        { content: 'FECHA DE NACIMIENTO:   ______ / ______ / ____________', styles: { cellPadding: 2.2 } },
      ],
      [
        { content: 'ESTADO CIVIL:   [   ] Soltero/a      [   ] Casado/a      [   ] Conviviente      [   ] Divorciado/a      [   ] Viudo/a', colSpan: 2, styles: { cellPadding: 2.2 } },
      ],
      [
        { content: 'DOMICILIO REAL:\n\nCalle / Ruta: ___________________________________________  N°: _________  Piso/Dpto: _________\n\nBarrio: ________________________________  Localidad / Depto: ________________________________', colSpan: 2, styles: { cellPadding: 2.5 } },
      ],
      [
        { content: 'TELÉFONO DE CONTACTO / CELULAR:\n\n________________________________________________________', styles: { cellPadding: 2.5 } },
        { content: 'CORREO ELECTRÓNICO:\n\n________________________________________________________', styles: { cellPadding: 2.5 } },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // SECCIÓN 2: SITUACIÓN DE REVISTA Y DESTINO
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: '2. DATOS DE REVISTA Y DESTINO POLICIAL',
          colSpan: 2,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
    ],
    body: [
      [
        { content: 'JERARQUÍA POLICIAL ACTUAL:\n\n________________________________________________________', styles: { cellPadding: 2.5 } },
        { content: 'N° DE PLAZA / N° DE LEGAJO PERSONAL:\n\n________________________________________________________', styles: { cellPadding: 2.5 } },
      ],
      [
        { content: 'SECCIÓN / GRUPO DE GUARDIA ASIGNADO:\n\n________________________________________________________', styles: { cellPadding: 2.5 } },
        { content: 'SITUACIÓN DE REVISTA:\n\n[   ] ACTIVO      [   ] EN COMISIÓN      [   ] LICENCIA      [   ] OTRO', styles: { cellPadding: 2.5 } },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // SECCIÓN 3: HABILITACIONES Y COBERTURA MÉDICA
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: '3. HABILITACIÓN DE CONDUCIR Y COBERTURA MÉDICA',
          colSpan: 3,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
    ],
    body: [
      [
        { content: 'LICENCIA DE CONDUCIR N°:\n\n______________________________' },
        { content: 'CATEGORÍA / CLASES:\n\n______________________________' },
        { content: 'VENCIMIENTO LICENCIA:\n\n______ / ______ / ____________' },
      ],
      [
        { content: 'OBRA SOCIAL (N° AFILIADO):\n\n______________________________' },
        { content: 'CREDENCIAL POLICIAL N°:\n\n______________________________', colSpan: 2 },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 3;

  // SECCIÓN 4: EQUIPAMIENTO POLICIAL PROVISTO A CARGO
  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: '4. EQUIPAMIENTO POLICIAL PROVISTO A CARGO (ARMAMENTO Y PROTECCIÓN BALÍSTICA)',
          colSpan: 2,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
    ],
    body: [
      [
        {
          content:
            'ARMAMENTO PROVISTO:\nMarca: ________________________________  Modelo: ________________________________\nCalibre: _______________________________  N° de Serie: ____________________________\nEstado:   [   ] Afectado en Mano / Normal         [   ] Secuestrado / Retenido por Sumario',
          styles: { cellPadding: 2.5 },
        },
        {
          content:
            'CHALECO BALÍSTICO PROVISTO:\nN° de Serie: ___________________________  Talle:  [  ] S   [  ] M   [  ] L   [  ] XL\nNivel Balístico: ________________________  Fecha Vto: ______ / ______ / ____________\nEstado:   [   ] Normal / En poder                  [   ] Retenido / En Depósito',
          styles: { cellPadding: 2.5 },
        },
      ],
    ],
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    margin: { left: 14, right: 14 },
  });

  currentY = (doc as any).lastAutoTable.finalY + 4;

  // CLÁUSULA DE DECLARACIÓN JURADA
  doc.setFontSize(7);
  doc.setFont('helvetica', 'italic');
  doc.setTextColor(50, 60, 75);
  doc.text(
    'DECLARO BAJO JURAMENTO que todos los datos contenidos en el presente formulario son verídicos, exactos y completos. Asimismo, me comprometo formalmente a notificar de inmediato cualquier cambio de domicilio, contacto, habilitación o equipamiento oficial a la División Personal y Superioridad dentro del plazo reglamentario.',
    14,
    currentY,
    { maxWidth: pageWidth - 28, align: 'justify' }
  );

  currentY += 12;

  const pageHeight = doc.internal.pageSize.getHeight();
  if (currentY > pageHeight - 40) {
    doc.addPage();
    currentY = 30;
  }

  doc.setDrawColor(50, 60, 75);
  doc.setLineWidth(0.4);

  // Línea Izquierda: FIRMA DEL NUEVO PERSONAL
  const leftLineEnd = Math.min(88, pageWidth * 0.43);
  const leftCenter = (16 + leftLineEnd) / 2;
  doc.line(16, currentY + 12, leftLineEnd, currentY + 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(17, 38, 77);
  doc.text('FIRMA DEL NUEVO PERSONAL', leftCenter, currentY + 16, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Aclaración: ____________________________________', leftCenter, currentY + 20, { align: 'center' });
  doc.text('D.N.I. N°: _______________________________________', leftCenter, currentY + 24, { align: 'center' });

  // Línea Derecha: RECEPCIÓN OFICIAL
  const rightLineEnd = pageWidth - 16;
  const rightLineStart = Math.max(pageWidth * 0.57, rightLineEnd - 72);
  const rightCenter = (rightLineStart + rightLineEnd) / 2;
  doc.line(rightLineStart, currentY + 12, rightLineEnd, currentY + 12);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(30, 41, 59);
  doc.text('RECEPCIONADO DIVISIÓN PERSONAL / GUARDIA', rightCenter, currentY + 16, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Firma, Aclaración y Sello Oficial', rightCenter, currentY + 20, { align: 'center' });

  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Formulario_Registro_Personal_Llenado_Manual_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Formulario Oficial de Inscripción de Personal',
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 10. REPORTE OFICIAL DEL MÓDULO DE ACCIDENTOLOGÍA VIAL (PERSONAL POLICIAL INVOLUCRADO)
 */
export function generarPdfReporteAccidentologia(
  registros: AccidentologiaRegistro[],
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'INFORME ESTADÍSTICO Y RELEVAMIENTO DE ACCIDENTOLOGÍA VIAL (PERSONAL POLICIAL INVOLUCRADO)',
      10
    );

    const totalReg = registros.length;
    const multiEfectivosCount = registros.filter((r) => getAccidentologiaEfectivos(r).length > 1).length;
    const conCasco = registros.filter((r) => (r.cascoPolicial || '').toLowerCase().includes('colocado') && !(r.cascoPolicial || '').toLowerCase().includes('no')).length;
    const pendientesDatos = registros.filter((r) => r.faltaDatos || (r.tipoLesiones || '').toLowerCase().includes('determinar')).length;
    const positivosAlc = registros.filter((r) => (r.alcohotest || '').toLowerCase().includes('positivo')).length;

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        {
          label: 'Total Siniestros',
          value: totalReg,
          subtitle:
            multiEfectivosCount > 0
              ? `${multiEfectivosCount} c/ múltiples efectivos`
              : 'Registros consolidados',
          accentColor: [17, 38, 77],
        },
        { label: 'Con Casco Colocado', value: conCasco, subtitle: `${totalReg > 0 ? Math.round((conCasco / totalReg) * 100) : 0}% del total`, accentColor: [15, 118, 110] },
        { label: 'Datos Pendientes', value: pendientesDatos, subtitle: 'Lesiones/Alcohotest a completar', accentColor: [217, 119, 6] },
        { label: 'Alcohotest Positivo', value: positivosAlc, subtitle: 'Detecciones registradas', accentColor: [220, 38, 38] },
      ],
      10
    );

    const siniestroCounts: Record<string, number> = {};
    const lesionCounts: Record<string, number> = {};
    registros.forEach((r) => {
      const ts = r.tipoSiniestro || 'Otro';
      siniestroCounts[ts] = (siniestroCounts[ts] || 0) + 1;
      const tl = r.tipoLesiones || 'A Determinar';
      lesionCounts[tl] = (lesionCounts[tl] || 0) + 1;
    });

    const chartSiniestros = renderHorizontalBarChartPng(
      Object.entries(siniestroCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245 }
    );
    const chartLesiones = renderDonutChartPng(
      Object.entries(lesionCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245, centerLabel: 'LESIONES' }
    );
    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Tipología de Siniestros Viales', subtitle: 'Frecuencia por mecánica del hecho', imageDataUrl: chartSiniestros },
        { title: 'Clasificación de Lesiones', subtitle: 'Severidad médica registrada', imageDataUrl: chartLesiones },
      ],
      10
    );

  const filas = registros.map((r, idx) => {
    const efectivosAcc = getAccidentologiaEfectivos(r);
    const efectivoColumna =
      efectivosAcc.length > 1
        ? formatResumenPersonalPolicialReporte(efectivosAcc)
        : `${r.jerarquia}\n${r.apellidoYNombre}\n(${r.destino})`;
    return [
      idx + 1,
      r.codigo,
      `${r.fecha}\n${r.horarioOcurrido}`,
      `${r.lugarOcurrido}\n(${r.localidad})`,
      efectivoColumna,
      `${r.tipoServicio}\n(${r.situacionLaboral})`,
      `${r.tipoRodadoPolicial}\nvs\n${r.tipoRodadoOtros}`,
      `Casco: ${r.cascoPolicial}\nRol: ${r.resultadoPolicial}`,
      `${r.tipoLesiones}\nAlc: ${r.alcohotest}`,
    ];
  });

  autoTable(doc, {
    startY: currentY,
    head: [
      [
        {
          content: `CONSOLIDADO OFICIAL: ${registros.length} REGISTROS DE SINIESTROS VIALES CON EFECTIVOS POLICIALES`,
          colSpan: 9,
          styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
        },
      ],
      [
        'N°',
        'Código',
        'Fecha / Hora',
        'Lugar y Localidad',
        'Efectivo Involucrado / Destino',
        'Servicio / Revista',
        'Rodados Involucrados',
        'Dinámica / Casco',
        'Lesiones / Alcohotest',
      ],
    ],
    body:
      filas.length > 0
        ? filas
        : [['---', 'Sin siniestros registrados', '', '', '', '', '', '', '']],
    theme: 'grid',
    styles: { fontSize: 7, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.2 },
    headStyles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' },
    margin: { left: 10, right: 10 },
  });

  const finalY = (doc as any).lastAutoTable.finalY + 10;
  drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / UNIDAD');
  drawPoliceFooter(doc, config);
  return doc;
  };

  const fileName = `Reporte_Accidentologia_Policial_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Informe Estadístico de Accidentología Vial Policial',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 11. CONSTANCIA INDIVIDUAL DE LICENCIA POLICIAL (RÉGIMEN DE LICENCIAS POLICIALES)
 */
export function generarPdfConstanciaLicencia(
  licencia: LicenciaPolicial,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      `CONSTANCIA OFICIAL DE LICENCIA POLICIAL - TIPO ${(licencia.tipoLicencia || 'GENERAL').toUpperCase()}`,
      12
    );

    const imputacionTexto =
      licencia.imputacionAnios && licencia.imputacionAnios.length > 0
        ? licencia.imputacionAnios.map((i) => `Período ${i.anio}: ${i.dias} día(s)`).join('  |  ')
        : 'No imputa saldo anual';

    autoTable(doc, {
      startY: currentY,
      head: [[{ content: '1. DATOS DEL EFECTIVO (HEREDADOS DE PERSONAL Y LEGAJO)', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
      body: [
        [
          { content: 'JERARQUÍA:', styles: { fontStyle: 'bold' } },
          { content: licencia.jerarquia, styles: { fontStyle: 'bold', textColor: POLICE_NAVY } },
          { content: 'APELLIDO Y NOMBRE:', styles: { fontStyle: 'bold' } },
          { content: licencia.apellidoYNombre, styles: { fontStyle: 'bold' } },
        ],
        [
          { content: 'D.N.I. N°:', styles: { fontStyle: 'bold' } },
          { content: licencia.dni },
          { content: 'FECHA DE INGRESO / ANTIGÜEDAD:', styles: { fontStyle: 'bold' } },
          { content: `${formatFechaDisplay(licencia.fechaIngreso)} (${licencia.antiguedadAnios} años)` },
        ],
      ],
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;

    const constanciaBody: any[] = [
      [
        { content: 'TIPO DE LICENCIA:', styles: { fontStyle: 'bold' } },
        {
          content: `${licencia.tipoLicencia}${licencia.subtipoEtiqueta ? ` — ${licencia.subtipoEtiqueta}` : ''}`,
          styles: { fontStyle: 'bold' },
        },
        { content: 'DISPOSICIÓN / EXPTE.:', styles: { fontStyle: 'bold' } },
        { content: licencia.disposicionNro || 'S/D' },
      ],
    ];
    if (licencia.opcionReglamentaria || licencia.autoridadConcesion) {
      constanciaBody.push([
        { content: 'ENCUADRE / MODALIDAD:', styles: { fontStyle: 'bold' } },
        { content: licencia.opcionReglamentaria || licencia.articuloReglamento || '-' },
        { content: 'AUTORIDAD:', styles: { fontStyle: 'bold' } },
        { content: licencia.autoridadConcesion || 'Superioridad' },
      ]);
    }
    constanciaBody.push(
      [
        { content: 'FECHA DE SALIDA:', styles: { fontStyle: 'bold' } },
        { content: formatFechaDisplay(licencia.fechaSalida), styles: { fontStyle: 'bold' } },
        {
          content: licencia.modoComputo === 'corridos' ? 'DÍAS CORRIDOS LICENCIA:' : 'DÍAS HÁBILES LICENCIA:',
          styles: { fontStyle: 'bold' },
        },
        {
          content: `${licencia.diasHabilesSolicitados} ${
            licencia.modoComputo === 'corridos' ? 'días corridos' : 'días hábiles administrativos'
          }`,
        },
      ],
      [
        { content: 'TRASLADO TERRESTRE (ART. 11):', styles: { fontStyle: 'bold' } },
        {
          content: licencia.diasViajeArt11 > 0
            ? `SÍ (+${licencia.diasViajeArt11} días por ${licencia.distanciaKm || 0} km)`
            : 'No solicitado / < 300 km (0 días)',
        },
        { content: 'ÚLTIMO DÍA DE LICENCIA:', styles: { fontStyle: 'bold' } },
        { content: formatFechaDisplay(licencia.fechaFinLicencia) },
      ],
      [
        { content: 'FECHA Y HORA DE REANUDACIÓN:', styles: { fontStyle: 'bold', textColor: POLICE_NAVY } },
        {
          content: `${formatFechaDisplay(licencia.fechaReanudacion)} a las ${licencia.horaReanudacion || '08:00'} hs.`,
          colSpan: 3,
          styles: { fontStyle: 'bold', textColor: [22, 101, 52] },
        },
      ],
      [
        { content: 'IMPUTACIÓN MULTI-AÑO:', styles: { fontStyle: 'bold' } },
        { content: imputacionTexto, colSpan: 3 },
      ]
    );
    if (licencia.esSinGoceHaberes) {
      constanciaBody.push([
        { content: 'CONSTANCIA ART. 62:', styles: { fontStyle: 'bold', textColor: [185, 28, 28] } },
        {
          content:
            'Licencia excepcional SIN GOCE DE HABERES. Este término NO es computable para antigüedad, retiro ni ascenso.',
          colSpan: 3,
          styles: { fontStyle: 'bold', textColor: [185, 28, 28] },
        },
      ]);
    }

    autoTable(doc, {
      startY: currentY,
      head: [[{ content: '2. DETALLE DE LICENCIA, CÓMPUTO DE DÍAS E IMPUTACIÓN', colSpan: 4, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }]],
      body: constanciaBody,
      theme: 'grid',
      styles: { fontSize: 8.5, cellPadding: 2.2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
      margin: { left: 14, right: 14 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 4;

    if (licencia.fueInterrumpida) {
      autoTable(doc, {
        startY: currentY,
        head: [[{ content: '3. INTERRUPCIÓN DE LICENCIA POR RAZONES DE SERVICIO (ART. 15)', colSpan: 4, styles: { fillColor: [185, 28, 28], textColor: [255, 255, 255], fontStyle: 'bold' } }]],
        body: [
          [
            { content: 'ESTADO:', styles: { fontStyle: 'bold' } },
            { content: 'INTERRUMPIDA', styles: { fontStyle: 'bold', textColor: [185, 28, 28] } },
            { content: 'FECHA DE INTERRUPCIÓN:', styles: { fontStyle: 'bold' } },
            { content: formatFechaDisplay(licencia.fechaInterrupcion) },
          ],
          [
            { content: 'DÍAS GOZADOS / RESTITUIDOS:', styles: { fontStyle: 'bold' } },
            {
              content: `Gozados: ${licencia.diasEfectivamenteGozados ?? 0} d.  |  Restituidos: ${licencia.diasRestituidos ?? 0} d.`,
              colSpan: 3,
            },
          ],
          [
            { content: 'MOTIVO (ART. 15):', styles: { fontStyle: 'bold' } },
            { content: licencia.motivoInterrupcion || 'Razones de servicio debidamente fundadas.', colSpan: 3 },
          ],
        ],
        theme: 'grid',
        styles: { fontSize: 8.5, cellPadding: 2.2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
        margin: { left: 14, right: 14 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 4;
    }

    if (licencia.observaciones) {
      autoTable(doc, {
        startY: currentY,
        head: [[{ content: 'OBSERVACIONES', styles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' } }]],
        body: [[licencia.observaciones]],
        theme: 'grid',
        styles: { fontSize: 8, cellPadding: 2.2, lineColor: POLICE_BORDER, lineWidth: 0.2 },
        margin: { left: 14, right: 14 },
      });
      currentY = (doc as any).lastAutoTable.finalY + 8;
    } else {
      currentY += 8;
    }

    drawRightSignatureBlock(doc, currentY, 'JEFE DE DIVISIÓN / DEPENDENCIA');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Constancia_Licencia_${licencia.dni}_${licencia.fechaSalida}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: `Constancia de Licencia - ${licencia.jerarquia} ${licencia.apellidoYNombre}`,
    fileName,
    defaultOrientation: 'portrait',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 12. REPORTE GENERAL DE LICENCIAS POLICIALES Y SALDOS POR PERSONAL
 */
export function generarPdfReporteLicencias(
  licencias: LicenciaPolicial[],
  resumenSaldos: Array<{
    jerarquia: string;
    apellidoYNombre: string;
    dni: string;
    antiguedadAnios: number;
    escalaArt7: number;
    totalDisponibles: number;
    totalUsados: number;
    aniosVencidos: string;
  }>,
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'REPORTE GENERAL DE RÉGIMEN DE LICENCIAS POLICIALES Y SALDOS DISPONIBLES',
      10
    );

    const totalLic = licencias.length;
    const interrumpidasCount = licencias.filter((l) => l.fueInterrumpida).length;
    const diasOtorgados = licencias.reduce((acc, l) => acc + (l.diasHabilesSolicitados || 0) + (l.diasViajeArt11 || 0), 0);
    const totalDispGlobal = resumenSaldos.reduce((acc, s) => acc + (s.totalDisponibles || 0), 0);

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        { label: 'Licencias Registradas', value: totalLic, subtitle: 'Trámites en período', accentColor: [17, 38, 77] },
        { label: 'Días Otorgados', value: diasOtorgados, subtitle: 'Incluye traslado Art. 11', accentColor: [29, 78, 216] },
        { label: 'Interrumpidas Art. 15', value: interrumpidasCount, subtitle: 'Por razones de servicio', accentColor: [220, 38, 38] },
        { label: 'Saldo Global Disp.', value: `${totalDispGlobal} d.`, subtitle: `${resumenSaldos.length} efectivos evaluados`, accentColor: [15, 118, 110] },
      ],
      10
    );

    const licTipoCounts: Record<string, number> = {};
    licencias.forEach((l) => {
      const k = l.tipoLicencia || 'Otra';
      licTipoCounts[k] = (licTipoCounts[k] || 0) + 1;
    });
    const topSaldos = [...resumenSaldos]
      .sort((a, b) => b.totalDisponibles - a.totalDisponibles)
      .slice(0, 8)
      .map((s) => ({ label: s.apellidoYNombre, value: s.totalDisponibles }));

    const chartLicTipos = renderDonutChartPng(
      Object.entries(licTipoCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245, centerLabel: 'LICENCIAS' }
    );
    const chartSaldos = renderHorizontalBarChartPng(topSaldos, {
      width: 560,
      height: 245,
      barColor: '#0f766e',
      emptyMessage: 'Sin saldos calculados',
    });

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Distribución por Tipo de Licencia', subtitle: 'Anual, Invernal, Extraordinarias y Excepcionales', imageDataUrl: chartLicTipos },
        { title: 'Mayor Saldo Disponible (Días)', subtitle: 'Ranking de días acumulados pendientes de goce', imageDataUrl: chartSaldos },
      ],
      10
    );

    autoTable(doc, {
      startY: currentY,
      head: [
        [{ content: `NÓMINA DE LICENCIAS REGISTRADAS (${licencias.length})`, colSpan: 8, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }],
        ['N°', 'Jerarquía / Apellido y Nombre', 'DNI', 'Tipo', 'Salida', 'Días + Art.11', 'Reanudación (08:00 hs)', 'Imputación / Estado'],
      ],
      body: licencias.length > 0
        ? licencias.map((l, idx) => [
            idx + 1,
            `${l.jerarquia}\n${l.apellidoYNombre}`,
            l.dni,
            l.subtipoEtiqueta ? `${l.tipoLicencia}\n(${l.subtipoEtiqueta})` : l.tipoLicencia,
            formatFechaDisplay(l.fechaSalida),
            `${l.diasHabilesSolicitados} ${l.modoComputo === 'corridos' ? 'd. corr.' : 'd. háb.'}${
              l.diasViajeArt11 > 0 ? ` (+${l.diasViajeArt11} Art.11)` : ''
            }`,
            `${formatFechaDisplay(l.fechaReanudacion)} ${l.horaReanudacion || '08:00'}`,
            `${
              (l.imputacionAnios || []).map((i) => `${i.anio}:${i.dias}d`).join(', ') || 'No descuenta Anual'
            }${l.fueInterrumpida ? '\n[INTERRUMPIDA ART.15]' : ''}`,
          ])
        : [['---', 'Sin licencias registradas', '', '', '', '', '', '']],
      theme: 'grid',
      styles: { fontSize: 7.3, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.15 },
      headStyles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' },
      margin: { left: 10, right: 10 },
    });

    currentY = (doc as any).lastAutoTable.finalY + 6;

    autoTable(doc, {
      startY: currentY,
      head: [
        [{ content: 'BALANCE DE DÍAS DISPONIBLES POR EFECTIVO (ESCALA ART. 7)', colSpan: 7, styles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' } }],
        ['Jerarquía', 'Apellido y Nombre', 'DNI', 'Antigüedad', 'Escala Art. 7', 'Usados / Disponibles', 'Años Vencidos'],
      ],
      body: resumenSaldos.map((s) => [
        s.jerarquia,
        s.apellidoYNombre,
        s.dni,
        `${s.antiguedadAnios} años`,
        `${s.escalaArt7} días`,
        `Usados: ${s.totalUsados} d. | Disp: ${s.totalDisponibles} d.`,
        s.aniosVencidos || 'Ninguno',
      ]),
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.15 },
      headStyles: { fillColor: POLICE_LIGHT_BLUE, textColor: POLICE_NAVY, fontStyle: 'bold' },
      margin: { left: 10, right: 10 },
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / PERSONAL');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Reporte_Licencias_Policiales_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Reporte General de Licencias Policiales',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 13. REPORTE ESTADÍSTICO DE INTERVENCIONES PERICIALES (GUARDIA / LC / VIAL)
 */
export function generarPdfReporteIntervenciones(
  intervenciones: IntervencionParte[],
  config: ConfiguracionSistema,
  tituloExtra?: string,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      `REPORTE ESTADÍSTICO DE INTERVENCIONES PERICIALES${tituloExtra ? ` - ${tituloExtra.toUpperCase()}` : ''}`,
      10
    );

    const total = intervenciones.length;
    const crim = intervenciones.filter((i) => i.tipoIntervencion === 'Criminalística').length;
    const acc = intervenciones.filter((i) => i.tipoIntervencion === 'Accidentológica').length;
    const aDeterminar = intervenciones.filter(
      (i) =>
        i.tipoLesionesLC === 'A Determinar' ||
        (i.involucrados || []).some((inv) => inv.tipoLesion === 'A Determinar')
    ).length;

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        { label: 'Total Intervenciones', value: total, subtitle: 'Actuaciones relevadas', accentColor: [17, 38, 77] },
        { label: 'Criminalística (LC)', value: crim, subtitle: `${total > 0 ? Math.round((crim / total) * 100) : 0}% del total`, accentColor: [29, 78, 216] },
        { label: 'Accidentológica Vial', value: acc, subtitle: `${total > 0 ? Math.round((acc / total) * 100) : 0}% del total`, accentColor: [15, 118, 110] },
        { label: 'Lesiones A Determinar', value: aDeterminar, subtitle: 'Pendientes de clasificación', accentColor: [217, 119, 6] },
      ],
      10
    );

    const hechoCounts: Record<string, number> = {};
    intervenciones.forEach((i) => {
      const h = (i.hecho || 'Sin especificar').slice(0, 32);
      hechoCounts[h] = (hechoCounts[h] || 0) + 1;
    });

    const chartTipos = renderDonutChartPng(
      [
        { label: 'Criminalística', value: crim, color: '#1d4ed8' },
        { label: 'Accidentológica', value: acc, color: '#0f766e' },
      ],
      { width: 560, height: 245, centerLabel: 'ACTUACIONES' }
    );
    const chartHechos = renderHorizontalBarChartPng(
      Object.entries(hechoCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245 }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Distribución por Área Pericial', subtitle: 'Criminalística vs Accidentología Vial', imageDataUrl: chartTipos },
        { title: 'Principales Hechos Atendidos', subtitle: 'Frecuencia por tipología', imageDataUrl: chartHechos },
      ],
      10
    );

    autoTable(doc, {
      startY: currentY,
      head: [[
        'N°',
        'Código',
        'Tipo',
        'Fecha / Hora',
        'Hecho',
        'Lugar',
        'Dependencia',
        'Involucrados / Lesiones',
      ]],
      body: intervenciones.length > 0
        ? intervenciones.map((i, idx) => {
            const hasPend =
              i.tipoLesionesLC === 'A Determinar' ||
              (i.involucrados || []).some((inv) => inv.tipoLesion === 'A Determinar');
            const efectivosInt = getPersonalPolicialEfectivos(i);
            const polResumen = efectivosInt.length > 0 ? `\n${formatResumenPersonalPolicialReporte(efectivosInt)}` : '';
            return [
              idx + 1,
              i.codigoIntervencion || `N° ${i.nroCorrelativo}`,
              i.tipoIntervencion,
              `${i.inspeccionFecha || '---'}\n${i.inspeccionHora || ''}`,
              i.hecho || '---',
              i.inspeccionLugar || i.direccion || '---',
              i.dependencia || '---',
              `${(i.involucrados || []).length} pers.${hasPend ? ' [A DETERMINAR]' : ''}${polResumen}`,
            ];
          })
        : [['---', 'Sin intervenciones registradas', '', '', '', '', '', '']],
      theme: 'grid',
      styles: { fontSize: 7.3, cellPadding: 1.7, lineColor: POLICE_BORDER, lineWidth: 0.15 },
      headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 10, right: 10 },
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    drawRightSignatureBlock(doc, finalY, 'OFICIAL DE SERVICIO / GUARDIA');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Reporte_Intervenciones_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Reporte Estadístico de Intervenciones',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 14. REPORTE ESTADÍSTICO DE INFORMES TÉCNICOS PERICIALES
 */
export function generarPdfReporteInformesTecnicos(
  informes: InformeTecnico[],
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'REPORTE ESTADÍSTICO DE INFORMES TÉCNICOS PERICIALES',
      10
    );

    const total = informes.length;
    const confeccion = informes.filter((i) => i.estado === 'En Confección').length;
    const elevados = informes.filter((i) => i.estado === 'Elevado').length;
    const recepcionados = informes.filter((i) => i.estado === 'Recepcionado').length;

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        { label: 'Total Informes', value: total, subtitle: 'Expedientes periciales', accentColor: [17, 38, 77] },
        { label: 'En Confección', value: confeccion, subtitle: 'Pendientes de elevación', accentColor: [217, 119, 6] },
        { label: 'Elevados', value: elevados, subtitle: 'Remitidos a destino', accentColor: [29, 78, 216] },
        { label: 'Recepcionados', value: recepcionados, subtitle: 'Con constancia de entrega', accentColor: [15, 118, 110] },
      ],
      10
    );

    const tipoCounts: Record<string, number> = {};
    informes.forEach((inf) => {
      const t = inf.tipoExpediente || 'Otro';
      tipoCounts[t] = (tipoCounts[t] || 0) + 1;
    });

    const chartEstado = renderDonutChartPng(
      [
        { label: 'En Confección', value: confeccion, color: '#d97706' },
        { label: 'Elevado', value: elevados, color: '#1d4ed8' },
        { label: 'Recepcionado', value: recepcionados, color: '#0f766e' },
      ],
      { width: 560, height: 245, centerLabel: 'INFORMES' }
    );
    const chartTipo = renderHorizontalBarChartPng(
      Object.entries(tipoCounts).map(([label, value]) => ({ label, value })),
      { width: 560, height: 245 }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Estado de Tramitación', subtitle: 'Confección, Elevación y Recepción', imageDataUrl: chartEstado },
        { title: 'Por Tipo de Expediente', subtitle: 'IPP, Causa Penal y Sumarios', imageDataUrl: chartTipo },
      ],
      10
    );

    autoTable(doc, {
      startY: currentY,
      head: [[
        'N°',
        'Fecha',
        'Oficio N°',
        'Expediente',
        'Carátula',
        'Juzgado / Fiscalía',
        'Licenciado a Cargo',
        'Estado',
      ]],
      body: informes.length > 0
        ? informes.map((inf, idx) => {
            const efectivosInf = getPersonalPolicialEfectivos(inf);
            const polResumen = efectivosInf.length > 0 ? `\n${formatResumenPersonalPolicialReporte(efectivosInf)}` : '';
            return [
              idx + 1,
              inf.fecha || '---',
              inf.oficioNro || '---',
              `${inf.tipoExpediente || ''} ${inf.nroExpediente || ''}/${inf.anio || ''}`,
              `${inf.caratula || '---'}${polResumen}`,
              inf.juzgado || '---',
              inf.licenciadoACargoNombre || '---',
              inf.estado,
            ];
          })
        : [['---', 'Sin informes técnicos registrados', '', '', '', '', '', '']],
      theme: 'grid',
      styles: { fontSize: 7.3, cellPadding: 1.7, lineColor: POLICE_BORDER, lineWidth: 0.15 },
      headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 10, right: 10 },
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    drawRightSignatureBlock(doc, finalY, 'JEFE DE DIVISIÓN / PERICIAL');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Reporte_Informes_Tecnicos_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Reporte Estadístico de Informes Técnicos',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}

/**
 * 15. REPORTE ESTADÍSTICO CONSOLIDADO DE PARTES DE GUARDIA
 */
export function generarPdfReporteGuardias(
  partes: ParteNovedadesGuardia[],
  config: ConfiguracionSistema,
  pdfOptions?: PdfExportOptions
) {
  const buildDoc = ({ orientation, paperSize }: PdfExportOptions) => {
    const doc = new jsPDF(resolveJsPdfOrientation(orientation), 'mm', resolveJsPdfFormat(paperSize));
    let currentY = drawPoliceHeader(
      doc,
      config,
      'REPORTE ESTADÍSTICO CONSOLIDADO DE PARTES DE NOVEDADES DE GUARDIA',
      10
    );

    const totalPartes = partes.length;
    const totalInterv = partes.reduce((acc, p) => acc + (p.intervenciones?.length || p.totalIntervenciones || 0), 0);
    const totalCiber = partes.reduce((acc, p) => acc + (p.cibercrimenRegistros?.length || 0), 0);
    const cerrados = partes.filter((p) => p.cerrado).length;

    currentY = drawExecutiveKpiStrip(
      doc,
      currentY,
      [
        { label: 'Partes de Guardia', value: totalPartes, subtitle: `Cerrados: ${cerrados} · Abiertos: ${totalPartes - cerrados}`, accentColor: [17, 38, 77] },
        { label: 'Intervenciones Totales', value: totalInterv, subtitle: 'Criminalística y Accidentología', accentColor: [29, 78, 216] },
        { label: 'Cibercrimen en Guardia', value: totalCiber, subtitle: 'Resguardos y descargas', accentColor: [2, 132, 199] },
        { label: 'Prom. Interv./Guardia', value: totalPartes > 0 ? Math.round((totalInterv / totalPartes) * 10) / 10 : 0, subtitle: 'Carga operativa media', accentColor: [15, 118, 110] },
      ],
      10
    );

    const porGrupo: Record<string, { lc: number; vial: number }> = {};
    partes.forEach((p) => {
      const g = p.grupoGuardia || 'Sin grupo';
      if (!porGrupo[g]) porGrupo[g] = { lc: 0, vial: 0 };
      (p.intervenciones || []).forEach((i) => {
        if (i.tipoIntervencion === 'Accidentológica') porGrupo[g].vial += 1;
        else porGrupo[g].lc += 1;
      });
    });

    const totalLc = Object.values(porGrupo).reduce((acc, x) => acc + x.lc, 0);
    const totalVial = Object.values(porGrupo).reduce((acc, x) => acc + x.vial, 0);

    const chartGrupo = renderGroupedBarChartPng(
      Object.entries(porGrupo).slice(0, 8).map(([label, v]) => ({
        label,
        values: [
          { name: 'Criminalística', value: v.lc, color: '#1d4ed8' },
          { name: 'Accidentológica', value: v.vial, color: '#0f766e' },
        ],
      })),
      [
        { name: 'Criminalística', color: '#1d4ed8' },
        { name: 'Accidentológica', color: '#0f766e' },
      ],
      { width: 560, height: 245 }
    );
    const chartAreas = renderDonutChartPng(
      [
        { label: 'Criminalística (LC)', value: totalLc, color: '#1d4ed8' },
        { label: 'Accidentológica Vial', value: totalVial, color: '#0f766e' },
      ],
      { width: 560, height: 245, centerLabel: 'INTERV.' }
    );

    currentY = drawChartSectionGrid(
      doc,
      currentY,
      [
        { title: 'Intervenciones por Grupo de Guardia', subtitle: 'Comparativa LC vs Accidentología', imageDataUrl: chartGrupo },
        { title: 'Proporción Global de Actuaciones', subtitle: 'Distribución por especialidad', imageDataUrl: chartAreas },
      ],
      10
    );

    autoTable(doc, {
      startY: currentY,
      head: [[
        'N°',
        'Grupo de Guardia',
        'Período Inicio',
        'Período Fin',
        'Interv. (LC/Vial)',
        'Cibercrimen',
        'Móviles',
        'Estado',
      ]],
      body: partes.length > 0
        ? partes.map((p, idx) => {
            const lc = (p.intervenciones || []).filter((i) => i.tipoIntervencion !== 'Accidentológica').length;
            const vial = (p.intervenciones || []).filter((i) => i.tipoIntervencion === 'Accidentológica').length;
            return [
              idx + 1,
              p.grupoGuardia,
              `${p.fechaInicio} ${p.horaInicio}`,
              `${p.fechaFin} ${p.horaFin}`,
              `${(p.intervenciones || []).length} (${lc} LC / ${vial} Vial)`,
              `${(p.cibercrimenRegistros || []).length}`,
              `${(p.movilesAfectados || []).length}`,
              p.cerrado ? 'Cerrado' : 'En Turno',
            ];
          })
        : [['---', 'Sin partes de guardia registrados', '', '', '', '', '', '']],
      theme: 'grid',
      styles: { fontSize: 7.5, cellPadding: 1.8, lineColor: POLICE_BORDER, lineWidth: 0.15 },
      headStyles: { fillColor: POLICE_NAVY, textColor: [255, 255, 255], fontStyle: 'bold' },
      margin: { left: 10, right: 10 },
    });

    const finalY = (doc as any).lastAutoTable.finalY + 10;
    drawRightSignatureBlock(doc, finalY, 'OFICIAL DE SERVICIO / GUARDIA');
    drawPoliceFooter(doc, config);
    return doc;
  };

  const fileName = `Reporte_Consolidado_Guardias_${new Date().toISOString().slice(0, 10)}.pdf`;
  if (pdfOptions) {
    buildDoc(pdfOptions).save(fileName);
    return;
  }
  requestPdfExport({
    title: 'Reporte Consolidado de Partes de Guardia',
    fileName,
    defaultOrientation: 'landscape',
    defaultPaperSize: 'a4',
    buildDoc,
  });
}


