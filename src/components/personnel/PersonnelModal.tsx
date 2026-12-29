import React, { useState } from 'react';
import { Personal, ConfiguracionSistema } from '../../types/police';
import { X, Shield, AlertTriangle, Upload, Eye, Trash2, CheckCircle2, Printer, ArrowRightLeft, Building2, FileText, Calendar, Bike, Car, Truck, Layers, PenTool } from 'lucide-react';
import { generarPdfLegajoPersonal } from '../../services/pdfService';
import { FilePreviewModal, PreviewAttachmentItem } from '../common/FilePreviewModal';
import { calcularAniosAntiguedad, getDiasEscalaArt7, formatFechaDisplay } from '../../services/licenciaService';
import { SearchableSelect } from '../common/SearchableSelect';
import {
  LICENCIA_CATEGORIAS_OPTIONS,
  ARMAMENTO_MARCAS_DEFAULT,
  ARMAMENTO_MODELOS_POR_MARCA,
  ARMAMENTO_CALIBRES_DEFAULT,
  CARGOS_FIRMANTE_DEFAULT,
  parseLicenciaCategorias,
  getLicenciaEstado,
} from '../../utils/personalCatalogUtils';

interface PersonnelModalProps {
  personal?: Personal | null;
  config: ConfiguracionSistema;
  onSave: (data: Personal) => void;
  onClose: () => void;
  onRequestTransfer?: (p: Personal) => void;
}

