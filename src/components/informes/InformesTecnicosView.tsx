import React, { useState, useEffect, useMemo } from 'react';
import {
  InformeTecnico,
  Personal,
  ConfiguracionSistema,
  InspeccionOcular,
  UsuarioSistema,
} from '../../types/police';
import { getCrudPermissions } from '../../utils/permisosUtils';
import { db } from '../../db/database';
import {
  FileText,
  Plus,
  Search,
  Filter,
  Download,
  Calendar,
  GraduationCap,
  Building,
  User,
  CheckCircle,
  Clock,
  Send,
  Paperclip,
  Trash2,
  Edit2,
  Eye,
  FileCheck2,
  Scale,
  Shield,
  ShieldAlert,
  FileUp,
  X,
  Link,
  Users,
  BarChart3,
} from 'lucide-react';
import { ConfirmModal } from '../common/ConfirmModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { ModuleStatsPanel } from '../common/ModuleStatsPanel';
import { ModalOpcionesImpresion, OpcionesImpresion } from '../common/ModalOpcionesImpresion';
import { FilePreviewModal } from '../common/FilePreviewModal';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter, generarPdfReporteInformesTecnicos } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { PersonalPolicialListEditor } from '../common/PersonalPolicialListEditor';
import {
  formatEfectivoCorto,
  formatResumenPersonalPolicialReporte,
  getPersonalPolicialEfectivos,
  syncPersonalPolicialFields,
} from '../../utils/personalPolicialUtils';

interface InformesTecnicosViewProps {
  informesList: InformeTecnico[];
  personalList: Personal[];
  config: ConfiguracionSistema;
  inspeccionesList?: InspeccionOcular[];
  currentUser?: UsuarioSistema;
  onSaveInforme: (inf: InformeTecnico) => void;
  onDeleteInforme: (id: string) => void;
}

