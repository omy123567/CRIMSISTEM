import React, { useEffect, useState } from 'react';
import { Building2, Check, MapPin, Phone, Mail, Shield, X, AlertCircle, Star } from 'lucide-react';
import { DelegacionPolicial, LineaMembrete } from '../../types/police';

interface DelegacionModalProps {
  isOpen: boolean;
  onClose: () => void;
  delegacionToEdit?: DelegacionPolicial | null;
  existingDelegaciones: DelegacionPolicial[];
  onSaveDelegacion: (delegacion: DelegacionPolicial) => Promise<void> | void;
}

function slugifyDelegacionId(ciudadOrNombre: string): string {
  const slug = ciudadOrNombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 36);
  return slug ? `del-${slug}` : `del-${Date.now()}`;
}

function buildDefaultMembreteLines(params: {
  idPrefix: string;
  unidadRegional: string;
  nombre: string;
  direccion: string;
  telefono: string;
  email: string;
}): LineaMembrete[] {
  const lines: LineaMembrete[] = [
    {
      id: `${params.idPrefix}-1`,
      texto: 'POLICÍA DE LA PROVINCIA DE FORMOSA',
      negrita: true,
      subrayado: false,
      tamano: 'xl',
      color: 'azul',
    },
    {
      id: `${params.idPrefix}-2`,
      texto: params.unidadRegional || 'DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA',
      negrita: true,
      subrayado: false,
      tamano: 'lg',
      color: 'azul',
    },
    {
      id: `${params.idPrefix}-3`,
      texto: params.nombre,
      negrita: true,
      subrayado: true,
      tamano: 'lg',
      color: 'azul',
    },
  ];

  if (params.direccion) {
    lines.push({
      id: `${params.idPrefix}-4`,
      texto: params.direccion,
      negrita: false,
      subrayado: false,
      tamano: 'sm',
      color: 'gris',
    });
  }

  const contactParts = [
    params.telefono ? `Tel.: ${params.telefono}` : '',
    params.email ? `E-mail: ${params.email}` : '',
  ].filter(Boolean);
  if (contactParts.length > 0) {
    lines.push({
      id: `${params.idPrefix}-5`,
      texto: contactParts.join(' / '),
      negrita: false,
      subrayado: false,
      tamano: 'sm',
      color: 'gris',
    });
  }

  return lines;
}