export const PersonnelModal: React.FC<PersonnelModalProps> = ({
  personal,
  config,
  onSave,
  onClose,
  onRequestTransfer,
}) => {
  const isEditing = Boolean(personal);

  const [formData, setFormData] = useState<Personal>(() => {
    if (personal) {
      const parsedCats = parseLicenciaCategorias(personal);
      return {
        ...personal,
        licenciaCategorias: parsedCats,
        licenciaCategoria: parsedCats.length > 0 ? parsedCats.join(', ') : personal.licenciaCategoria || '',
        esFirmante: Boolean(personal.esFirmante),
        cargoFirmante: personal.cargoFirmante || '',
      };
    }
    return {
      id: 'pers-' + Date.now(),
      apellidoYNombre: '',
      dni: '',
      cedulaProvincial: '',
      sexo: 'M',
      jerarquia: config.jerarquias[7] || 'Oficial Subinspector',
      plaza: '',
      fechaNacimiento: '',
      fechaIngreso: '',
      estadoCivil: 'Soltero/a',
      domicilio: '',
      email: '',
      telefono: '',
      seccionGrupo: config.gruposGuardia[0] || 'Guardia A',
      estado: 'Activo',
      licenciaNro: '',
      licenciaCategoria: 'Automóvil / Pick-up (Clase B)',
      licenciaCategorias: ['Automóvil / Pick-up (Clase B)'],
      licenciaVencimiento: '',
      esFirmante: false,
      cargoFirmante: '',
      obraSocialNro: '',
      credencialNro: '',
      armamento: {
        marca: 'Bersa',
        modelo: 'Thunder 9 Pro',
        serieNro: '',
        calibre: '9x19 mm',
        secuestradoORetenido: false,
        causaSecuestro: '',
      },
      chaleco: {
        serieNro: '',
        talla: 'M',
        lote: '',
        secuestradoORetenido: false,
        causaSecuestro: '',
      },
      documentosAdjuntos: [],
      observaciones: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  });

  const [activeTab, setActiveTab] = useState<'general' | 'licencia' | 'equipamiento' | 'adjuntos'>('general');
  const [formError, setFormError] = useState<string | null>(null);
  const [previewDocState, setPreviewDocState] = useState<{
    isOpen: boolean;
    index: number;
  }>({ isOpen: false, index: 0 });

  const aniosAntiguedad = calcularAniosAntiguedad(formData.fechaIngreso);
  const diasEscalaArt7 = getDiasEscalaArt7(aniosAntiguedad);

  // Manejo de carga de archivos de imagen para legajo
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        setFormData((prev) => ({
          ...prev,
          documentosAdjuntos: [
            ...(prev.documentosAdjuntos || []),
            {
              id: 'doc-' + Date.now() + Math.random().toString(36).substr(2, 4),
              nombre: file.name,
              tipo: file.type,
              dataUrl,
              fecha: new Date().toISOString().slice(0, 10),
            },
          ],
        }));
      };
      reader.readAsDataURL(file);
    });
  };

  const removeDoc = (id: string) => {
    setFormData((prev) => ({
      ...prev,
      documentosAdjuntos: prev.documentosAdjuntos?.filter((d) => d.id !== id),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.apellidoYNombre.trim() || !formData.dni.trim()) {
      setFormError('Por favor complete Apellido y Nombre y DNI.');
      return;
    }
    setFormError(null);
    onSave({
      ...formData,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/70 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full border border-slate-300 max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
        {/* Header Modal */}
        <div className="bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-800/80 rounded-lg text-blue-200">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold">
                {isEditing ? `Editar Legajo: ${formData.apellidoYNombre}` : 'Nuevo Efectivo Policial'}
              </h2>
              <p className="text-xs text-slate-300">
                Ficha oficial de personal, armas, chalecos y situación de revista
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Selector */}
        <div className="flex border-b border-slate-200 bg-slate-50 px-6 gap-2 text-xs font-semibold">
          {[
            { id: 'general', label: '1. Datos Personales & Revista' },
            { id: 'licencia', label: '2. Licencia de Conducir & Obra Social' },
            { id: 'equipamiento', label: '3. Armamento & Chaleco Balístico' },
            { id: 'adjuntos', label: `4. Documentaciones Adjuntas (${formData.documentosAdjuntos?.length || 0})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-3 px-3 border-b-2 font-medium transition-all ${
                activeTab === tab.id
                  ? 'border-blue-900 text-blue-900 font-bold bg-white'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1 text-xs">
          {activeTab === 'general' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Apellido y Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.apellidoYNombre}
                    onChange={(e) => setFormData({ ...formData, apellidoYNombre: e.target.value })}
                    placeholder="Ej. PEREZ, Juan Carlos"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">DNI *</label>
                  <input
                    type="text"
                    required
                    value={formData.dni}
                    onChange={(e) => setFormData({ ...formData, dni: e.target.value })}
                    placeholder="Ej. 34567890"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">N° Cédula Provincial</label>
                  <input
                    type="text"
                    value={formData.cedulaProvincial || ''}
                    onChange={(e) => setFormData({ ...formData, cedulaProvincial: e.target.value })}
                    placeholder="Ej. CP-12345"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                <SearchableSelect
                  label="Jerarquía Policial"
                  allowCustom={false}
                  value={formData.jerarquia}
                  onChange={(val) => setFormData({ ...formData, jerarquia: val })}
                  options={config.jerarquias}
                />

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Plaza / Legajo N°</label>
                  <input
                    type="text"
                    value={formData.plaza}
                    onChange={(e) => setFormData({ ...formData, plaza: e.target.value })}
                    placeholder="Ej. P-1420"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <SearchableSelect
                  label="Sexo"
                  allowCustom={false}
                  value={formData.sexo}
                  onChange={(val) => setFormData({ ...formData, sexo: val as any })}
                  options={[
                    { value: 'M', label: 'Masculino (M)' },
                    { value: 'F', label: 'Femenino (F)' },
                    { value: 'Otro', label: 'Otro' },
                  ]}
                />

                <SearchableSelect
                  label="Estado de Revista"
                  allowCustom={false}
                  value={formData.estado}
                  onChange={(val) => setFormData({ ...formData, estado: val as any })}
                  options={[
                    'Activo',
                    'Licencia Médica',
                    'Licencia Anual',
                    'Comisión',
                    'Pasiva',
                    'Retirado',
                  ]}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <SearchableSelect
                  label="Sección / Grupo de Guardia"
                  allowCustom={false}
                  value={formData.seccionGrupo}
                  onChange={(val) => setFormData({ ...formData, seccionGrupo: val })}
                  options={config.gruposGuardia}
                />

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Fecha de Nacimiento</label>
                  <input
                    type="date"
                    value={formData.fechaNacimiento}
                    onChange={(e) => setFormData({ ...formData, fechaNacimiento: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Estado Civil</label>
                  <input
                    type="text"
                    value={formData.estadoCivil}
                    onChange={(e) => setFormData({ ...formData, estadoCivil: e.target.value })}
                    placeholder="Soltero/a, Casado/a, etc."
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-semibold text-slate-700 mb-1">Domicilio Real</label>
                  <input
                    type="text"
                    value={formData.domicilio}
                    onChange={(e) => setFormData({ ...formData, domicilio: e.target.value })}
                    placeholder="Calle, Número, Barrio, Localidad"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Teléfono Móvil</label>
                  <input
                    type="text"
                    value={formData.telefono}
                    onChange={(e) => setFormData({ ...formData, telefono: e.target.value })}
                    placeholder="Ej. 3704-123456"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 items-end">
                <div>
                  <label className="block font-semibold text-blue-950 mb-1 flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-blue-700" />
                    <span>Fecha de Ingreso a la Institución</span>
                  </label>
                  <input
                    type="date"
                    value={formData.fechaIngreso || ''}
                    onChange={(e) => setFormData({ ...formData, fechaIngreso: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg border border-blue-300 bg-white focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 mb-1">
                    Antigüedad Computada (solo años)
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-white border border-blue-200 font-bold text-blue-950 flex items-center justify-between">
                    <span>
                      {formData.fechaIngreso
                        ? `${aniosAntiguedad} ${aniosAntiguedad === 1 ? 'año' : 'años'}`
                        : 'Sin fecha cargada'}
                    </span>
                    {formData.fechaIngreso && (
                      <span className="text-[10px] font-medium text-slate-500">
                        Ing.: {formatFechaDisplay(formData.fechaIngreso)}
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <div className="text-[11px] font-semibold text-slate-600 mb-1">
                    Licencia Anual (Escala Art. 7)
                  </div>
                  <div className="px-3 py-2 rounded-lg bg-emerald-50 border border-emerald-200 font-bold text-emerald-900">
                    {formData.fechaIngreso
                      ? `${diasEscalaArt7} días hábiles / año`
                      : 'Pendiente de cálculo'}
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">E-Mail Oficial / Personal</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  placeholder="ejemplo@policia.gob.ar"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                />
              </div>

              {/* Autoridad / Firmante Oficial */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-900 select-none">
                    <input
                      type="checkbox"
                      checked={Boolean(formData.esFirmante)}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          esFirmante: e.target.checked,
                          cargoFirmante: e.target.checked
                            ? formData.cargoFirmante || 'Jefe'
                            : '',
                        })
                      }
                      className="w-4 h-4 text-blue-900 rounded"
                    />
                    <PenTool className="w-3.5 h-3.5 text-blue-800" />
                    <span>Designar como Firmante Oficial (Jefe / Segundo Jefe / Director / Subdirector)</span>
                  </label>
                </div>
                {formData.esFirmante && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <SearchableSelect
                      label="Cargo de Firmante *"
                      allowCustom={true}
                      value={formData.cargoFirmante || ''}
                      onChange={(val) => setFormData({ ...formData, cargoFirmante: val })}
                      options={CARGOS_FIRMANTE_DEFAULT}
                      placeholder="Elegir o escribir cargo..."
                    />
                    <div className="flex items-end">
                      <p className="text-[11px] text-slate-600 bg-white border border-slate-200 rounded-lg p-2.5 w-full">
                        Si hay más de un firmante designado, el sistema preguntará quién firma antes de emitir cada documento PDF.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {isEditing && formData.historialTraslados && formData.historialTraslados.length > 0 && (
                <div className="bg-indigo-50/70 border border-indigo-200 rounded-xl p-3.5 space-y-2">
                  <div className="flex items-center gap-1.5 font-bold text-indigo-950 text-xs">
                    <Building2 className="w-3.5 h-3.5 text-indigo-700" />
                    <span>Historial de Traslados entre Delegaciones ({formData.historialTraslados.length})</span>
                  </div>
                  <div className="space-y-1.5 max-h-32 overflow-y-auto">
                    {formData.historialTraslados.map((tr) => (
                      <div key={tr.id} className="bg-white border border-indigo-100 rounded-lg p-2 text-[11px] flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                        <div>
                          <span className="font-bold text-slate-800">{tr.delegacionOrigenNombre}</span>
                          <span className="mx-1.5 text-indigo-600 font-bold">→</span>
                          <span className="font-bold text-indigo-900">{tr.delegacionDestinoNombre}</span>
                          {tr.disposicion && <span className="ml-2 text-slate-500">({tr.disposicion})</span>}
                        </div>
                        <span className="font-mono text-[10px] text-slate-500 shrink-0">{tr.fecha}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'licencia' && (() => {
            const selectedCats = Array.isArray(formData.licenciaCategorias)
              ? formData.licenciaCategorias
              : parseLicenciaCategorias(formData);
            const estadoLic = getLicenciaEstado(formData.licenciaVencimiento);
            const toggleCat = (val: string) => {
              const exists = selectedCats.includes(val);
              const next = exists
                ? selectedCats.filter((c) => c !== val)
                : [...selectedCats, val];
              setFormData({
                ...formData,
                licenciaCategorias: next,
                licenciaCategoria: next.join(', '),
              });
            };
            const renderCatIcon = (icon: string, active: boolean) => {
              const cls = 'w-5 h-5';
              const wrapCls = `w-10 h-10 rounded-lg flex items-center justify-center shrink-0 transition-colors ${
                active ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-500'
              }`;
              return (
                <div className={wrapCls}>
                  {icon === 'bike' ? (
                    <Bike className={cls} />
                  ) : icon === 'car' ? (
                    <Car className={cls} />
                  ) : icon === 'shield' ? (
                    <Shield className={cls} />
                  ) : icon === 'truck' ? (
                    <Truck className={cls} />
                  ) : (
                    <Layers className={cls} />
                  )}
                </div>
              );
            };
            return (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-sm mb-3">
                    Licencia de Conducir y Documentación
                  </h3>
                  <label className="block font-semibold text-slate-700 mb-1">
                    N° de Licencia / Registro de Conducir
                  </label>
                  <input
                    type="text"
                    value={formData.licenciaNro}
                    onChange={(e) => setFormData({ ...formData, licenciaNro: e.target.value })}
                    placeholder="Ej. B-34567890 o Habilitado"
                    className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900 focus:outline-none text-sm"
                  />
                </div>

                <div className="space-y-2">
                  <div className="font-bold text-slate-900 text-xs">
                    Categorías de Licencia Habilitadas (*)
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Seleccione con las casillas todas las categorías para las que está habilitado:
                  </p>
                  <div className="space-y-2">
                    {LICENCIA_CATEGORIAS_OPTIONS.map((opt) => {
                      const active = selectedCats.includes(opt.value);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => toggleCat(opt.value)}
                          className={`w-full text-left flex items-center gap-3 p-3 rounded-xl border-2 transition-all cursor-pointer ${
                            active
                              ? 'border-slate-800 bg-slate-50/70'
                              : 'border-slate-200 bg-white hover:border-slate-300'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded flex items-center justify-center border-2 shrink-0 transition-colors ${
                              active
                                ? 'bg-slate-900 border-slate-900 text-white'
                                : 'bg-white border-slate-400'
                            }`}
                          >
                            {active && (
                              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                          </div>
                          {renderCatIcon(opt.icon, active)}
                          <div className="min-w-0">
                            <div className={`text-xs font-bold ${active ? 'text-slate-900' : 'text-slate-800'}`}>
                              {opt.title}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {opt.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Resumen de Categorías */}
                <div className="border border-slate-300 rounded-xl p-3 bg-slate-50/60">
                  <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">
                    Resumen de Categorías
                  </div>
                  <div className="text-xs font-semibold text-slate-900 min-h-[18px]">
                    {selectedCats.length > 0 ? selectedCats.join(', ') : 'Ninguna categoría seleccionada'}
                  </div>
                </div>

                {/* Fecha de Vencimiento y Estado Licencia */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-stretch">
                  <div className="sm:col-span-7">
                    <label className="block font-semibold text-slate-700 mb-1">
                      Fecha de Vencimiento
                    </label>
                    <input
                      type="date"
                      value={formData.licenciaVencimiento}
                      onChange={(e) => setFormData({ ...formData, licenciaVencimiento: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-lg border border-slate-300 focus:ring-2 focus:ring-slate-900 focus:outline-none font-mono"
                    />
                  </div>
                  <div className="sm:col-span-5 flex flex-col justify-end">
                    <div
                      className={`rounded-xl border px-3 py-2 text-center h-[42px] flex flex-col items-center justify-center ${
                        estadoLic.status === 'vigente'
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : estadoLic.status === 'por-vencer'
                          ? 'bg-amber-50 border-amber-300 text-amber-800'
                          : estadoLic.status === 'vencida'
                          ? 'bg-rose-50 border-rose-300 text-rose-800'
                          : 'bg-slate-50 border-slate-200 text-slate-600'
                      }`}
                    >
                      <span className="text-xs font-bold leading-tight">{estadoLic.label}</span>
                      <span className="text-[10px] leading-tight opacity-80">{estadoLic.sublabel}</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                <h3 className="font-bold text-slate-800 text-sm mb-3">Obra Social y Credencial Policial</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Obra Social N° / Afiliado</label>
                    <input
                      type="text"
                      value={formData.obraSocialNro}
                      onChange={(e) => setFormData({ ...formData, obraSocialNro: e.target.value })}
                      placeholder="Ej. IOSP-192834"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Credencial Policial N°</label>
                    <input
                      type="text"
                      value={formData.credencialNro}
                      onChange={(e) => setFormData({ ...formData, credencialNro: e.target.value })}
                      placeholder="Ej. POL-0892"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                  </div>
                </div>
              </div>
            </div>
            );
          })()}

          {activeTab === 'equipamiento' && (
            <div className="space-y-4">
              {/* Armamento provisto */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <span>Armamento Provisto a Cargo</span>
                    {formData.armamento.secuestradoORetenido ? (
                      <span className="text-[10px] bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded border border-red-300">
                        RETENIDO / SECUESTRADO
                      </span>
                    ) : (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-300">
                        ASIGNADO EN PODER
                      </span>
                    )}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <SearchableSelect
                      label="Marca"
                      allowCustom={true}
                      value={formData.armamento.marca}
                      onChange={(val) => {
                        const modelos = ARMAMENTO_MODELOS_POR_MARCA[val] || [];
                        setFormData({
                          ...formData,
                          armamento: {
                            ...formData.armamento,
                            marca: val,
                            modelo:
                              formData.armamento.modelo && modelos.length > 0 && !modelos.includes(formData.armamento.modelo)
                                ? ''
                                : formData.armamento.modelo,
                          },
                        });
                      }}
                      options={ARMAMENTO_MARCAS_DEFAULT}
                      placeholder="Bersa, Taurus, Glock..."
                    />
                  </div>
                  <div>
                    <SearchableSelect
                      label="Modelo"
                      allowCustom={true}
                      value={formData.armamento.modelo}
                      onChange={(val) =>
                        setFormData({
                          ...formData,
                          armamento: { ...formData.armamento, modelo: val },
                        })
                      }
                      options={
                        ARMAMENTO_MODELOS_POR_MARCA[formData.armamento.marca] ||
                        Array.from(new Set(Object.values(ARMAMENTO_MODELOS_POR_MARCA).flat()))
                      }
                      placeholder="Thunder 9 Pro, TPR 9..."
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Serie N°</label>
                    <input
                      type="text"
                      value={formData.armamento.serieNro}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          armamento: { ...formData.armamento, serieNro: e.target.value },
                        })
                      }
                      placeholder="Ej. F92810"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                  <div>
                    <SearchableSelect
                      label="Calibre"
                      allowCustom={true}
                      value={formData.armamento.calibre}
                      onChange={(val) =>
                        setFormData({
                          ...formData,
                          armamento: { ...formData.armamento, calibre: val },
                        })
                      }
                      options={ARMAMENTO_CALIBRES_DEFAULT}
                      placeholder="9x19 mm, .40..."
                    />
                  </div>
                </div>

                {/* Switch de secuestro / retención */}
                <div className="pt-2 border-t border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={formData.armamento.secuestradoORetenido}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          armamento: {
                            ...formData.armamento,
                            secuestradoORetenido: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 text-red-600 rounded"
                    />
                    <span className="text-red-700">
                      Corroborar si fue secuestrado o retenido
                    </span>
                  </label>

                  {formData.armamento.secuestradoORetenido && (
                    <div className="mt-2">
                      <label className="block font-semibold text-red-800 mb-1">
                        Especificar causa de secuestro / retención y número de expediente
                      </label>
                      <textarea
                        rows={2}
                        value={formData.armamento.causaSecuestro || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            armamento: {
                              ...formData.armamento,
                              causaSecuestro: e.target.value,
                            },
                          })
                        }
                        placeholder="Motivo de la retención preventiva, resolución ministerial, causa judicial o depósito de sala de armas..."
                        className="w-full px-3 py-2 rounded-lg border border-red-300 bg-red-50/50 text-slate-800"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Chaleco balístico */}
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                    <span>Chaleco Balístico Provisto</span>
                    {formData.chaleco.secuestradoORetenido ? (
                      <span className="text-[10px] bg-red-100 text-red-700 font-bold px-2 py-0.5 rounded border border-red-300">
                        RETENIDO
                      </span>
                    ) : (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded border border-emerald-300">
                        ASIGNADO EN PODER
                      </span>
                    )}
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Chaleco Serie N°</label>
                    <input
                      type="text"
                      value={formData.chaleco.serieNro}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          chaleco: { ...formData.chaleco, serieNro: e.target.value },
                        })
                      }
                      placeholder="Ej. RB2-9901"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>

                  <SearchableSelect
                    label="Talla"
                    allowCustom={false}
                    value={formData.chaleco.talla}
                    onChange={(val) =>
                      setFormData({
                        ...formData,
                        chaleco: { ...formData.chaleco, talla: val },
                      })
                    }
                    options={[
                      { value: 'S', label: 'S (Small)' },
                      { value: 'M', label: 'M (Medium)' },
                      { value: 'L', label: 'L (Large)' },
                      { value: 'XL', label: 'XL (Extra Large)' },
                      { value: 'XXL', label: 'XXL' },
                    ]}
                  />

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">Lote</label>
                    <input
                      type="text"
                      value={formData.chaleco.lote || ''}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          chaleco: { ...formData.chaleco, lote: e.target.value },
                        })
                      }
                      placeholder="Ej. L-2026-04"
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 bg-white"
                    />
                  </div>
                </div>

                {/* Retención chaleco */}
                <div className="pt-2 border-t border-slate-200">
                  <label className="flex items-center gap-2 cursor-pointer font-bold text-slate-800">
                    <input
                      type="checkbox"
                      checked={formData.chaleco.secuestradoORetenido}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          chaleco: {
                            ...formData.chaleco,
                            secuestradoORetenido: e.target.checked,
                          },
                        })
                      }
                      className="w-4 h-4 text-red-600 rounded"
                    />
                    <span className="text-red-700">
                      Corroborar si fue secuestrado o retenido
                    </span>
                  </label>

                  {formData.chaleco.secuestradoORetenido && (
                    <div className="mt-2">
                      <label className="block font-semibold text-red-800 mb-1">
                        Causa de retención de chaleco
                      </label>
                      <input
                        type="text"
                        value={formData.chaleco.causaSecuestro || ''}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            chaleco: {
                              ...formData.chaleco,
                              causaSecuestro: e.target.value,
                            },
                          })
                        }
                        placeholder="Ej. Vencimiento balístico o depósito transitorio"
                        className="w-full px-3 py-2 rounded-lg border border-red-300 bg-red-50/50 text-slate-800"
                      />
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'adjuntos' && (
            <div className="space-y-4">
              <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:bg-slate-50 transition-colors">
                <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                <div className="font-semibold text-slate-700">
                  Adjuntar Documentación Oficial (Imágenes, PDF, Documentos)
                </div>
                <p className="text-xs text-slate-500 mb-3">
                  DNI, Título secundario/universitario, Cursos policiales, Partida de matrimonio, Licencia
                </p>
                <label className="bg-blue-900 hover:bg-blue-950 text-white font-semibold px-4 py-2 rounded-lg cursor-pointer inline-flex items-center gap-2 text-xs">
                  <span>Seleccionar Archivos</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf,.doc,.docx"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Lista de adjuntos */}
              {formData.documentosAdjuntos && formData.documentosAdjuntos.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {formData.documentosAdjuntos.map((doc, idx) => {
                    const isImg =
                      doc.tipo?.startsWith('image/') || doc.dataUrl.startsWith('data:image/');
                    return (
                      <div
                        key={doc.id}
                        className="p-2 border border-slate-200 rounded-lg bg-slate-50 flex flex-col justify-between"
                      >
                        <div
                          onClick={() => setPreviewDocState({ isOpen: true, index: idx })}
                          className="h-28 overflow-hidden rounded bg-slate-200 flex items-center justify-center cursor-pointer"
                          title="Abrir vista preliminar con zoom"
                        >
                          {isImg ? (
                            <img
                              src={doc.dataUrl}
                              alt={doc.nombre}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex flex-col items-center justify-center text-slate-600 p-2 text-center">
                              <FileText className="w-8 h-8 text-rose-600 mb-1" />
                              <span className="text-[10px] font-semibold line-clamp-2">
                                {doc.nombre}
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="truncate font-medium text-slate-700 max-w-[120px]" title={doc.nombre}>
                            {doc.nombre}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setPreviewDocState({ isOpen: true, index: idx })}
                              className="p-1 text-blue-600 hover:bg-blue-100 rounded cursor-pointer"
                              title="Ver vista preliminar con zoom"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeDoc(doc.id)}
                              className="p-1 text-red-600 hover:bg-red-100 rounded cursor-pointer"
                              title="Eliminar documento"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {formError && (
            <div className="bg-red-50 border border-red-200 text-red-800 px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          {/* Footer Modal */}
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              {formData.apellidoYNombre && (
                <button
                  type="button"
                  onClick={() => generarPdfLegajoPersonal(formData, config)}
                  className="px-3.5 py-2 rounded-lg border border-blue-300 bg-blue-50 text-blue-900 hover:bg-blue-100 font-semibold transition-colors flex items-center gap-1.5 text-xs cursor-pointer shadow-2xs"
                  title="Generar Ficha Personal oficial con firma del efectivo registrado"
                >
                  <Printer className="w-4 h-4 text-blue-700" />
                  <span>Imprimir Ficha Personal (PDF)</span>
                </button>
              )}
              {isEditing && onRequestTransfer && (
                <button
                  type="button"
                  onClick={() => onRequestTransfer(formData)}
                  className="px-3.5 py-2 rounded-lg border border-indigo-300 bg-indigo-50 text-indigo-900 hover:bg-indigo-100 font-semibold transition-colors flex items-center gap-1.5 text-xs cursor-pointer shadow-2xs"
                  title="Trasladar este efectivo a otra Delegación y enviar notificación"
                >
                  <ArrowRightLeft className="w-4 h-4 text-indigo-700" />
                  <span>Trasladar a otra Delegación</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-medium transition-colors"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 text-white font-semibold transition-colors flex items-center gap-1.5 shadow-sm"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEditing ? 'Guardar Cambios' : 'Registrar Efectivo'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Visor Preliminar con Zoom */}
      <FilePreviewModal
        isOpen={previewDocState.isOpen}
        file={
          (formData.documentosAdjuntos || [])[previewDocState.index]
            ? {
                id: formData.documentosAdjuntos![previewDocState.index].id,
                nombre: formData.documentosAdjuntos![previewDocState.index].nombre,
                tipo: formData.documentosAdjuntos![previewDocState.index].tipo,
                dataUrl: formData.documentosAdjuntos![previewDocState.index].dataUrl,
              }
            : null
        }
        files={(formData.documentosAdjuntos || []).map(
          (d): PreviewAttachmentItem => ({
            id: d.id,
            nombre: d.nombre,
            tipo: d.tipo,
            dataUrl: d.dataUrl,
          })
        )}
        initialIndex={previewDocState.index}
        onClose={() => setPreviewDocState({ isOpen: false, index: 0 })}
      />
    </div>
  );
};