export const InformesTecnicosView: React.FC<InformesTecnicosViewProps> = ({
  informesList,
  personalList,
  config,
  inspeccionesList: propInspecciones = [],
  currentUser,
  onSaveInforme,
  onDeleteInforme,
}) => {
  const { canCreate, canEdit, canDelete } = getCrudPermissions(currentUser);
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [filtroTipo, setFiltroTipo] = useState('todos');
  const [filtroDependencia, setFiltroDependencia] = useState('todas');
  const [filtroLicenciado, setFiltroLicenciado] = useState('todos');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [soloPolicial, setSoloPolicial] = useState(false);
  const [mostrarStats, setMostrarStats] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedInforme, setSelectedInforme] = useState<InformeTecnico | null>(null);
  const [informeToDelete, setInformeToDelete] = useState<InformeTecnico | null>(null);
  const [previewFile, setPreviewFile] = useState<{ name: string; url: string } | null>(null);
  const [inspecciones, setInspecciones] = useState<InspeccionOcular[]>(propInspecciones);
  const [printModalState, setPrintModalState] = useState<{
    isOpen: boolean;
    mode: 'list' | 'single';
    singleItem?: InformeTecnico;
  }>({ isOpen: false, mode: 'list' });

  useEffect(() => {
    if (propInspecciones.length > 0) {
      setInspecciones(propInspecciones);
    } else {
      db.inspeccionesOculares.toArray().then((ios: InspeccionOcular[]) => setInspecciones(ios || [])).catch(console.error);
    }
  }, [propInspecciones]);

  // Form State
  const [formData, setFormData] = useState<InformeTecnico>({
    id: 'inf-' + Date.now(),
    fecha: new Date().toISOString().split('T')[0],
    fechaRecepcion: new Date().toISOString().split('T')[0],
    oficioNro: '',
    tipoExpediente: 'Sumario Judicial',
    nroExpediente: '',
    anio: new Date().getFullYear(),
    caratula: '',
    juzgado: '',
    dependenciaInterviniente: '',
    personalInstruccion: '',
    licenciadoACargoId: '',
    licenciadoACargoNombre: '',
    auxiliarACargoId: '',
    auxiliarACargoNombre: '',
    auxiliarCargo: 'Auxiliar Notificador y Diligenciador Pericial',
    vincularInspeccionOcular: false,
    inspeccionOcularVinculadaId: '',
    inspeccionOcularNro: '',
    dictamenTexto: '',
    anexoOficioUrl: '',
    anexoOficioNombre: '',
    anexoInformeUrl: '',
    anexoInformeNombre: '',
    fechaElevacion: '',
    quienRecibio: '',
    cargoReceptor: '',
    estado: 'En Confección',
    delegacionId: config.delegacionId || '',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  });

  const handleOpenModal = (inf?: InformeTecnico) => {
    if (inf) {
      const iniciales = getPersonalPolicialEfectivos(inf);
      setSelectedInforme(inf);
      setFormData({
        ...inf,
        involucraPersonalPolicial:
          Boolean(inf.involucraPersonalPolicial) || iniciales.length > 0,
        personalPolicialList:
          iniciales.length > 0 ? iniciales : inf.personalPolicialList,
        auxiliarCargo: inf.auxiliarCargo || 'Auxiliar Notificador y Diligenciador Pericial',
      });
    } else {
      setSelectedInforme(null);
      // Auto-suggest first licenciado if available
      const primerLic = personalList.find((p) => p.esLicenciado) || personalList[0];
      const primerAux = personalList.find((p) => !p.esLicenciado) || personalList[1] || personalList[0];
      setFormData({
        id: 'inf-' + Date.now(),
        fecha: new Date().toISOString().split('T')[0],
        fechaRecepcion: new Date().toISOString().split('T')[0],
        oficioNro: '',
        tipoExpediente: 'Sumario Judicial',
        nroExpediente: '',
        anio: new Date().getFullYear(),
        caratula: '',
        juzgado: 'Juzgado de Instrucción y Correccional en Turno',
        dependenciaInterviniente: 'Comisaría Seccional Laguna Blanca',
        personalInstruccion: '',
        licenciadoACargoId: primerLic?.id || '',
        licenciadoACargoNombre: primerLic
          ? `${primerLic.jerarquia} ${primerLic.apellidoYNombre}`
          : '',
        auxiliarACargoId: primerAux?.id || '',
        auxiliarACargoNombre: primerAux
          ? `${primerAux.jerarquia} ${primerAux.apellidoYNombre}`
          : '',
        auxiliarCargo: 'Auxiliar Notificador y Diligenciador Pericial',
        vincularInspeccionOcular: false,
        inspeccionOcularVinculadaId: '',
        inspeccionOcularNro: '',
        dictamenTexto: '',
        anexoOficioUrl: '',
        anexoOficioNombre: '',
        anexoInformeUrl: '',
        anexoInformeNombre: '',
        fechaElevacion: '',
        quienRecibio: '',
        cargoReceptor: '',
        estado: 'En Confección',
        delegacionId: config.delegacionId || '',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    setIsModalOpen(true);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    tipo: 'oficio' | 'informe'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = reader.result as string;
      if (tipo === 'oficio') {
        setFormData((prev) => ({
          ...prev,
          anexoOficioUrl: result,
          anexoOficioNombre: file.name,
        }));
      } else {
        setFormData((prev) => ({
          ...prev,
          anexoInformeUrl: result,
          anexoInformeNombre: file.name,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleLicenciadoSelect = (pId: string) => {
    const pers = personalList.find((p) => p.id === pId);
    if (pers) {
      setFormData((prev) => ({
        ...prev,
        licenciadoACargoId: pers.id,
        licenciadoACargoNombre: `${pers.jerarquia} ${pers.apellidoYNombre}`,
      }));
    } else {
      setFormData((prev) => ({
        ...prev,
        licenciadoACargoId: '',
      }));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.caratula.trim() || !formData.oficioNro.trim()) {
      setFormError('Por favor complete el Oficio y la Carátula de la causa.');
      return;
    }
    const efectivosActuales = formData.personalPolicialList?.length
      ? formData.personalPolicialList
      : formData.personalPolicial
      ? [formData.personalPolicial]
      : [];

    if (formData.involucraPersonalPolicial) {
      const hayIncompletos =
        efectivosActuales.length === 0 ||
        efectivosActuales.some(
          (p) =>
            !p.apellidoYNombre?.trim() ||
            !p.plaza?.trim() ||
            !p.jerarquia?.trim()
        );
      if (hayIncompletos) {
        setFormError(
          'Al indicar que la causa involucra Personal Policial, es obligatorio especificar Jerarquía, Plaza, y Apellido y Nombre para cada efectivo.'
        );
        return;
      }
    }
    const polSync = formData.involucraPersonalPolicial
      ? syncPersonalPolicialFields(efectivosActuales)
      : syncPersonalPolicialFields([]);
    setFormError(null);
    onSaveInforme({
      ...formData,
      ...polSync,
      updatedAt: new Date().toISOString(),
    });
    setIsModalOpen(false);
  };

  const dependenciasUnicas = useMemo(() => {
    const set = new Set<string>();
    informesList.forEach((inf) => {
      if (inf.dependenciaInterviniente) set.add(inf.dependenciaInterviniente);
    });
    return Array.from(set).sort();
  }, [informesList]);

  const licenciadosUnicos = useMemo(() => {
    const set = new Set<string>();
    informesList.forEach((inf) => {
      if (inf.licenciadoACargoNombre) set.add(inf.licenciadoACargoNombre);
    });
    return Array.from(set).sort();
  }, [informesList]);

  const activeFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroEstado !== 'todos') count++;
    if (filtroTipo !== 'todos') count++;
    if (filtroDependencia !== 'todas') count++;
    if (filtroLicenciado !== 'todos') count++;
    if (fechaDesde) count++;
    if (fechaHasta) count++;
    if (soloPolicial) count++;
    return count;
  }, [searchTerm, filtroEstado, filtroTipo, filtroDependencia, filtroLicenciado, fechaDesde, fechaHasta, soloPolicial]);

  const handleClearFilters = () => {
    setSearchTerm('');
    setFiltroEstado('todos');
    setFiltroTipo('todos');
    setFiltroDependencia('todas');
    setFiltroLicenciado('todos');
    setFechaDesde('');
    setFechaHasta('');
    setSoloPolicial(false);
  };

  // Filtrado de informes
  const filteredList = informesList.filter((inf) => {
    const term = searchTerm.toLowerCase();
    const efectivosPol = getPersonalPolicialEfectivos(inf);
    const matchSearch =
      !term ||
      (inf.caratula || '').toLowerCase().includes(term) ||
      (inf.oficioNro || '').toLowerCase().includes(term) ||
      (inf.nroExpediente || '').toLowerCase().includes(term) ||
      (inf.juzgado || '').toLowerCase().includes(term) ||
      (inf.dependenciaInterviniente || '').toLowerCase().includes(term) ||
      (inf.licenciadoACargoNombre || '').toLowerCase().includes(term) ||
      efectivosPol.some(
        (p) =>
          (p.apellidoYNombre || '').toLowerCase().includes(term) ||
          (p.plaza || '').toLowerCase().includes(term) ||
          (p.dni || '').toLowerCase().includes(term)
      );

    const matchEstado = filtroEstado === 'todos' || inf.estado === filtroEstado;
    const matchTipo = filtroTipo === 'todos' || inf.tipoExpediente === filtroTipo;
    const matchDep = filtroDependencia === 'todas' || inf.dependenciaInterviniente === filtroDependencia;
    const matchLic = filtroLicenciado === 'todos' || inf.licenciadoACargoNombre === filtroLicenciado;
    const matchDesde = !fechaDesde || (inf.fecha && inf.fecha >= fechaDesde);
    const matchHasta = !fechaHasta || (inf.fecha && inf.fecha <= fechaHasta);
    const matchPolicial = !soloPolicial || efectivosPol.length > 0 || Boolean(inf.involucraPersonalPolicial);

    return matchSearch && matchEstado && matchTipo && matchDep && matchLic && matchDesde && matchHasta && matchPolicial;
  });

  const pagination = usePagination(filteredList, 20);

  const infStats = useMemo(() => {
    const total = informesList.length;
    const confeccion = informesList.filter((i) => i.estado === 'En Confección').length;
    const elevados = informesList.filter((i) => i.estado === 'Elevado').length;
    const recepcionados = informesList.filter((i) => i.estado === 'Recepcionado').length;

    const tipoMap = new Map<string, number>();
    informesList.forEach((inf) => {
      const t = inf.tipoExpediente || 'Otro';
      tipoMap.set(t, (tipoMap.get(t) || 0) + 1);
    });

    return {
      kpis: [
        { label: 'Total Informes', value: total, detail: 'Peritajes registrados', tone: 'navy' as const },
        { label: 'En Confección', value: confeccion, detail: 'Pendientes de elevación', tone: 'amber' as const },
        { label: 'Elevados', value: elevados, detail: 'Remitidos a destino', tone: 'blue' as const },
        { label: 'Recepcionados', value: recepcionados, detail: 'Con constancia de entrega', tone: 'emerald' as const },
      ],
      charts: [
        {
          id: 'inf-estado',
          title: 'Estado de Tramitación',
          subtitle: 'Confección vs Elevado vs Recepcionado',
          type: 'donut' as const,
          data: [
            { name: 'En Confección', value: confeccion },
            { name: 'Elevado', value: elevados },
            { name: 'Recepcionado', value: recepcionados },
          ],
        },
        {
          id: 'inf-tipos',
          title: 'Distribución por Tipo de Sumario / Expediente',
          subtitle: 'IPP, Causas Penales y Sumarios Judiciales',
          type: 'horizontal-bar' as const,
          data: Array.from(tipoMap.entries())
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value),
          valueLabel: 'Informes',
        },
      ],
    };
  }, [informesList]);

  const handleExportListPdf = (opciones?: OpcionesImpresion) => {
    const fileName = `Informes_Tecnicos_${new Date().toISOString().split('T')[0]}.pdf`;
    requestPdfExport({
      title: 'Libro de Informes Técnicos Periciales y Elevaciones',
      fileName,
      defaultOrientation: opciones?.orientacion || 'landscape',
      defaultPaperSize: opciones?.tamano || 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
        const finalY = drawPoliceHeader(
          doc,
          config,
          'LIBRO DE INFORMES TÉCNICOS PERICIALES Y ELEVACIONES'
        );

        const rows = filteredList.map((inf, i) => {
          const efectivos = getPersonalPolicialEfectivos(inf);
          const ppiTexto =
            efectivos.length > 0
              ? `\n[PPI] ${formatResumenPersonalPolicialReporte(efectivos)}`
              : '';
          return [
            String(i + 1),
            inf.fecha,
            inf.oficioNro,
            `${inf.tipoExpediente} N° ${inf.nroExpediente}/${inf.anio}`,
            `${inf.caratula}${ppiTexto}`,
            inf.juzgado,
            inf.dependenciaInterviniente,
            inf.licenciadoACargoNombre,
            inf.estado,
            inf.fechaElevacion ? `${inf.fechaElevacion} (${inf.quienRecibio || 'S/D'})` : 'Pendiente',
          ];
        });

        autoTable(doc, {
          startY: finalY + 4,
          head: [
            [
              'N°',
              'Fecha',
              'Oficio',
              'Expediente',
              'Carátula / PPI',
              'Juzgado/Fiscalía',
              'Dependencia',
              'Licenciado a Cargo',
              'Estado',
              'Elevación / Receptor',
            ],
          ],
          body: rows,
          theme: 'grid',
          headStyles: {
            fillColor: [30, 41, 59],
            textColor: 255,
            fontSize: 7.5,
            fontStyle: 'bold',
            halign: 'center',
          },
          styles: {
            fontSize: 6.8,
            cellPadding: 2,
            valign: 'middle',
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 7 },
            1: { halign: 'center', cellWidth: 16 },
            2: { cellWidth: 22 },
            3: { cellWidth: 30 },
            4: { cellWidth: 46 },
            5: { cellWidth: 32 },
            6: { cellWidth: 32 },
            7: { cellWidth: 32 },
            8: { halign: 'center', cellWidth: 20 },
            9: { cellWidth: 'auto' },
          },
        });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  const handleExportSingleReportPdf = (inf: InformeTecnico, opciones?: OpcionesImpresion) => {
    const fileName = `Informe_Tecnico_${inf.oficioNro.replace(/\//g, '-')}.pdf`;
    requestPdfExport({
      title: `Constancia de Informe Técnico - Oficio ${inf.oficioNro}`,
      fileName,
      defaultOrientation: opciones?.orientacion || 'portrait',
      defaultPaperSize: opciones?.tamano || 'a4',
      buildDoc: (opts) => {
        const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();

        const finalY = drawPoliceHeader(
          doc,
          config,
          'CONSTANCIA OFICIAL DE INFORME TÉCNICO PERICIAL'
        );

        doc.setFontSize(10);
        doc.setFont('helvetica', 'bold');
        doc.text(`OFICIO N°: ${(inf.oficioNro || '').toUpperCase()}`, 15, finalY + 6);
        doc.setFont('helvetica', 'normal');
        doc.text(`Fecha de Registro: ${inf.fecha}`, pageWidth - 70, finalY + 6);

        const efectivosPol = getPersonalPolicialEfectivos(inf);
        const data = [
          ['Tipo de Sumario / Causa:', `${inf.tipoExpediente} N° ${inf.nroExpediente}/${inf.anio}`],
          ['Fecha del Oficio:', inf.fecha],
          ['Fecha de Recepción en Dependencia:', inf.fechaRecepcion || inf.fecha],
          ['Carátula de la Causa:', inf.caratula],
          ['Juzgado / Fiscalía Interviniente:', inf.juzgado],
          ['Dependencia Solicitante / Instructora:', inf.dependenciaInterviniente],
          ['Personal a Cargo de Instrucción:', inf.personalInstruccion || 'No indicado'],
          ...(efectivosPol.length > 0
            ? [[
                efectivosPol.length > 1
                  ? `Personal Policial Involucrado (${efectivosPol.length} efectivos):`
                  : 'Personal Policial Involucrado:',
                formatResumenPersonalPolicialReporte(efectivosPol),
              ]]
            : []),
          ['Licenciado a Cargo del Peritaje:', inf.licenciadoACargoNombre || 'A designar'],
          [
            'Auxiliar Designado (Diligenciamiento):',
            inf.auxiliarACargoNombre
              ? `${inf.auxiliarACargoNombre} (Cargo: ${inf.auxiliarCargo || 'Auxiliar Notificador y Diligenciador Pericial'})`
              : 'Sin auxiliar asignado',
          ],
          [
            'Inspección Ocular Vinculada:',
            inf.inspeccionOcularNro
              ? `I.O. N° ${inf.inspeccionOcularNro}`
              : 'Sin vinculación directa con I.O.',
          ],
          ['Estado del Trámite:', inf.estado],
          [
            'Elevación y Destino:',
            inf.fechaElevacion
              ? `Elevado el ${inf.fechaElevacion} - Recepcionado por: ${inf.quienRecibio || 'S/D'} ${
                  inf.cargoReceptor ? `(${inf.cargoReceptor})` : ''
                }`
              : 'Aún en proceso interno / Sin elevar',
          ],
          ['Oficio Adjunto:', inf.anexoOficioNombre ? `ANEXADO: ${inf.anexoOficioNombre}` : 'Sin anexo digital'],
          ['Informe Pericial Adjunto:', inf.anexoInformeNombre ? `ANEXADO: ${inf.anexoInformeNombre}` : 'Sin anexo digital'],
        ];

        autoTable(doc, {
          startY: finalY + 12,
          body: data,
          theme: 'grid',
          styles: {
            fontSize: 8.5,
            cellPadding: 3,
          },
          columnStyles: {
            0: { fontStyle: 'bold', cellWidth: 65, fillColor: [248, 250, 252] },
            1: { cellWidth: 'auto' },
          },
        });

        let currentY = (doc as any).lastAutoTable.finalY + 7;

        if (inf.dictamenTexto) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.text('EXTRACTO / DICTAMEN PERICIAL TÉCNICO:', 15, currentY);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          const splitText = doc.splitTextToSize(inf.dictamenTexto, pageWidth - 30);
          doc.text(splitText, 15, currentY + 4.5);
          currentY += 6 + splitText.length * 3.8;
        }

        if (inf.auxiliarACargoNombre) {
          currentY += 4;
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(9);
          doc.text('DILIGENCIAMIENTO Y NOTIFICACIÓN JUDICIAL:', 15, currentY);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          const commText = `Se faculta y comisiona expresamente al Auxiliar ${inf.auxiliarACargoNombre}, en su carácter de ${inf.auxiliarCargo || 'Auxiliar Notificador y Diligenciador Pericial'}, para que proceda formalmente a la entrega, diligenciamiento y notificación del presente Informe Técnico Pericial ante el Magistrado / Autoridad requirente con las formalidades de estilo.`;
          const splitComm = doc.splitTextToSize(commText, pageWidth - 30);
          doc.text(splitComm, 15, currentY + 4.5);
          currentY += 6 + splitComm.length * 3.8;
        }

        let sigY = currentY + 10;
        if (sigY > pageHeight - 35) {
          doc.addPage();
          sigY = 40;
        }

        doc.setDrawColor(50, 60, 75);
        doc.setLineWidth(0.4);

        const auxX = 55;
        doc.line(auxX - 35, sigY + 12, auxX + 35, sigY + 12);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text(inf.auxiliarACargoNombre || 'AUXILIAR DESIGNADO', auxX, sigY + 16, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text(inf.auxiliarCargo || 'Auxiliar Notificador / Diligenciador', auxX, sigY + 20, { align: 'center' });

        const licX = pageWidth - 55;
        doc.line(licX - 35, sigY + 12, licX + 35, sigY + 12);
        doc.setFontSize(8);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(30, 41, 59);
        doc.text(inf.licenciadoACargoNombre || 'LICENCIADO A CARGO', licX, sigY + 16, { align: 'center' });
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text('Perito Oficial / Licenciado Interviniente', licX, sigY + 20, { align: 'center' });

        drawPoliceFooter(doc, config);
        return doc;
      },
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-blue-50 text-blue-800 rounded-lg">
              <FileCheck2 className="w-5 h-5 text-blue-700" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                  Informes Técnicos & Periciales
                </h1>
                <span className="bg-blue-100 text-blue-900 text-xs px-2.5 py-0.5 rounded-full font-bold">
                  Judicial & Pericial
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Carga, seguimiento, anexos documentales de oficios e informes, fechas de elevación y constancia de recepción judicial.
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setMostrarStats((v) => !v)}
            className={`inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mostrarStats
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-slate-50 hover:bg-slate-100 text-slate-800 border-slate-300'
            }`}
          >
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Estadísticas</span>
          </button>

          {informesList.length > 0 && (
            <button
              onClick={() => generarPdfReporteInformesTecnicos(filteredList, config)}
              className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Reporte Estadístico PDF</span>
            </button>
          )}

          {informesList.length > 0 && (
            <button
              onClick={() => setPrintModalState({ isOpen: true, mode: 'list' })}
              className="flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4 text-slate-600" />
              <span>Libro en PDF</span>
            </button>
          )}

          {canCreate && (
            <button
              onClick={() => handleOpenModal()}
              className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold px-3.5 py-2 rounded-lg shadow-sm transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>+ Cargar Informe Técnico</span>
            </button>
          )}
        </div>
      </div>

      {mostrarStats && (
        <ModuleStatsPanel
          title="Estadísticas de Informes Técnicos y Periciales"
          subtitle="Seguimiento de confección, elevación y recepción ante magistrados"
          kpis={infStats.kpis}
          charts={infStats.charts}
          onExportPdf={() => generarPdfReporteInformesTecnicos(filteredList, config)}
          exportPdfLabel="Exportar Reporte Estadístico (PDF)"
          onClose={() => setMostrarStats(false)}
        />
      )}

      {/* Filtros Colapsables */}
      <CollapsibleFilterBar
        title="Búsqueda y Filtros de Informes Técnicos"
        activeFiltersCount={activeFiltersCount}
        onClear={handleClearFilters}
        summaryRight={
          <span className="text-[11px] text-slate-500 font-medium">
            Mostrando <strong>{filteredList.length}</strong> de {informesList.length} informes
          </span>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Carátula, oficio, expediente, juzgado, perito..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-600 focus:bg-white"
            />
          </div>

          <SearchableSelect
            value={filtroEstado}
            onChange={(val) => setFiltroEstado(val || 'todos')}
            allowCustom={false}
            size="sm"
            options={[
              { value: 'todos', label: 'Todos los Estados' },
              { value: 'En Confección', label: 'En Confección' },
              { value: 'Elevado', label: 'Elevado' },
              { value: 'Recepcionado', label: 'Recepcionado' },
            ]}
          />

          <SearchableSelect
            value={filtroTipo}
            onChange={(val) => setFiltroTipo(val || 'todos')}
            allowCustom={false}
            size="sm"
            options={[
              { value: 'todos', label: 'Todos los Tipos de Sumario' },
              { value: 'Sumario Judicial', label: 'Sumario Judicial' },
              { value: 'IPP', label: 'IPP' },
              { value: 'Causa Penal', label: 'Causa Penal' },
              { value: 'Expediente Pericial', label: 'Expediente Pericial' },
              { value: 'Actuación Prevencional', label: 'Actuación Prevencional' },
            ]}
          />

          <SearchableSelect
            value={filtroDependencia}
            onChange={(val) => setFiltroDependencia(val || 'todas')}
            allowCustom={false}
            size="sm"
            options={[
              { value: 'todas', label: 'Todas las Dependencias' },
              ...dependenciasUnicas.map((d) => ({ value: d, label: d })),
            ]}
          />

          <SearchableSelect
            value={filtroLicenciado}
            onChange={(val) => setFiltroLicenciado(val || 'todos')}
            allowCustom={false}
            size="sm"
            options={[
              { value: 'todos', label: 'Todos los Licenciados a Cargo' },
              ...licenciadosUnicos.map((l) => ({ value: l, label: l })),
            ]}
          />

          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              title="Fecha Oficio Desde"
              className="w-full text-xs px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
            <span className="text-slate-400 text-[11px]">a</span>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              title="Fecha Oficio Hasta"
              className="w-full text-xs px-2 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-700"
            />
          </div>

          <button
            type="button"
            onClick={() => setSoloPolicial(!soloPolicial)}
            className={`px-3 py-1.5 rounded-lg font-bold text-xs border transition-colors cursor-pointer ${
              soloPolicial
                ? 'bg-amber-600 text-white border-amber-700'
                : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
            }`}
          >
            Con Personal Policial
          </button>
        </div>
      </CollapsibleFilterBar>

      {/* Tabla de Informes Técnicos */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {filteredList.length === 0 ? (
          <div className="p-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-3" />
            <h3 className="font-bold text-slate-800 text-sm">No se encontraron Informes Técnicos</h3>
            <p className="text-xs text-slate-500 mt-1">
              Haga clic en "+ Cargar Informe Técnico" para registrar un nuevo expediente pericial.
            </p>
          </div>
        ) : (
          <div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-semibold border-b border-slate-200 text-[11px] uppercase tracking-wider">
                  <th className="py-2.5 px-3">Fecha / Recep.</th>
                  <th className="py-2.5 px-3">Oficio</th>
                  <th className="py-2.5 px-3">Expediente</th>
                  <th className="py-2.5 px-3 min-w-[200px]">Carátula</th>
                  <th className="py-2.5 px-3">Juzgado / Dependencia</th>
                  <th className="py-2.5 px-3">Licenciado a Cargo</th>
                  <th className="py-2.5 px-3">Anexos</th>
                  <th className="py-2.5 px-3">Estado / Elevación</th>
                  <th className="py-2.5 px-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {pagination.paginatedItems.map((inf) => (
                  <tr key={inf.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-800">{inf.fecha}</div>
                      {inf.fechaRecepcion && (
                        <div className="text-[10px] text-emerald-800 font-semibold bg-emerald-50 px-1 py-0.5 rounded border border-emerald-200 mt-0.5 inline-block">
                          Recep: {inf.fechaRecepcion}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-900 whitespace-nowrap">
                      {inf.oficioNro}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-slate-800">{inf.tipoExpediente}</span>
                      <div className="text-[11px] font-mono text-slate-500">
                        N° {inf.nroExpediente} / {inf.anio}
                      </div>
                      {inf.inspeccionOcularNro && (
                        <div className="mt-1">
                          <span className="inline-block text-[9px] font-bold px-1.5 py-0.5 bg-blue-50 text-blue-800 border border-blue-200 rounded">
                            I.O. N° {inf.inspeccionOcularNro}
                          </span>
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-bold text-slate-900 block line-clamp-2">
                        {inf.caratula}
                      </span>
                      {inf.personalInstruccion && (
                        <span className="text-[10px] text-slate-500">
                          Instr.: {inf.personalInstruccion}
                        </span>
                      )}
                      {(() => {
                        const efectivosPol = getPersonalPolicialEfectivos(inf);
                        if (efectivosPol.length === 0) return null;
                        return (
                          <div className="mt-1 space-y-1">
                            {efectivosPol.length > 1 && (
                              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold bg-amber-600 text-white">
                                <Users className="w-3 h-3" />
                                Múltiples efectivos ({efectivosPol.length})
                              </span>
                            )}
                            {efectivosPol.map((p, idx) => (
                              <div key={idx}>
                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                  <ShieldAlert className="w-3 h-3 text-amber-700 shrink-0" />
                                  <span>
                                    {efectivosPol.length > 1 ? `Efectivo #${idx + 1}: ` : 'Personal Policial: '}
                                    {formatEfectivoCorto(p)}
                                  </span>
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-medium text-slate-800 block">{inf.juzgado}</span>
                      <span className="text-[10px] text-slate-500 block truncate max-w-[150px]">
                        {inf.dependenciaInterviniente}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-1.5">
                          <GraduationCap className="w-3.5 h-3.5 text-indigo-700 shrink-0" />
                          <span className="font-semibold text-indigo-950">
                            {inf.licenciadoACargoNombre}
                          </span>
                        </div>
                        {inf.auxiliarACargoNombre && (
                          <div className="text-[10px] text-slate-500 pl-5">
                            <span className="font-medium text-slate-700">Aux:</span> {inf.auxiliarACargoNombre}
                            {inf.auxiliarCargo && (
                              <span className="text-[9px] block text-slate-400 truncate max-w-[150px]">
                                {inf.auxiliarCargo}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <div className="flex flex-col gap-1">
                        {inf.anexoOficioUrl ? (
                          <button
                            onClick={() =>
                              setPreviewFile({
                                name: inf.anexoOficioNombre || 'Oficio.pdf',
                                url: inf.anexoOficioUrl!,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-blue-700 hover:underline font-semibold"
                          >
                            <Paperclip className="w-3 h-3" />
                            <span>Oficio</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Sin Oficio</span>
                        )}

                        {inf.anexoInformeUrl ? (
                          <button
                            onClick={() =>
                              setPreviewFile({
                                name: inf.anexoInformeNombre || 'Informe_Tecnico.pdf',
                                url: inf.anexoInformeUrl!,
                              })
                            }
                            className="inline-flex items-center gap-1 text-[10px] text-emerald-700 hover:underline font-semibold"
                          >
                            <FileCheck2 className="w-3 h-3" />
                            <span>Informe</span>
                          </button>
                        ) : (
                          <span className="text-[10px] text-slate-400">Sin Informe</span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          inf.estado === 'Recepcionado'
                            ? 'bg-emerald-100 text-emerald-800'
                            : inf.estado === 'Elevado'
                            ? 'bg-blue-100 text-blue-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {inf.estado}
                      </span>
                      {inf.fechaElevacion && (
                        <div className="text-[10px] text-slate-500 mt-0.5">
                          Elev.: {inf.fechaElevacion}
                        </div>
                      )}
                      {inf.quienRecibio && (
                        <div className="text-[10px] text-slate-600 font-medium truncate max-w-[120px]">
                          Rec.: {inf.quienRecibio}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() =>
                            setPrintModalState({
                              isOpen: true,
                              mode: 'single',
                              singleItem: inf,
                            })
                          }
                          className="p-1 text-blue-700 hover:bg-blue-50 rounded"
                          title="Descargar Constancia en PDF"
                        >
                          <Download className="w-3.5 h-3.5" />
                        </button>
                        {canEdit && (
                          <button
                            onClick={() => handleOpenModal(inf)}
                            className="p-1 text-slate-600 hover:bg-slate-100 rounded"
                            title="Editar Informe Técnico"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            onClick={() => setInformeToDelete(inf)}
                            className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded cursor-pointer"
                            title="Eliminar"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <PaginationBar
            currentPage={pagination.currentPage}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            pageSize={pagination.pageSize}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setCurrentPage}
            onPageSizeChange={pagination.setPageSize}
            itemLabel="informes técnicos"
            className="border-0 border-t border-slate-200 rounded-t-none"
          />
          </div>
        )}
      </div>

      {/* Modal Carga / Edición de Informe Técnico */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
            <div className="px-5 py-4 border-b border-slate-200 bg-blue-950 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-blue-400" />
                <h3 className="font-bold text-sm tracking-wide">
                  {selectedInforme ? 'Modificar Informe Técnico' : 'Cargar Nuevo Informe Técnico Pericial'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4 text-xs">
              {formError && (
                <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                  {formError}
                </div>
              )}
              {/* Sección 1: Datos de Cabecera y Causa */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Fecha del Oficio *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.fecha}
                    onChange={(e) => setFormData({ ...formData, fecha: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-blue-950 mb-1">
                    Fecha de Recepción *
                  </label>
                  <input
                    type="date"
                    required
                    value={formData.fechaRecepcion || formData.fecha}
                    onChange={(e) => setFormData({ ...formData, fechaRecepcion: e.target.value })}
                    className="w-full border border-blue-400 bg-blue-50/40 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 font-medium"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tipo de Sumario / Exp. *
                  </label>
                  <SearchableSelect
                    value={formData.tipoExpediente}
                    onChange={(val) => setFormData({ ...formData, tipoExpediente: val })}
                    allowCustom
                    size="sm"
                    options={[
                      { value: 'Sumario Judicial', label: 'Sumario Judicial' },
                      { value: 'IPP', label: 'IPP (Investigación Penal Prep.)' },
                      { value: 'Causa Penal', label: 'Causa Penal' },
                      { value: 'Expediente Pericial', label: 'Expediente Pericial' },
                      { value: 'Actuación Prevencional', label: 'Actuación Prevencional' },
                      { value: 'Investigación Actuada', label: 'Investigación Actuada' },
                    ]}
                  />
                </div>
              </div>

              {/* N° Oficio y N° Sumario con / Año * */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Oficio N° *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. Oficio N° 102"
                      value={formData.oficioNro}
                      onChange={(e) => setFormData({ ...formData, oficioNro: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono font-semibold"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      / Año *
                    </label>
                    <input
                      type="number"
                      required
                      min={2000}
                      max={2099}
                      value={formData.anio}
                      onChange={(e) =>
                        setFormData({ ...formData, anio: parseInt(e.target.value, 10) || 2026 })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="block font-semibold text-slate-700 mb-1">
                      N° de Sumario / Exp. *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej. 423"
                      value={formData.nroExpediente}
                      onChange={(e) =>
                        setFormData({ ...formData, nroExpediente: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      / Año *
                    </label>
                    <input
                      type="number"
                      required
                      min={2000}
                      max={2099}
                      value={formData.anio}
                      onChange={(e) =>
                        setFormData({ ...formData, anio: parseInt(e.target.value, 10) || 2026 })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Carátula */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Carátula *
                </label>
                <textarea
                  rows={2}
                  required
                  placeholder="Ej. ACTUACIONES S/ INVESTIGACIÓN DEL HECHO C/ AUTORES DESCONOCIDOS..."
                  value={formData.caratula}
                  onChange={(e) => setFormData({ ...formData, caratula: e.target.value })}
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 resize-none uppercase"
                />
              </div>

              {/* Juzgado y Dependencia Interviniente */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Juzgado / Fiscalía *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Juzgado de Instrucción y Correccional N° 2"
                    value={formData.juzgado}
                    onChange={(e) => setFormData({ ...formData, juzgado: e.target.value })}
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Dependencia Interviniente *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Comisaría Laguna Blanca / Destacamento..."
                    value={formData.dependenciaInterviniente}
                    onChange={(e) =>
                      setFormData({ ...formData, dependenciaInterviniente: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>
              </div>

              {/* Personal a Cargo de Instrucción y Licenciado a Cargo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Personal a Cargo de la Instrucción
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Subcomisario García / Of. Insp. López"
                    value={formData.personalInstruccion}
                    onChange={(e) =>
                      setFormData({ ...formData, personalInstruccion: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Licenciado a Cargo *
                  </label>
                  <SearchableSelect
                    value={formData.licenciadoACargoId || ''}
                    onChange={(val) => handleLicenciadoSelect(val)}
                    allowCustom={false}
                    size="sm"
                    placeholder="-- Seleccionar Licenciado de Nómina --"
                    options={[
                      { value: '', label: '-- Seleccionar Licenciado de Nómina --' },
                      ...personalList.map((p) => ({
                        value: p.id,
                        label: `${p.jerarquia} ${p.apellidoYNombre}${p.esLicenciado ? ' (Licenciado)' : ''}`,
                        subtitle: p.dni ? `DNI ${p.dni}` : undefined,
                      })),
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="O escriba el nombre del Licenciado"
                    value={formData.licenciadoACargoNombre}
                    onChange={(e) =>
                      setFormData({ ...formData, licenciadoACargoNombre: e.target.value })
                    }
                    className="w-full mt-1 border border-slate-200 rounded px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                {/* Auxiliar Designado (Diligenciamiento) */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1 flex items-center gap-1">
                    <User className="w-3.5 h-3.5 text-blue-800" />
                    <span>Auxiliar Designado (Diligenciamiento) *</span>
                  </label>
                  <SearchableSelect
                    value={formData.auxiliarACargoId || ''}
                    onChange={(val) => {
                      const p = personalList.find((item) => item.id === val);
                      if (p) {
                        setFormData((prev) => ({
                          ...prev,
                          auxiliarACargoId: p.id,
                          auxiliarACargoNombre: `${p.jerarquia} ${p.apellidoYNombre}`,
                        }));
                      } else {
                        setFormData((prev) => ({ ...prev, auxiliarACargoId: '' }));
                      }
                    }}
                    allowCustom={false}
                    size="sm"
                    placeholder="-- Seleccionar Auxiliar de Nómina --"
                    options={[
                      { value: '', label: '-- Seleccionar Auxiliar de Nómina --' },
                      ...personalList.map((p) => ({
                        value: p.id,
                        label: `${p.jerarquia} ${p.apellidoYNombre}`,
                        subtitle: p.dni ? `DNI ${p.dni}` : undefined,
                      })),
                    ]}
                  />
                  <input
                    type="text"
                    placeholder="O escriba el nombre del Auxiliar"
                    value={formData.auxiliarACargoNombre || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, auxiliarACargoNombre: e.target.value })
                    }
                    className="w-full mt-1 border border-slate-200 rounded px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-blue-600"
                  />
                </div>

                {/* Cargo Asignado al Auxiliar */}
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Cargo Asignado al Auxiliar (para Diligenciamiento en PDF) *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Auxiliar Notificador y Diligenciador Pericial"
                    value={formData.auxiliarCargo || ''}
                    onChange={(e) =>
                      setFormData({ ...formData, auxiliarCargo: e.target.value })
                    }
                    className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 font-medium"
                  />
                </div>
              </div>

              {/* Vinculación a Inspección Ocular */}
              <div className="p-3 bg-blue-50/70 rounded-xl border border-blue-200 space-y-2">
                <label className="flex items-center gap-2 cursor-pointer font-bold text-blue-950">
                  <input
                    type="checkbox"
                    checked={formData.vincularInspeccionOcular || false}
                    onChange={(e) =>
                      setFormData({ ...formData, vincularInspeccionOcular: e.target.checked })
                    }
                    className="w-4 h-4 text-blue-900 rounded"
                  />
                  <span className="flex items-center gap-1.5">
                    <Link className="w-4 h-4 text-blue-700" />
                    <span>¿Vincular a una Inspección Ocular (I.O.)?</span>
                  </span>
                </label>

                {formData.vincularInspeccionOcular && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                        Seleccionar de I.O. Registradas
                      </label>
                      <SearchableSelect
                        value={formData.inspeccionOcularVinculadaId || ''}
                        onChange={(val) => {
                          const found = inspecciones.find((i) => i.id === val);
                          if (found) {
                            setFormData({
                              ...formData,
                              inspeccionOcularVinculadaId: found.id,
                              inspeccionOcularNro: found.nroIO,
                              caratula: formData.caratula || found.hecho || '',
                            });
                          } else {
                            setFormData({
                              ...formData,
                              inspeccionOcularVinculadaId: '',
                            });
                          }
                        }}
                        allowCustom={false}
                        size="sm"
                        placeholder="-- Seleccionar I.O. --"
                        options={[
                          { value: '', label: '-- Seleccionar I.O. --' },
                          ...inspecciones.map((io) => ({
                            value: io.id,
                            label: `${io.nroIO} - ${io.hecho}`,
                            subtitle: io.fecha,
                          })),
                        ]}
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-0.5">
                        Número de Inspección Ocular
                      </label>
                      <input
                        type="text"
                        placeholder="Ej. I.O. Nº 004/2026"
                        value={formData.inspeccionOcularNro || ''}
                        onChange={(e) =>
                          setFormData({ ...formData, inspeccionOcularNro: e.target.value })
                        }
                        className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white font-mono font-bold"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Dictamen o Resumen Pericial */}
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Dictamen / Conclusiones del Informe Pericial
                </label>
                <textarea
                  rows={2}
                  placeholder="Detallar conclusiones técnicas, velocidad inferida, trayectoria balística, etc..."
                  value={formData.dictamenTexto || ''}
                  onChange={(e) =>
                    setFormData({ ...formData, dictamenTexto: e.target.value })
                  }
                  className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600 resize-none"
                />
              </div>

              {/* CAUSA CON PERSONAL POLICIAL INVOLUCRADO */}
              <PersonalPolicialListEditor
                checked={Boolean(formData.involucraPersonalPolicial)}
                onToggleChecked={(checked) =>
                  setFormData((prev) => ({
                    ...prev,
                    involucraPersonalPolicial: checked,
                  }))
                }
                toggleLabel="¿Es una Causa / Informe con Personal Policial involucrado?"
                efectivos={
                  formData.personalPolicialList ||
                  (formData.personalPolicial ? [formData.personalPolicial] : [])
                }
                onChange={(list) =>
                  setFormData((prev) => ({
                    ...prev,
                    personalPolicialList: list.length > 0 ? list : undefined,
                    personalPolicial: list[0],
                  }))
                }
                config={config}
                personalList={personalList}
                variant="amber"
                showDni={true}
                datalistId="lista-condiciones-policiales-inf"
              />

              {/* Sección de Anexos: Oficio e Informe */}
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 space-y-3">
                <span className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4 text-blue-700" />
                  <span>Anexos Digitales (Oficio e Informe)</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Anexo de Oficio */}
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Anexar Oficio (PDF / Imagen)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => handleFileUpload(e, 'oficio')}
                      className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-[11px] file:bg-blue-50 file:text-blue-700 file:font-semibold hover:file:bg-blue-100"
                    />
                    {formData.anexoOficioNombre && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-blue-700 font-medium">
                        <span className="truncate">📎 {formData.anexoOficioNombre}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {formData.anexoOficioUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewFile({
                                  name: formData.anexoOficioNombre || 'Oficio.pdf',
                                  url: formData.anexoOficioUrl!,
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-blue-50 hover:bg-blue-100 text-blue-800 inline-flex items-center gap-1 cursor-pointer"
                              title="Vista preliminar con zoom"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Ver</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                anexoOficioUrl: '',
                                anexoOficioNombre: '',
                              }))
                            }
                            className="text-red-500 hover:text-red-700 ml-1 text-xs cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Anexo de Informe */}
                  <div className="p-2.5 bg-white rounded-lg border border-slate-200">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Anexar Informe Pericial (PDF / Imagen)
                    </label>
                    <input
                      type="file"
                      accept=".pdf,image/*"
                      onChange={(e) => handleFileUpload(e, 'informe')}
                      className="text-[11px] text-slate-600 file:mr-2 file:py-1 file:px-2.5 file:rounded file:border-0 file:text-[11px] file:bg-emerald-50 file:text-emerald-700 file:font-semibold hover:file:bg-emerald-100"
                    />
                    {formData.anexoInformeNombre && (
                      <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-emerald-700 font-medium">
                        <span className="truncate">📎 {formData.anexoInformeNombre}</span>
                        <div className="flex items-center gap-1 shrink-0">
                          {formData.anexoInformeUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewFile({
                                  name: formData.anexoInformeNombre || 'Informe_Tecnico.pdf',
                                  url: formData.anexoInformeUrl!,
                                })
                              }
                              className="px-1.5 py-0.5 rounded bg-emerald-50 hover:bg-emerald-100 text-emerald-800 inline-flex items-center gap-1 cursor-pointer"
                              title="Vista preliminar con zoom"
                            >
                              <Eye className="w-3 h-3" />
                              <span>Ver</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                anexoInformeUrl: '',
                                anexoInformeNombre: '',
                              }))
                            }
                            className="text-red-500 hover:text-red-700 ml-1 text-xs cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Sección de Elevación y Recepción */}
              <div className="bg-blue-50/50 p-3 rounded-lg border border-blue-200 space-y-3">
                <span className="font-bold text-blue-950 flex items-center gap-1.5">
                  <Send className="w-4 h-4 text-blue-700" />
                  <span>Elevación & Recepción Judicial</span>
                </span>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Estado del Informe
                    </label>
                    <SearchableSelect
                      value={formData.estado}
                      onChange={(val) =>
                        setFormData({
                          ...formData,
                          estado: val as 'En Confección' | 'Elevado' | 'Recepcionado',
                        })
                      }
                      allowCustom={false}
                      size="sm"
                      options={['En Confección', 'Elevado', 'Recepcionado']}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Fecha de Elevación
                    </label>
                    <input
                      type="date"
                      value={formData.fechaElevacion || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, fechaElevacion: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Quién Recibió
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Dr. Martínez (Secretario)"
                      value={formData.quienRecibio || ''}
                      onChange={(e) =>
                        setFormData({ ...formData, quienRecibio: e.target.value })
                      }
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-600"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white font-semibold rounded-lg shadow-sm transition-colors cursor-pointer"
                >
                  Guardar Informe Técnico
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Previsualización Universal con Zoom */}
      <FilePreviewModal
        isOpen={Boolean(previewFile)}
        file={
          previewFile
            ? {
                nombre: previewFile.name,
                dataUrl: previewFile.url,
              }
            : null
        }
        onClose={() => setPreviewFile(null)}
      />

      {/* Confirmación de Eliminación */}
      <ConfirmModal
        isOpen={!!informeToDelete}
        title="Eliminar Informe Técnico"
        message={`¿Confirma eliminar el informe técnico correspondiente al oficio ${informeToDelete?.oficioNro || ''} - Carátula: "${informeToDelete?.caratula || ''}"?`}
        confirmLabel="Eliminar Informe"
        isDestructive={true}
        onConfirm={() => {
          if (informeToDelete) {
            onDeleteInforme(informeToDelete.id);
            setInformeToDelete(null);
          }
        }}
        onClose={() => setInformeToDelete(null)}
      />

      {/* Modal de Configuración de Impresión */}
      <ModalOpcionesImpresion
        isOpen={printModalState.isOpen}
        titulo={
          printModalState.mode === 'single'
            ? `Imprimir Informe Técnico: Oficio ${printModalState.singleItem?.oficioNro || ''}`
            : 'Imprimir Libro de Informes Técnicos'
        }
        orientacionDefault={printModalState.mode === 'list' ? 'landscape' : 'portrait'}
        tamanoDefault="a4"
        onGenerar={(opciones) => {
          if (printModalState.mode === 'single' && printModalState.singleItem) {
            handleExportSingleReportPdf(printModalState.singleItem, opciones);
          } else {
            handleExportListPdf(opciones);
          }
        }}
        onClose={() => setPrintModalState({ isOpen: false, mode: 'list' })}
      />
    </div>
  );
};