export const DelegacionModal: React.FC<DelegacionModalProps> = ({
  isOpen,
  onClose,
  delegacionToEdit,
  existingDelegaciones,
  onSaveDelegacion,
}) => {
  const [nombre, setNombre] = useState('');
  const [siglas, setSiglas] = useState('');
  const [ciudad, setCiudad] = useState('');
  const [unidadRegional, setUnidadRegional] = useState('DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA');
  const [direccion, setDireccion] = useState('');
  const [telefono, setTelefono] = useState('');
  const [email, setEmail] = useState('');
  const [pieDePagina, setPieDePagina] = useState('');
  const [activo, setActivo] = useState(true);
  const [esPrincipal, setEsPrincipal] = useState(false);
  const [regenerarMembrete, setRegenerarMembrete] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const isEditingCurrentPrincipal = Boolean(delegacionToEdit?.esPrincipal);

  useEffect(() => {
    if (!isOpen) return;
    setFormError(null);
    if (delegacionToEdit) {
      setNombre(delegacionToEdit.nombre || '');
      setSiglas(delegacionToEdit.siglas || '');
      setCiudad(delegacionToEdit.ciudad || '');
      setUnidadRegional(delegacionToEdit.unidadRegional || 'DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA');
      setDireccion(delegacionToEdit.direccion || '');
      setTelefono(delegacionToEdit.telefono || '');
      setEmail(delegacionToEdit.email || '');
      setPieDePagina(delegacionToEdit.pieDePagina || '');
      setActivo(delegacionToEdit.activo !== false);
      setEsPrincipal(Boolean(delegacionToEdit.esPrincipal));
      setRegenerarMembrete(false);
    } else {
      setNombre('');
      setSiglas('');
      setCiudad('');
      setUnidadRegional('DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA');
      setDireccion('');
      setTelefono('');
      setEmail('');
      setPieDePagina('');
      setActivo(true);
      setEsPrincipal(existingDelegaciones.length === 0);
      setRegenerarMembrete(true);
    }
  }, [isOpen, delegacionToEdit, existingDelegaciones.length]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanNombre = nombre.trim().toUpperCase();
    const cleanSiglas = siglas.trim().toUpperCase();
    const cleanCiudad = ciudad.trim();
    const cleanUnidad = unidadRegional.trim().toUpperCase() || 'DIRECCIÓN GENERAL DE POLICÍA CIENTÍFICA';
    const cleanDireccion = direccion.trim();
    const cleanTelefono = telefono.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanNombre) {
      setFormError('Debe ingresar el nombre oficial de la delegación.');
      return;
    }
    if (!cleanSiglas) {
      setFormError('Debe ingresar las siglas identificatorias (ej. DPC-IJ).');
      return;
    }
    if (!cleanCiudad) {
      setFormError('Debe ingresar la localidad o ciudad de asiento.');
      return;
    }

    const dupNombre = existingDelegaciones.some(
      (d) =>
        d.id !== delegacionToEdit?.id &&
        d.nombre.trim().toUpperCase() === cleanNombre
    );
    if (dupNombre) {
      setFormError('Ya existe otra delegación registrada con ese mismo nombre.');
      return;
    }

    const dupSiglas = existingDelegaciones.some(
      (d) =>
        d.id !== delegacionToEdit?.id &&
        d.siglas.trim().toUpperCase() === cleanSiglas
    );
    if (dupSiglas) {
      setFormError('Ya existe otra delegación registrada con esas mismas siglas.');
      return;
    }

    let finalId = delegacionToEdit?.id || slugifyDelegacionId(cleanCiudad || cleanNombre);
    if (!delegacionToEdit) {
      let suffix = 2;
      const existingIds = new Set(existingDelegaciones.map((d) => d.id));
      const baseId = finalId;
      while (existingIds.has(finalId)) {
        finalId = `${baseId}-${suffix}`;
        suffix += 1;
      }
    }

    const defaultPie =
      pieDePagina.trim() ||
      `Documento Reservado de Uso Oficial Interno - ${cleanNombre}.`;

    const generatedLines = buildDefaultMembreteLines({
      idPrefix: finalId,
      unidadRegional: cleanUnidad,
      nombre: cleanNombre,
      direccion: cleanDireccion,
      telefono: cleanTelefono,
      email: cleanEmail,
    });

    const payload: DelegacionPolicial = {
      id: finalId,
      nombre: cleanNombre,
      siglas: cleanSiglas,
      unidadRegional: cleanUnidad,
      ciudad: cleanCiudad,
      direccion: cleanDireccion,
      telefono: cleanTelefono,
      email: cleanEmail,
      logoIzquierdoUrl:
        delegacionToEdit?.logoIzquierdoUrl || '/assets/aistudio/image_0de80603.png',
      textoDebajoLogoIzquierdo:
        delegacionToEdit?.textoDebajoLogoIzquierdo ||
        '"La seguridad pública es una construcción colectiva"',
      logoDerechoUrl:
        delegacionToEdit?.logoDerechoUrl ||
        '/assets/aistudio/ChatGPT_Image_25_mar_2026__11_53_05_a.m.-removebg-preview_0693dcbf.png',
      textoDebajoLogoDerecho: delegacionToEdit?.textoDebajoLogoDerecho || 'D.G.P.C.',
      lineasMembrete:
        !delegacionToEdit || regenerarMembrete || !delegacionToEdit.lineasMembrete?.length
          ? generatedLines
          : delegacionToEdit.lineasMembrete,
      pieDePagina: defaultPie,
      activo: esPrincipal ? true : activo,
      esPrincipal,
      createdAt: delegacionToEdit?.createdAt || new Date().toISOString(),
    };

    try {
      setIsSaving(true);
      await onSaveDelegacion(payload);
      onClose();
    } catch (err: any) {
      setFormError(err?.message || 'No se pudo guardar la delegación.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs overflow-y-auto">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
        <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-blue-800 rounded-xl text-blue-200">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold">
                {delegacionToEdit
                  ? `Editar Delegación: ${delegacionToEdit.siglas}`
                  : 'Registrar Nueva Delegación Policial'}
              </h2>
              <p className="text-[11px] text-slate-400">
                Cada delegación posee sus propios numeradores, personal, actuaciones y membrete oficial.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 sm:p-5 space-y-4 overflow-y-auto text-xs">
          {formError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-bold text-slate-700 mb-1">
                Nombre Oficial de la Delegación *
              </label>
              <input
                type="text"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej: DELEGACIÓN POLICÍA CIENTÍFICA INGENIERO JUÁREZ"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 font-semibold uppercase"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Siglas *
              </label>
              <input
                type="text"
                value={siglas}
                onChange={(e) => setSiglas(e.target.value)}
                placeholder="Ej: DPC-IJ"
                maxLength={20}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 font-mono font-bold uppercase"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-blue-700" />
                <span>Localidad / Ciudad *</span>
              </label>
              <input
                type="text"
                value={ciudad}
                onChange={(e) => setCiudad(e.target.value)}
                placeholder="Ej: Ingeniero Juárez"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
                required
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Shield className="w-3.5 h-3.5 text-blue-700" />
                <span>Unidad Regional / Superioridad</span>
              </label>
              <input
                type="text"
                value={unidadRegional}
                onChange={(e) => setUnidadRegional(e.target.value)}
                placeholder="Ej: UNIDAD REGIONAL SEIS - INGENIERO JUÁREZ"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600 uppercase"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Dirección Postal Completa
            </label>
            <input
              type="text"
              value={direccion}
              onChange={(e) => setDireccion(e.target.value)}
              placeholder="Ej: Av. San Martín S/N - Ingeniero Juárez - C.P. 3636"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-slate-500" />
                <span>Teléfono Institucional</span>
              </label>
              <input
                type="text"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="Ej: 3711-420000"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1 flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-500" />
                <span>Correo Electrónico Oficial</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Ej: pol.delgcrimjuarez@formosa.gov.ar"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Pie de Página para Reportes PDF
            </label>
            <input
              type="text"
              value={pieDePagina}
              onChange={(e) => setPieDePagina(e.target.value)}
              placeholder="Se genera automáticamente si se deja en blanco"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-600"
            />
          </div>

          <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 space-y-1.5">
            <label className="flex items-center gap-2 cursor-pointer font-bold text-amber-950">
              <input
                type="checkbox"
                checked={esPrincipal}
                disabled={isEditingCurrentPrincipal}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setEsPrincipal(checked);
                  if (checked) setActivo(true);
                }}
                className="w-4 h-4 text-amber-600 rounded disabled:opacity-60"
              />
              <Star className="w-4 h-4 text-amber-600 fill-amber-400 shrink-0" />
              <span>Designar como Delegación Principal del Sistema</span>
            </label>
            <p className="text-[11px] text-amber-900/80 pl-6">
              {isEditingCurrentPrincipal
                ? 'Esta delegación es actualmente la Principal. Para cambiarla, edite o marque otra delegación como Principal.'
                : 'Al marcar esta opción, esta sede será la Delegación Principal por defecto al iniciar sesión, encabezará los selectores y recibirá los registros importados sin sede asignada.'}
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={esPrincipal ? true : activo}
                disabled={esPrincipal}
                onChange={(e) => setActivo(e.target.checked)}
                className="w-4 h-4 text-blue-900 rounded disabled:opacity-60"
              />
              <span>
                Delegación Activa y Habilitada para Operar
                {esPrincipal ? ' (obligatorio para sede Principal)' : ''}
              </span>
            </label>

            {delegacionToEdit && (
              <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                <input
                  type="checkbox"
                  checked={regenerarMembrete}
                  onChange={(e) => setRegenerarMembrete(e.target.checked)}
                  className="w-4 h-4 text-blue-900 rounded"
                />
                <span>Actualizar líneas del membrete con estos datos</span>
              </label>
            )}
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-100 font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-900 hover:bg-blue-950 disabled:opacity-50 text-white font-bold shadow-xs cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>
                {isSaving
                  ? 'Guardando...'
                  : delegacionToEdit
                  ? 'Guardar Cambios'
                  : 'Registrar Delegación'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
