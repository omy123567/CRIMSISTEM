import React, { useState, useMemo } from 'react';
import {
  UsuarioSistema,
  DelegacionPolicial,
  RolUsuario,
  RolSistema,
  AccionesRol,
  SerieNumerario,
  ConfiguracionSistema,
  PerfilAccesoFolio,
} from '../../types/police';
import {
  PERFILES_ACCESO_FOLIO_INFO,
  buildUnifiedTiposMemosOptions,
  getPerfilFolioLabel,
  isTipoMemoHiddenForUser,
  normalizeTipoKey,
  resolveUserFolioPerfil,
} from '../../utils/memosCatalogUtils';
import { DEFAULT_CONFIG } from '../../db/database';
import {
  Users,
  UserPlus,
  Shield,
  ShieldCheck,
  Building2,
  Lock,
  Mail,
  User,
  CheckCircle2,
  XCircle,
  Edit2,
  Trash2,
  Search,
  Filter,
  KeyRound,
  Check,
  X,
  Layers,
  RotateCcw,
  AlertTriangle,
  Copy,
  Plus,
  FileCheck2,
  FileSpreadsheet,
  Eye,
  EyeOff,
  AlertCircle,
  PlusCircle,
  Edit3,
  Smartphone,
  Folder,
  Download,
  Sparkles,
  RefreshCw,
  PackagePlus,
  Bell,
  UserCheck,
} from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { drawPoliceHeader, drawPoliceFooter } from '../../services/pdfService';
import { requestPdfExport, resolveJsPdfFormat, resolveJsPdfOrientation } from '../../services/pdfExportBus';
import { ConfirmModal } from '../common/ConfirmModal';
import { CollapsibleFilterBar } from '../common/CollapsibleFilterBar';
import { PaginationBar, usePagination } from '../common/PaginationBar';
import { SearchableSelect } from '../common/SearchableSelect';
import { RolModal } from './RolModal';
import { AdminChangePasswordModal, AdminUser2faModal } from './AdminUserSecurityModals';
import { evaluarFortalezaPassword } from '../../services/securityClient';
import { buildModulosAgrupadosParaSelector } from '../../utils/modulosCatalogo';
import { getTonalidadStyle } from '../../utils/moduleColors';
import {
  canUseContadores,
  getCrudPermissions,
  getGruposPermissions,
  getPersonalPermissions,
} from '../../utils/permisosUtils';
import { DelegacionesManager } from '../config/DelegacionesManager';
import {
  CONFIG_SECCIONES_CATALOGO,
  ConfigSectionId,
  getDefaultConfigSectionsForUser,
} from '../../utils/configSecciones';
import {
  esDelegacionDireccionGeneral,
  generarPasswordSegura,
  generarUsernameDesdeNombre,
} from '../../utils/entregasUtils';

interface UsuariosViewProps {
  usuariosList: UsuarioSistema[];
  delegacionesList: DelegacionPolicial[];
  rolesList?: RolSistema[];
  seriesNumerarioList?: SerieNumerario[];
  config?: ConfiguracionSistema;
  currentUser: UsuarioSistema;
  activeDelegacionId?: string;
  onSaveUsuario: (user: UsuarioSistema) => Promise<void> | void;
  onDeleteUsuario: (id: string) => Promise<void> | void;
  onSaveRol?: (rol: RolSistema, syncAssignedUsers?: boolean) => Promise<void> | void;
  onDeleteRol?: (id: string) => Promise<void> | void;
  onSaveDelegacion?: (d: DelegacionPolicial) => Promise<void> | void;
  onDeleteDelegacion?: (id: string) => Promise<void> | void;
  onAdminReset2fa?: (userId: string) => Promise<void> | void;
  onUserUpdated?: (user: UsuarioSistema) => void;
}

export const MODULOS_DISPONIBLES = [
  { id: 'dashboard', label: 'Dashboard Ejecutivo', desc: 'KPIs y Estadísticas' },
  { id: 'personal', label: 'Personal Policial', desc: 'Legajos, Armas y Chalecos' },
  { id: 'licencias', label: 'Licencia Policial', desc: 'Régimen Art. 7, 11, 15 & Feriados' },
  { id: 'grupos', label: 'Grupos de Guardia', desc: 'Secciones y Nóminas' },
  { id: 'expedientes', label: 'Expedientes Judiciales', desc: 'Oficios y Tareas' },
  { id: 'falta-oficio', label: 'Casos Falta de Oficio', desc: 'Urgencias preliminares' },
  { id: 'moviles', label: 'Parque Automotor', desc: 'Móviles y Reparaciones' },
  { id: 'recargos', label: 'Recargos Operativos', desc: 'Servicios extraordinarios' },
  { id: 'guardias', label: 'Parte de Novedades', desc: 'Novedades de Guardia' },
  { id: 'novedades-delegaciones', label: 'Novedades y Avisos', desc: 'Avisos Inter-Delegaciones' },
  { id: 'charlas-prevencion', label: 'Charlas y Prevención Comunitaria', desc: 'Agenda, Disertantes & Eventos' },
  { id: 'charlas-academia', label: 'Charlas de Academia', desc: 'Academias Internas, Disertantes e Informe' },
  { id: 'inspecciones', label: 'Inspecciones Oculares', desc: 'Actas I.O.' },
  { id: 'intervenciones', label: 'Intervenciones', desc: 'LC y Siniestros Viales' },
  { id: 'causas-policiales', label: 'Causas c/ Personal Policial', desc: 'Hechos con Efectivos Policiales' },
  { id: 'accidentologia', label: 'Accidentología Vial', desc: 'Siniestros con Personal Policial' },
  { id: 'personas', label: 'Personas Vinculadas', desc: 'Involucrados y Testigos' },
  { id: 'vehiculos', label: 'Vehículos Siniestros', desc: 'Rodados intervinientes' },
  { id: 'forense', label: 'Forense Policial', desc: 'Médico y Examinados' },
  { id: 'licenciados', label: 'Licenciado', desc: 'Personal Licenciado y Peritos' },
  { id: 'informes-tecnicos', label: 'Informes Técnicos', desc: 'Oficios y Pericias Técnicas' },
  { id: 'numerario', label: 'Control de Folios', desc: 'Numerario y Asignación de Folios' },
  { id: 'memos-notas', label: 'Memos y Notas', desc: 'Memorándums, Nota V, Notas & Anexos' },
  { id: 'inventario', label: 'Inventario y Cambio de Jefe', desc: 'Patrimonio, Bienes y Actas de Relevo' },
  { id: 'reparaciones-dependencia', label: 'Reparaciones y Mantenimiento', desc: 'Reparaciones, Mantenimiento y Mejoras Edilicias' },
  { id: 'entregas-elementos', label: 'Entrega de Elementos', desc: 'Provisión de insumos a Delegaciones u Oficinas' },
  { id: 'elementos-disponibles', label: 'Elementos Disponibles', desc: 'Stock, lotes y vencimientos para entrega' },
  { id: 'usuarios', label: 'Gestión de Usuarios', desc: 'Administración de Cuentas' },
  { id: 'auditoria', label: 'Auditoría del Sistema', desc: 'Trazabilidad y registro de eventos (Superusuario)' },
  { id: 'config', label: 'Configuración & Membrete', desc: 'Ajustes de Delegación' },
];

export const getRolBadgeClass = (color?: string) => {
  switch (color) {
    case 'purple':
      return 'bg-purple-100 text-purple-900 border-purple-300';
    case 'blue':
      return 'bg-blue-100 text-blue-900 border-blue-300';
    case 'emerald':
      return 'bg-emerald-100 text-emerald-900 border-emerald-300';
    case 'indigo':
      return 'bg-indigo-100 text-indigo-900 border-indigo-300';
    case 'amber':
      return 'bg-amber-100 text-amber-900 border-amber-300';
    case 'rose':
      return 'bg-rose-100 text-rose-900 border-rose-300';
    case 'cyan':
      return 'bg-cyan-100 text-cyan-900 border-cyan-300';
    case 'slate':
    default:
      return 'bg-slate-100 text-slate-800 border-slate-300';
  }
};

export const UsuariosView: React.FC<UsuariosViewProps> = ({
  usuariosList,
  delegacionesList,
  rolesList = [],
  seriesNumerarioList = [],
  config,
  currentUser,
  activeDelegacionId,
  onSaveUsuario,
  onDeleteUsuario,
  onSaveRol,
  onDeleteRol,
  onSaveDelegacion,
  onDeleteDelegacion,
  onAdminReset2fa,
  onUserUpdated,
}) => {
  const canChangeOtherPasswords =
    currentUser.rol === 'superusuario' ||
    Boolean(
      currentUser.puedeCambiarPasswordOtros ||
        currentUser.accionesPersonalizadas?.puedeCambiarPasswordOtros
    );
  const canManageOther2fa =
    currentUser.rol === 'superusuario' ||
    Boolean(
      currentUser.puedeGestionar2faOtros ||
        currentUser.accionesPersonalizadas?.puedeGestionar2faOtros
    );
  const canFullUserCrud =
    currentUser.rol === 'superusuario' ||
    currentUser.rol === 'Administrador' ||
    Boolean(currentUser.accionesPersonalizadas?.puedeGestionarUsuarios) ||
    (Array.isArray(currentUser.modulosPermitidos) &&
      currentUser.modulosPermitidos.includes('usuarios') &&
      !currentUser.esSoloLectura);

  // Pestaña activa
  const [activeSubTab, setActiveSubTab] = useState<'usuarios' | 'roles' | 'delegaciones'>('usuarios');

  // Filtros Usuarios
  const [searchTerm, setSearchTerm] = useState('');
  const [filtroRol, setFiltroRol] = useState<string>('todos');
  const [filtroDelegacion, setFiltroDelegacion] = useState<string>('todas');
  const [filtroEstadoUsuario, setFiltroEstadoUsuario] = useState<string>('todos');
  const [filtro2fa, setFiltro2fa] = useState<string>('todos');

  // Filtros Roles
  const [searchRolTerm, setSearchRolTerm] = useState('');

  // Modales Usuario
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [userModalTab, setUserModalTab] = useState<'cuenta' | 'operativos' | 'modulos' | 'config'>('cuenta');
  const [editingUser, setEditingUser] = useState<UsuarioSistema | null>(null);
  const [passwordTargetUser, setPasswordTargetUser] = useState<UsuarioSistema | null>(null);
  const [twoFactorTargetUser, setTwoFactorTargetUser] = useState<UsuarioSistema | null>(null);
  const [deleteConfirmUser, setDeleteConfirmUser] = useState<{
    isOpen: boolean;
    user: UsuarioSistema | null;
  }>({ isOpen: false, user: null });
  const [reset2faConfirmUser, setReset2faConfirmUser] = useState<{
    isOpen: boolean;
    user: UsuarioSistema | null;
  }>({ isOpen: false, user: null });

  // Modales Roles
  const [isRolModalOpen, setIsRolModalOpen] = useState(false);
  const [editingRol, setEditingRol] = useState<RolSistema | null>(null);
  const [deleteConfirmRol, setDeleteConfirmRol] = useState<{
    isOpen: boolean;
    rol: RolSistema | null;
  }>({ isOpen: false, rol: null });

  // Form State Usuario
  const [formApellidoYNombre, setFormApellidoYNombre] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formUsername, setFormUsername] = useState('');
  const [formPassword, setFormPassword] = useState('');
  const [formDelegacionId, setFormDelegacionId] = useState(
    currentUser.delegacionId || delegacionesList[0]?.id || 'del-laguna-blanca'
  );
  const [formRol, setFormRol] = useState<RolUsuario>('Operador');
  const [formRolId, setFormRolId] = useState<string>('');
  const [formPuedeVerOtras, setFormPuedeVerOtras] = useState(false);
  const [formDelegacionesPermitidas, setFormDelegacionesPermitidas] = useState<string[]>([]);
  const [formModulosPermitidos, setFormModulosPermitidos] = useState<string[]>([
    'dashboard',
    'guardias',
    'inspecciones',
    'expedientes',
    'falta-oficio',
  ]);
  const [formPuedeEliminar, setFormPuedeEliminar] = useState(false);
  const [formPuedeCrear, setFormPuedeCrear] = useState(true);
  const [formPuedeModificar, setFormPuedeModificar] = useState(true);
  const [formEsSoloLectura, setFormEsSoloLectura] = useState(false);
  const [formPuedeModificarActuaciones, setFormPuedeModificarActuaciones] = useState(false);
  const [formPuedeAdministrarModulos, setFormPuedeAdministrarModulos] = useState(false);
  const [formPuedeResetearContadores, setFormPuedeResetearContadores] = useState(false);
  const [formPuedeRecargarOtrasDelegaciones, setFormPuedeRecargarOtrasDelegaciones] = useState(false);
  const [formPuedeGestionarUsuarios, setFormPuedeGestionarUsuarios] = useState(false);
  const [formPuedeConfirmarFotografias, setFormPuedeConfirmarFotografias] = useState(false);
  const [formPuedeCambiarPasswordOtros, setFormPuedeCambiarPasswordOtros] = useState(false);
  const [formPuedeGestionar2faOtros, setFormPuedeGestionar2faOtros] = useState(false);
  const [formPuedeEntregarElementos, setFormPuedeEntregarElementos] = useState(false);
  const [formPuedeEmitirNovedades, setFormPuedeEmitirNovedades] = useState(true);
  const [formPuedeVerDetallePersonal, setFormPuedeVerDetallePersonal] = useState(false);
  const [formPuedeEditarPersonal, setFormPuedeEditarPersonal] = useState(false);
  const [formPuedeVerDetalleGrupos, setFormPuedeVerDetalleGrupos] = useState(false);
  const [formPuedeEditarGrupos, setFormPuedeEditarGrupos] = useState(false);
  const [formPuedeExportarPdf, setFormPuedeExportarPdf] = useState(true);
  const [formPuedeExportarCsv, setFormPuedeExportarCsv] = useState(true);
  const [formAutoGenerarCredenciales, setFormAutoGenerarCredenciales] = useState(true);
  const [credencialesCopiadas, setCredencialesCopiadas] = useState(false);
  const [formTiposMemosOcultos, setFormTiposMemosOcultos] = useState<string[]>([]);
  const [formConfigSeccionesPermitidas, setFormConfigSeccionesPermitidas] = useState<ConfigSectionId[] | undefined>(undefined);
  const [formPerfilFolio, setFormPerfilFolio] = useState<'' | PerfilAccesoFolio>('');
  const [formActivo, setFormActivo] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  // Filtrado de usuarios según permisos del usuario conectado
  const visibleUsuarios = useMemo(() => {
    return usuariosList.filter((u) => {
      if (
        currentUser.rol !== 'superusuario' &&
        !currentUser.puedeVerOtrasDelegaciones &&
        u.delegacionId !== currentUser.delegacionId
      ) {
        return false;
      }

      const term = searchTerm.toLowerCase();
      const matchSearch =
        u.apellidoYNombre.toLowerCase().includes(term) ||
        u.email.toLowerCase().includes(term) ||
        u.username.toLowerCase().includes(term);

      const matchRol = filtroRol === 'todos' || u.rol === filtroRol;
      const matchDel = filtroDelegacion === 'todas' || u.delegacionId === filtroDelegacion;
      const matchEst =
        filtroEstadoUsuario === 'todos' ||
        (filtroEstadoUsuario === 'activo' ? u.activo : !u.activo);
      const match2fa =
        filtro2fa === 'todos' ||
        (filtro2fa === 'con2fa' ? Boolean(u.totpEnabled) : !u.totpEnabled);

      return matchSearch && matchRol && matchDel && matchEst && match2fa;
    });
  }, [usuariosList, currentUser, searchTerm, filtroRol, filtroDelegacion, filtroEstadoUsuario, filtro2fa]);

  const activeUserFiltersCount = useMemo(() => {
    let count = 0;
    if (searchTerm.trim()) count++;
    if (filtroRol !== 'todos') count++;
    if (filtroDelegacion !== 'todas') count++;
    if (filtroEstadoUsuario !== 'todos') count++;
    if (filtro2fa !== 'todos') count++;
    return count;
  }, [searchTerm, filtroRol, filtroDelegacion, filtroEstadoUsuario, filtro2fa]);

  const handleClearUserFilters = () => {
    setSearchTerm('');
    setFiltroRol('todos');
    setFiltroDelegacion('todas');
    setFiltroEstadoUsuario('todos');
    setFiltro2fa('todos');
  };

  // Filtrado de Roles
  const visibleRoles = useMemo(() => {
    return rolesList.filter((r) => {
      const term = searchRolTerm.toLowerCase();
      return (
        r.nombre.toLowerCase().includes(term) ||
        (r.descripcion && r.descripcion.toLowerCase().includes(term))
      );
    });
  }, [rolesList, searchRolTerm]);

  const usersPagination = usePagination(visibleUsuarios, 20);
  const rolesPagination = usePagination(visibleRoles, 20);

  // Helper para contar cuántos usuarios tienen un rol dado
  const getUsuariosCountByRol = (rol: RolSistema) => {
    return usuariosList.filter(
      (u) => u.rolId === rol.id || u.rol.toLowerCase() === rol.nombre.toLowerCase()
    ).length;
  };

  const handleOpenCreate = () => {
    setEditingUser(null);
    setFormApellidoYNombre('');
    setFormEmail('');
    setFormUsername('');
    setFormAutoGenerarCredenciales(true);
    setFormPassword(generarPasswordSegura(10));
    setCredencialesCopiadas(false);
    setFormDelegacionId(currentUser.delegacionId || delegacionesList[0]?.id || 'del-laguna-blanca');
    
    // Seleccionar por defecto el rol Operador o el primer rol
    const defaultRol = rolesList.find((r) => r.id === 'rol-operador' || r.nombre === 'Operador') || rolesList[0];
    if (defaultRol) {
      applyRolToUserForm(defaultRol);
    } else {
      setFormRol('Operador');
      setFormRolId('rol-operador');
      setFormPuedeVerOtras(false);
      setFormDelegacionesPermitidas([currentUser.delegacionId]);
      setFormModulosPermitidos([
        'dashboard',
        'guardias',
        'inspecciones',
        'expedientes',
        'falta-oficio',
        'personas',
        'vehiculos',
      ]);
      setFormPuedeEliminar(false);
      setFormPuedeCrear(true);
      setFormPuedeModificar(true);
      setFormEsSoloLectura(false);
      setFormPuedeModificarActuaciones(false);
      setFormPuedeAdministrarModulos(false);
      setFormPuedeResetearContadores(false);
      setFormPuedeRecargarOtrasDelegaciones(false);
      setFormPuedeGestionarUsuarios(false);
      setFormPuedeConfirmarFotografias(false);
      setFormPuedeCambiarPasswordOtros(false);
      setFormPuedeGestionar2faOtros(false);
      setFormPuedeEntregarElementos(false);
      setFormPuedeEmitirNovedades(true);
      setFormPuedeVerDetallePersonal(false);
      setFormPuedeEditarPersonal(false);
      setFormPuedeVerDetalleGrupos(false);
      setFormPuedeEditarGrupos(false);
      setFormPuedeExportarPdf(true);
      setFormPuedeExportarCsv(false);
    }

    setFormTiposMemosOcultos([]);
    setFormConfigSeccionesPermitidas(undefined);
    setFormPerfilFolio('');
    setFormActivo(true);
    setShowPassword(true);
    setFormError(null);
    setUserModalTab('cuenta');
    setIsModalOpen(true);
  };

  const handleOpenEdit = (user: UsuarioSistema) => {
    if (user.rol === 'superusuario' && currentUser.rol !== 'superusuario') {
      setBannerMsg({
        text: 'Solo un Superusuario puede editar o modificar la cuenta de otro Superusuario.',
        isError: true,
      });
      return;
    }
    const matchedRol = rolesList.find(
      (r) =>
        (user.rolId && r.id === user.rolId) ||
        r.nombre.toLowerCase() === String(user.rol || '').toLowerCase()
    );
    const resolveBoolFlag = (
      flag: keyof AccionesRol,
      defaultVal: boolean = false
    ): boolean => {
      if (user.rol === 'superusuario') return true;
      const top = (user as unknown as Record<string, unknown>)[flag];
      if (typeof top === 'boolean') return top;
      const custom = user.accionesPersonalizadas?.[flag];
      if (typeof custom === 'boolean') return custom;
      if (matchedRol && typeof matchedRol.acciones?.[flag] === 'boolean') {
        return Boolean(matchedRol.acciones[flag]);
      }
      return defaultVal;
    };

    setEditingUser(user);
    setFormApellidoYNombre(user.apellidoYNombre);
    setFormEmail(user.email);
    setFormUsername(user.username);
    setFormAutoGenerarCredenciales(false);
    setCredencialesCopiadas(false);
    setFormPassword('');
    setShowPassword(false);
    setFormError(null);
    setFormDelegacionId(user.delegacionId);
    setFormRol(user.rol);
    setFormRolId(user.rolId || '');
    setFormPuedeVerOtras(Boolean(user.puedeVerOtrasDelegaciones));
    setFormDelegacionesPermitidas(user.delegacionesPermitidas || [user.delegacionId]);
    setFormModulosPermitidos(user.modulosPermitidos || []);
    setFormPuedeEliminar(Boolean(user.puedeEliminar));
    setFormPuedeCrear(user.puedeCrear !== undefined ? Boolean(user.puedeCrear) : !user.esSoloLectura);
    setFormPuedeModificar(user.puedeModificar !== undefined ? Boolean(user.puedeModificar) : !user.esSoloLectura);
    setFormEsSoloLectura(Boolean(user.esSoloLectura));
    setFormPuedeModificarActuaciones(resolveBoolFlag('puedeModificarActuacionesCargadas', false));
    setFormPuedeAdministrarModulos(resolveBoolFlag('puedeAdministrarModulos', false));
    setFormPuedeResetearContadores(resolveBoolFlag('puedeResetearContadores', false));
    setFormPuedeRecargarOtrasDelegaciones(resolveBoolFlag('puedeRecargarOtrasDelegaciones', false));
    setFormPuedeGestionarUsuarios(resolveBoolFlag('puedeGestionarUsuarios', user.rol === 'Administrador'));
    setFormPuedeConfirmarFotografias(resolveBoolFlag('puedeConfirmarFotografias', false));
    setFormPuedeCambiarPasswordOtros(resolveBoolFlag('puedeCambiarPasswordOtros', false));
    setFormPuedeGestionar2faOtros(resolveBoolFlag('puedeGestionar2faOtros', false));
    setFormPuedeEntregarElementos(resolveBoolFlag('puedeEntregarElementos', false));
    setFormPuedeEmitirNovedades(resolveBoolFlag('puedeEmitirNovedades', !user.esSoloLectura));
    setFormPuedeVerDetallePersonal(resolveBoolFlag('puedeVerDetallePersonal', user.rol === 'Administrador'));
    setFormPuedeEditarPersonal(resolveBoolFlag('puedeEditarPersonal', user.rol === 'Administrador'));
    setFormPuedeVerDetalleGrupos(resolveBoolFlag('puedeVerDetalleGrupos', user.rol === 'Administrador'));
    setFormPuedeEditarGrupos(resolveBoolFlag('puedeEditarGrupos', user.rol === 'Administrador'));
    setFormPuedeExportarPdf(resolveBoolFlag('puedeExportarPdf', true));
    setFormPuedeExportarCsv(resolveBoolFlag('puedeExportarCsv', !user.esSoloLectura));
    setFormTiposMemosOcultos(Array.isArray(user.tiposMemosOcultos) ? [...user.tiposMemosOcultos] : []);
    setFormConfigSeccionesPermitidas(
      Array.isArray(user.configSeccionesPermitidas)
        ? (user.configSeccionesPermitidas as ConfigSectionId[])
        : undefined
    );
    setFormPerfilFolio(user.perfilFolio || '');
    setFormActivo(user.activo);
    setUserModalTab('cuenta');
    setIsModalOpen(true);
  };

  const applyRolToUserForm = (rol: RolSistema) => {
    setFormRol(rol.nombre);
    setFormRolId(rol.id);
    setFormConfigSeccionesPermitidas(undefined);
    if (rol.modulosPermitidos && rol.modulosPermitidos.length > 0) {
      setFormModulosPermitidos([...rol.modulosPermitidos]);
    }
    if (rol.acciones) {
      setFormPuedeEliminar(Boolean(rol.acciones.puedeEliminar));
      setFormPuedeCrear(Boolean(rol.acciones.puedeCrear));
      setFormPuedeModificar(Boolean(rol.acciones.puedeModificar));
      const esLec = !rol.acciones.puedeCrear && !rol.acciones.puedeModificar && !rol.acciones.puedeEliminar;
      setFormEsSoloLectura(esLec);
      setFormPuedeModificarActuaciones(Boolean(rol.acciones.puedeModificarActuacionesCargadas));
      setFormPuedeAdministrarModulos(Boolean(rol.acciones.puedeAdministrarModulos));
      setFormPuedeResetearContadores(Boolean(rol.acciones.puedeResetearContadores));
      setFormPuedeRecargarOtrasDelegaciones(Boolean(rol.acciones.puedeRecargarOtrasDelegaciones));
      setFormPuedeVerOtras(Boolean(rol.acciones.puedeVerOtrasDelegaciones));
      setFormPuedeGestionarUsuarios(Boolean(rol.acciones.puedeGestionarUsuarios));
      setFormPuedeConfirmarFotografias(Boolean(rol.acciones.puedeConfirmarFotografias));
      setFormPuedeCambiarPasswordOtros(Boolean(rol.acciones.puedeCambiarPasswordOtros));
      setFormPuedeGestionar2faOtros(Boolean(rol.acciones.puedeGestionar2faOtros));
      setFormPuedeEntregarElementos(Boolean(rol.acciones.puedeEntregarElementos));
      setFormPuedeEmitirNovedades(rol.acciones.puedeEmitirNovedades !== false && !esLec);
      setFormPuedeVerDetallePersonal(
        Boolean(rol.acciones.puedeVerDetallePersonal || rol.acciones.puedeEditarPersonal)
      );
      setFormPuedeEditarPersonal(Boolean(rol.acciones.puedeEditarPersonal));
      setFormPuedeVerDetalleGrupos(
        Boolean(rol.acciones.puedeVerDetalleGrupos || rol.acciones.puedeEditarGrupos)
      );
      setFormPuedeEditarGrupos(Boolean(rol.acciones.puedeEditarGrupos));
      setFormPuedeExportarPdf(rol.acciones.puedeExportarPdf !== false);
      setFormPuedeExportarCsv(Boolean(rol.acciones.puedeExportarCsv));
    }
  };

  const handleSelectRolChange = (rolIdOrName: string) => {
    const rolObj = rolesList.find((r) => r.id === rolIdOrName || r.nombre === rolIdOrName);
    if (rolObj) {
      applyRolToUserForm(rolObj);
    } else {
      setFormRol(rolIdOrName);
      setFormRolId('');
      if (rolIdOrName.includes('Solo Lectura')) {
        setFormEsSoloLectura(true);
        setFormPuedeCrear(false);
        setFormPuedeModificar(false);
        setFormPuedeEliminar(false);
      } else if (rolIdOrName === 'superusuario') {
        setFormEsSoloLectura(false);
        setFormPuedeCrear(true);
        setFormPuedeModificar(true);
        setFormPuedeEliminar(true);
      } else if (rolIdOrName === 'Administrador') {
        setFormEsSoloLectura(false);
        setFormPuedeCrear(true);
        setFormPuedeModificar(true);
        setFormPuedeEliminar(true);
      } else {
        setFormEsSoloLectura(false);
        setFormPuedeCrear(true);
        setFormPuedeModificar(true);
      }
    }
  };

  const toggleModulo = (modId: string) => {
    setFormModulosPermitidos((prev) =>
      prev.includes(modId) ? prev.filter((m) => m !== modId) : [...prev, modId]
    );
  };

  const toggleGrupoModulos = (modIds: string[]) => {
    const allSelected = modIds.every((id) => formModulosPermitidos.includes(id));
    setFormModulosPermitidos((prev) => {
      if (allSelected) {
        return prev.filter((id) => !modIds.includes(id));
      }
      const next = new Set(prev);
      modIds.forEach((id) => next.add(id));
      return Array.from(next);
    });
  };

  const toggleDelegacionPermitida = (delId: string) => {
    setFormDelegacionesPermitidas((prev) =>
      prev.includes(delId) ? prev.filter((d) => d !== delId) : [...prev, delId]
    );
  };

  const handleSelectAllModulos = () => {
    if (formModulosPermitidos.length === MODULOS_DISPONIBLES.length) {
      setFormModulosPermitidos(['dashboard']);
    } else {
      setFormModulosPermitidos(MODULOS_DISPONIBLES.map((m) => m.id));
    }
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formApellidoYNombre.trim() || !formEmail.trim() || !formUsername.trim()) {
      setFormError('Debe completar Apellido y Nombre, Correo institucional y Nombre de Usuario.');
      return;
    }

    const trimmedPass = formPassword.trim();
    if (!editingUser && trimmedPass.length < 8) {
      setFormError('Para crear un usuario debe ingresar una contraseña segura de al menos 8 caracteres.');
      return;
    }
    if (editingUser && trimmedPass.length > 0 && trimmedPass.length < 8) {
      setFormError('La nueva contraseña debe tener al menos 8 caracteres.');
      return;
    }

    if (formRol === 'superusuario' && currentUser.rol !== 'superusuario') {
      setFormError('No posee permisos para asignar el rol de Superusuario.');
      return;
    }

    const usernameExist = usuariosList.some(
      (u) =>
        u.username.toLowerCase() === formUsername.trim().toLowerCase() &&
        u.id !== editingUser?.id
    );
    if (usernameExist) {
      setFormError(`El nombre de usuario "${formUsername.trim()}" ya se encuentra registrado.`);
      return;
    }

    const isSuperForm = formRol === 'superusuario';
    const effectiveCrear = isSuperForm ? true : formEsSoloLectura ? false : formPuedeCrear;
    const effectiveModificar = isSuperForm ? true : formEsSoloLectura ? false : formPuedeModificar;
    const effectiveEliminar = isSuperForm ? true : formEsSoloLectura ? false : formPuedeEliminar;
    const effectiveEditarPersonal = isSuperForm
      ? true
      : formEsSoloLectura
      ? false
      : formPuedeEditarPersonal;
    const effectiveVerDetallePersonal = isSuperForm
      ? true
      : formPuedeVerDetallePersonal || effectiveEditarPersonal;
    const effectiveEditarGrupos = isSuperForm
      ? true
      : formEsSoloLectura
      ? false
      : formPuedeEditarGrupos;
    const effectiveVerDetalleGrupos = isSuperForm
      ? true
      : formPuedeVerDetalleGrupos || effectiveEditarGrupos;
    const effectiveGestionarUsuarios = isSuperForm
      ? true
      : formEsSoloLectura
      ? false
      : formPuedeGestionarUsuarios;
    const effectiveEmitirNovedades = isSuperForm
      ? true
      : formEsSoloLectura
      ? false
      : formPuedeEmitirNovedades;
    const effectiveContadores = isSuperForm
      ? true
      : formEsSoloLectura
      ? false
      : formPuedeResetearContadores;

    const updatedUser: UsuarioSistema = {
      id: editingUser?.id || 'usr-' + Date.now(),
      apellidoYNombre: formApellidoYNombre.trim(),
      email: formEmail.trim(),
      username: formUsername.trim(),
      ...(trimmedPass ? { password: trimmedPass } : {}),
      delegacionId: formDelegacionId,
      rol: formRol,
      rolId: formRolId || undefined,
      puedeVerOtrasDelegaciones: isSuperForm ? true : formPuedeVerOtras,
      delegacionesPermitidas: formPuedeVerOtras ? formDelegacionesPermitidas : [formDelegacionId],
      modulosPermitidos: formModulosPermitidos,
      puedeEliminar: effectiveEliminar,
      puedeCrear: effectiveCrear,
      puedeModificar: effectiveModificar,
      esSoloLectura: isSuperForm ? false : formEsSoloLectura,
      puedeModificarActuacionesCargadas: isSuperForm ? true : formPuedeModificarActuaciones,
      puedeAdministrarModulos: isSuperForm ? true : formPuedeAdministrarModulos,
      puedeResetearContadores: effectiveContadores,
      puedeRecargarOtrasDelegaciones: isSuperForm ? true : formPuedeRecargarOtrasDelegaciones,
      puedeGestionarUsuarios: effectiveGestionarUsuarios,
      puedeConfirmarFotografias: isSuperForm ? true : formPuedeConfirmarFotografias,
      puedeCambiarPasswordOtros: isSuperForm ? true : formPuedeCambiarPasswordOtros,
      puedeGestionar2faOtros: isSuperForm ? true : formPuedeGestionar2faOtros,
      puedeEntregarElementos: isSuperForm ? true : formPuedeEntregarElementos,
      puedeEmitirNovedades: effectiveEmitirNovedades,
      puedeVerDetallePersonal: effectiveVerDetallePersonal,
      puedeEditarPersonal: effectiveEditarPersonal,
      puedeVerDetalleGrupos: effectiveVerDetalleGrupos,
      puedeEditarGrupos: effectiveEditarGrupos,
      accionesPersonalizadas: {
        ...(editingUser?.accionesPersonalizadas || {}),
        puedeCrear: effectiveCrear,
        puedeVer: true,
        puedeModificar: effectiveModificar,
        puedeEliminar: effectiveEliminar,
        puedeExportarPdf: isSuperForm ? true : formPuedeExportarPdf,
        puedeExportarCsv: isSuperForm ? true : formPuedeExportarCsv,
        puedeVerOtrasDelegaciones: isSuperForm ? true : formPuedeVerOtras,
        puedeModificarActuacionesCargadas: isSuperForm ? true : formPuedeModificarActuaciones,
        puedeAdministrarModulos: isSuperForm ? true : formPuedeAdministrarModulos,
        puedeResetearContadores: effectiveContadores,
        puedeRecargarOtrasDelegaciones: isSuperForm ? true : formPuedeRecargarOtrasDelegaciones,
        puedeGestionarUsuarios: effectiveGestionarUsuarios,
        puedeConfirmarFotografias: isSuperForm ? true : formPuedeConfirmarFotografias,
        puedeCambiarPasswordOtros: isSuperForm ? true : formPuedeCambiarPasswordOtros,
        puedeGestionar2faOtros: isSuperForm ? true : formPuedeGestionar2faOtros,
        puedeEntregarElementos: isSuperForm ? true : formPuedeEntregarElementos,
        puedeEmitirNovedades: effectiveEmitirNovedades,
        puedeVerDetallePersonal: effectiveVerDetallePersonal,
        puedeEditarPersonal: effectiveEditarPersonal,
        puedeVerDetalleGrupos: effectiveVerDetalleGrupos,
        puedeEditarGrupos: effectiveEditarGrupos,
      },
      tiposMemosOcultos: isSuperForm ? [] : formTiposMemosOcultos,
      configSeccionesPermitidas: isSuperForm ? undefined : formConfigSeccionesPermitidas,
      perfilFolio: isSuperForm ? undefined : formPerfilFolio || undefined,
      activo: formActivo,
      createdAt: editingUser?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onSaveUsuario(updatedUser);
    setIsModalOpen(false);
  };

  const handleCloneRol = (rol: RolSistema) => {
    const clonedRol: RolSistema = {
      ...rol,
      id: 'rol-' + Date.now(),
      nombre: `${rol.nombre} (Copia)`,
      esSistema: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setEditingRol(clonedRol);
    setIsRolModalOpen(true);
  };

  const handleDeleteRolAttempt = (rol: RolSistema) => {
    const count = getUsuariosCountByRol(rol);
    if (count > 0) {
      setBannerMsg({
        text: `No es posible eliminar el rol "${rol.nombre}" porque actualmente está asignado a ${count} usuario(s). Modifique o reasigne primero a los usuarios.`,
        isError: true,
      });
      return;
    }
    if (rol.esSistema) {
      setBannerMsg({
        text: `El rol "${rol.nombre}" es un rol predeterminado de sistema y no puede eliminarse.`,
        isError: true,
      });
      return;
    }
    setDeleteConfirmRol({ isOpen: true, rol });
  };

  return (
    <div className="space-y-4">
      {/* Header del Módulo */}
      <div className="bg-white p-4 sm:p-5 rounded-xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-slate-900 tracking-tight flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-900" />
              <span>Gestión de Usuarios, Roles y Permisos</span>
            </h1>
            <span className="bg-blue-100 text-blue-900 text-xs px-2.5 py-0.5 rounded-full font-bold">
              {usuariosList.length} Usuarios • {rolesList.length} Roles
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Administración centralizada de cuentas de acceso, definición de roles con acciones específicas y matriz de facultades operativas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => {
              const effectiveConfig = config || DEFAULT_CONFIG;
              if (activeSubTab === 'roles') {
                requestPdfExport({
                  title: 'Reporte de Roles y Permisos del Sistema',
                  fileName: `SisPol_Roles_Permisos_${new Date().toISOString().slice(0, 10)}.pdf`,
                  defaultOrientation: 'landscape',
                  defaultPaperSize: 'a4',
                  buildDoc: (opts) => {
                    const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
                    const y = drawPoliceHeader(doc, effectiveConfig, 'MATRIZ DE ROLES Y PERMISOS DEL SISTEMA');
                    autoTable(doc, {
                      startY: y + 3,
                      head: [['Rol', 'Descripción', 'Usuarios', 'Módulos Habilitados', 'Multi-Delegación', 'Eliminar']],
                      body: visibleRoles.map((r) => [
                        r.nombre,
                        r.descripcion || '-',
                        String(getUsuariosCountByRol(r)),
                        `${r.modulosPermitidos?.length || 0} módulos`,
                        r.acciones?.puedeVerOtrasDelegaciones ? 'Sí' : 'No',
                        r.acciones?.puedeEliminar ? 'Sí' : 'No',
                      ]),
                      theme: 'grid',
                      headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
                      styles: { fontSize: 7.5, cellPadding: 2 },
                    });
                    drawPoliceFooter(doc, effectiveConfig);
                    return doc;
                  },
                });
              } else if (activeSubTab === 'delegaciones') {
                requestPdfExport({
                  title: 'Nómina de Delegaciones Policiales',
                  fileName: `SisPol_Delegaciones_${new Date().toISOString().slice(0, 10)}.pdf`,
                  defaultOrientation: 'landscape',
                  defaultPaperSize: 'a4',
                  buildDoc: (opts) => {
                    const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
                    const y = drawPoliceHeader(doc, effectiveConfig, 'DELEGACIONES POLICIALES REGISTRADAS');
                    autoTable(doc, {
                      startY: y + 3,
                      head: [['Nombre', 'Siglas', 'Unidad Regional', 'Ciudad', 'Dirección', 'Contacto', 'Estado']],
                      body: delegacionesList.map((d) => [
                        d.nombre,
                        d.siglas || '-',
                        d.unidadRegional || '-',
                        d.ciudad || '-',
                        d.direccion || '-',
                        [d.telefono, d.email].filter(Boolean).join(' / ') || '-',
                        d.activo !== false ? 'Activa' : 'Inactiva',
                      ]),
                      theme: 'grid',
                      headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
                      styles: { fontSize: 7.5, cellPadding: 2 },
                    });
                    drawPoliceFooter(doc, effectiveConfig);
                    return doc;
                  },
                });
              } else {
                requestPdfExport({
                  title: 'Nómina Oficial de Usuarios del Sistema',
                  fileName: `SisPol_Usuarios_${new Date().toISOString().slice(0, 10)}.pdf`,
                  defaultOrientation: 'landscape',
                  defaultPaperSize: 'a4',
                  buildDoc: (opts) => {
                    const doc = new jsPDF(resolveJsPdfOrientation(opts.orientation), 'mm', resolveJsPdfFormat(opts.paperSize));
                    const y = drawPoliceHeader(doc, effectiveConfig, 'NÓMINA OFICIAL DE USUARIOS Y PERMISOS');
                    autoTable(doc, {
                      startY: y + 3,
                      head: [['Apellido y Nombre', 'Usuario', 'Delegación', 'Rol', 'Multi-Deleg.', '2FA', 'Estado']],
                      body: visibleUsuarios.map((u) => {
                        const delName = delegacionesList.find((d) => d.id === u.delegacionId)?.nombre || u.delegacionId;
                        return [
                          u.apellidoYNombre,
                          `@${u.username}`,
                          delName,
                          u.rol,
                          u.puedeVerOtrasDelegaciones || u.rol === 'superusuario' ? 'Sí' : 'No',
                          u.totpEnabled ? 'Activo' : 'No',
                          u.activo ? 'Activo' : 'Inactivo',
                        ];
                      }),
                      theme: 'grid',
                      headStyles: { fillColor: [17, 38, 77], fontSize: 8 },
                      styles: { fontSize: 7.5, cellPadding: 2 },
                    });
                    drawPoliceFooter(doc, effectiveConfig);
                    return doc;
                  },
                });
              }
            }}
            className="flex items-center gap-1.5 bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold px-3.5 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Reporte PDF</span>
          </button>

          {canFullUserCrud && activeSubTab === 'usuarios' && (
            <button
              onClick={handleOpenCreate}
              className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>+ Nuevo Usuario</span>
            </button>
          )}
          {canFullUserCrud && activeSubTab === 'roles' && (
            <button
              onClick={() => {
                setEditingRol(null);
                setIsRolModalOpen(true);
              }}
              className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-semibold px-4 py-2.5 rounded-lg shadow-sm transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>+ Definir Nuevo Rol</span>
            </button>
          )}
        </div>
      </div>

      {bannerMsg && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
            bannerMsg.isError
              ? 'bg-red-50 text-red-800 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{bannerMsg.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="p-1 hover:bg-black/5 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Pestañas de Navegación del Módulo */}
      <div className="flex items-center gap-1 border-b border-slate-200 px-1 bg-white rounded-t-xl pt-2">
        <button
          onClick={() => setActiveSubTab('usuarios')}
          className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 cursor-pointer transition-all ${
            activeSubTab === 'usuarios'
              ? 'border-blue-900 text-blue-950 bg-blue-50/50'
              : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <Users className="w-4 h-4 text-blue-800" />
          <span>Usuarios del Sistema</span>
          <span className="bg-slate-200 text-slate-700 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
            {visibleUsuarios.length}
          </span>
        </button>

        {canFullUserCrud && (
          <button
            onClick={() => setActiveSubTab('roles')}
            className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 cursor-pointer transition-all ${
              activeSubTab === 'roles'
                ? 'border-blue-900 text-blue-950 bg-blue-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <ShieldCheck className="w-4 h-4 text-purple-700" />
            <span>Roles y Permisos por Acciones</span>
            <span className="bg-purple-100 text-purple-800 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
              {rolesList.length}
            </span>
          </button>
        )}

        {currentUser.rol === 'superusuario' && onSaveDelegacion && (
          <button
            onClick={() => setActiveSubTab('delegaciones')}
            className={`flex items-center gap-2 px-4 py-2.5 font-bold text-xs border-b-2 cursor-pointer transition-all ${
              activeSubTab === 'delegaciones'
                ? 'border-blue-900 text-blue-950 bg-blue-50/50'
                : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
            }`}
          >
            <Building2 className="w-4 h-4 text-blue-800" />
            <span>Delegaciones Policiales</span>
            <span className="bg-blue-100 text-blue-900 text-[10px] px-1.5 py-0.5 rounded-full font-bold">
              {delegacionesList.length}
            </span>
          </button>
        )}
      </div>

      {/* VISTA 1: USUARIOS DEL SISTEMA */}
      {activeSubTab === 'usuarios' && (
        <div className="space-y-4">
          {/* Barra de Filtros y Búsqueda Plegable */}
          <CollapsibleFilterBar
            title="Filtros de Búsqueda de Usuarios"
            activeFiltersCount={activeUserFiltersCount}
            onClear={handleClearUserFilters}
            summaryRight={
              <span>
                Mostrando <strong>{visibleUsuarios.length}</strong> de {usuariosList.length} usuarios
              </span>
            }
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar usuario por apellido, nombre, correo o login..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <SearchableSelect
                  value={filtroRol}
                  onChange={(val) => setFiltroRol(val || 'todos')}
                  options={[
                    { value: 'todos', label: 'Todos los Roles' },
                    ...rolesList.map((r) => ({ value: r.nombre, label: r.nombre })),
                  ]}
                  allowCustom={false}
                  size="sm"
                />
              </div>

              <div>
                <SearchableSelect
                  value={filtroDelegacion}
                  onChange={(val) => setFiltroDelegacion(val || 'todas')}
                  options={[
                    { value: 'todas', label: 'Todas las Delegaciones' },
                    ...delegacionesList.map((d) => ({ value: d.id, label: `${d.nombre} (${d.ciudad})` })),
                  ]}
                  allowCustom={false}
                  size="sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <SearchableSelect
                  value={filtroEstadoUsuario}
                  onChange={(val) => setFiltroEstadoUsuario(val || 'todos')}
                  options={[
                    { value: 'todos', label: 'Estado: Todos' },
                    { value: 'activo', label: 'Activos' },
                    { value: 'inactivo', label: 'Inactivos' },
                  ]}
                  allowCustom={false}
                  size="sm"
                />

                <SearchableSelect
                  value={filtro2fa}
                  onChange={(val) => setFiltro2fa(val || 'todos')}
                  options={[
                    { value: 'todos', label: '2FA: Todos' },
                    { value: 'con2fa', label: '2FA Activo' },
                    { value: 'sin2fa', label: 'Sin 2FA' },
                  ]}
                  allowCustom={false}
                  size="sm"
                />
              </div>
            </div>
          </CollapsibleFilterBar>

          {/* Tabla de Usuarios */}
          <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead className="bg-slate-900 text-white uppercase text-[10px] tracking-wider border-b border-slate-800">
                  <tr>
                    <th className="px-4 py-3">USUARIO & NOMBRE</th>
                    <th className="px-4 py-3">CORREO INSTITUCIONAL</th>
                    <th className="px-4 py-3">DELEGACIÓN ASIGNADA</th>
                    <th className="px-4 py-3 text-center">ROL ASIGNADO</th>
                    <th className="px-4 py-3 text-center">OTRAS DELEGACIONES</th>
                    <th className="px-4 py-3 text-center">CARGA / EDICIÓN / BORRADO</th>
                    <th className="px-4 py-3 text-center" title="Permiso especial para modificar actuaciones/intervenciones ya cargadas">MODIF. ACTUACIONES</th>
                    <th className="px-4 py-3 text-center" title="Permiso para administrar el orden y jerarquía de submódulos">ADMIN MÓDULOS</th>
                    <th className="px-4 py-3 text-center">MÓDULOS</th>
                    <th className="px-4 py-3 text-center">ESTADO</th>
                    <th className="px-4 py-3 text-center">ACCIONES</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {visibleUsuarios.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="p-8 text-center text-slate-400">
                        No se encontraron usuarios registrados coincidentes con los filtros aplicados.
                      </td>
                    </tr>
                  ) : (
                    usersPagination.paginatedItems.map((user, idx) => {
                      const delegacion = delegacionesList.find((d) => d.id === user.delegacionId);
                      const matchingRol = rolesList.find(
                        (r) => r.id === user.rolId || r.nombre.toLowerCase() === user.rol.toLowerCase()
                      );

                      const roleBadgeClass = matchingRol
                        ? getRolBadgeClass(matchingRol.color)
                        : user.rol === 'superusuario'
                        ? 'bg-purple-100 text-purple-900 border-purple-300'
                        : user.rol === 'Administrador'
                        ? 'bg-blue-100 text-blue-900 border-blue-300'
                        : 'bg-slate-100 text-slate-800 border-slate-300';

                      const isCurrentUser = user.id === currentUser.id;

                      return (
                        <tr
                          key={user.id}
                          className={idx % 2 === 0 ? 'bg-white hover:bg-slate-50' : 'bg-slate-50/50 hover:bg-slate-50'}
                        >
                          {/* Usuario y Nombre */}
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-blue-900 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                {user.apellidoYNombre.slice(0, 2).toUpperCase()}
                              </div>
                              <div>
                                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                                  <span>{user.apellidoYNombre}</span>
                                  {isCurrentUser && (
                                    <span className="text-[9px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded border border-emerald-300">
                                      Tú
                                    </span>
                                  )}
                                </div>
                                <div className="text-[11px] text-slate-500 font-mono">
                                  @{user.username}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Correo */}
                          <td className="px-4 py-3 text-slate-700">
                            <div className="flex items-center gap-1.5">
                              <Mail className="w-3.5 h-3.5 text-slate-400" />
                              <span>{user.email}</span>
                            </div>
                          </td>

                          {/* Delegación */}
                          <td className="px-4 py-3">
                            <div className="font-semibold text-slate-800">
                              {delegacion ? delegacion.nombre : user.delegacionId}
                            </div>
                            <div className="text-[10px] text-slate-400">
                              {delegacion ? delegacion.ciudad : ''}
                            </div>
                          </td>

                          {/* Rol */}
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span
                                className={`inline-block px-2.5 py-1 rounded-full text-[11px] font-bold border ${roleBadgeClass}`}
                              >
                                {user.rol}
                              </span>
                              {user.rol !== 'superusuario' && (
                                <span className="text-[10px] font-semibold text-slate-500">
                                  Folios: {getPerfilFolioLabel(resolveUserFolioPerfil(user))}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Permiso Otras Delegaciones */}
                          <td className="px-4 py-3 text-center">
                            {user.rol === 'superusuario' ? (
                              <span className="text-[10px] font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                Global (Todas)
                              </span>
                            ) : user.puedeVerOtrasDelegaciones ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                <Check className="w-3.5 h-3.5 text-blue-600" />
                                <span>{(user.delegacionesPermitidas || []).length} autorizadas</span>
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">Solo su delegación</span>
                            )}
                          </td>

                          {/* Permisos Carga / Edición / Borrado */}
                          <td className="px-4 py-3 text-center">
                            {(() => {
                              const perms = getCrudPermissions(user);
                              if (perms.isSoloLectura) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-purple-800 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                                    <Eye className="w-3 h-3" />
                                    <span>Solo Lectura</span>
                                  </span>
                                );
                              }
                              if (perms.canCreate && !perms.canEdit && !perms.canDelete) {
                                return (
                                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-cyan-800 bg-cyan-50 px-2 py-0.5 rounded border border-cyan-200">
                                    <PlusCircle className="w-3 h-3" />
                                    <span>Solo Cargar</span>
                                  </span>
                                );
                              }
                              return (
                                <div className="flex flex-wrap items-center justify-center gap-1">
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                      perms.canCreate
                                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                        : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                                    }`}
                                  >
                                    Cargar
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                      perms.canEdit
                                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                                        : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                                    }`}
                                  >
                                    Editar
                                  </span>
                                  <span
                                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                      perms.canDelete
                                        ? 'bg-rose-50 text-rose-800 border-rose-200'
                                        : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                                    }`}
                                  >
                                    Eliminar
                                  </span>
                                </div>
                              );
                            })()}
                          </td>

                          {/* Modificar Actuaciones Cargadas */}
                          <td className="px-4 py-3 text-center">
                            {user.rol === 'superusuario' || user.puedeModificarActuacionesCargadas ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                                <Check className="w-3.5 h-3.5 text-amber-600" />
                                <span>Autorizado</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <Lock className="w-3.5 h-3.5 text-slate-300" />
                                <span>Restringido</span>
                              </span>
                            )}
                          </td>

                          {/* Administrar Módulos */}
                          <td className="px-4 py-3 text-center">
                            {user.rol === 'superusuario' || user.puedeAdministrarModulos ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                                <Check className="w-3.5 h-3.5 text-indigo-600" />
                                <span>Autorizado</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                                <X className="w-3.5 h-3.5 text-slate-300" />
                                <span>No</span>
                              </span>
                            )}
                          </td>

                          {/* Módulos y Alcance Específico */}
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <div>
                                <span className="font-bold text-slate-700">
                                  {user.modulosPermitidos ? user.modulosPermitidos.length : 0}
                                </span>
                                <span className="text-[10px] text-slate-400">/{MODULOS_DISPONIBLES.length}</span>
                              </div>
                              <div className="flex flex-wrap items-center justify-center gap-1">
                                {canUseContadores(user, rolesList) && (
                                  <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-rose-50 text-rose-800 border border-rose-200">
                                    Contadores
                                  </span>
                                )}
                                {(user.rol === 'superusuario' ||
                                  (Array.isArray(user.modulosPermitidos) && user.modulosPermitidos.includes('personal'))) && (() => {
                                  const pp = getPersonalPermissions(user, rolesList);
                                  return (
                                    <span
                                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                                        pp.canEditPersonal
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : pp.canViewDetails
                                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                                          : 'bg-slate-100 text-slate-600 border-slate-300'
                                      }`}
                                    >
                                      Personal: {pp.canEditPersonal ? 'Edición' : pp.canViewDetails ? 'Detalle' : 'Solo Lista'}
                                    </span>
                                  );
                                })()}
                                {(user.rol === 'superusuario' ||
                                  (Array.isArray(user.modulosPermitidos) && user.modulosPermitidos.includes('grupos'))) && (() => {
                                  const gp = getGruposPermissions(user, rolesList);
                                  return (
                                    <span
                                      className={`text-[9px] font-bold px-1.5 py-0.2 rounded border ${
                                        gp.canEditGrupos
                                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                          : gp.canViewDetails
                                          ? 'bg-teal-50 text-teal-800 border-teal-200'
                                          : 'bg-slate-100 text-slate-600 border-slate-300'
                                      }`}
                                    >
                                      Grupos: {gp.canEditGrupos ? 'Edición' : gp.canViewDetails ? 'Detalle' : 'Solo Lista'}
                                    </span>
                                  );
                                })()}
                              </div>
                            </div>
                          </td>

                          {/* Estado */}
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              {user.activo ? (
                                <span className="inline-flex items-center gap-1 text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200 text-[10px]">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  Activo
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-rose-700 font-bold bg-rose-50 px-2 py-0.5 rounded-full border border-rose-200 text-[10px]">
                                  <XCircle className="w-3 h-3 text-rose-600" />
                                  Inactivo
                                </span>
                              )}
                              {user.totpEnabled && (
                                <span
                                  className="inline-flex items-center gap-1 text-blue-800 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 text-[9px]"
                                  title={`Google Authenticator activo${
                                    user.trustedDevices && user.trustedDevices.length > 0
                                      ? ` • ${user.trustedDevices.length} dispositivo(s) de confianza`
                                      : ''
                                  }`}
                                >
                                  <Smartphone className="w-2.5 h-2.5 text-blue-700" />
                                  2FA Activo
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Acciones */}
                          <td className="px-4 py-3 text-center">
                            <div className="flex items-center justify-center gap-1.5">
                              {canFullUserCrud && (
                                <button
                                  onClick={() => handleOpenEdit(user)}
                                  className="p-1.5 bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-700 rounded cursor-pointer transition-colors"
                                  title="Editar Usuario y Permisos"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {canChangeOtherPasswords &&
                                (currentUser.rol === 'superusuario' || user.rol !== 'superusuario') && (
                                  <button
                                    type="button"
                                    onClick={() => setPasswordTargetUser(user)}
                                    className="p-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded cursor-pointer transition-colors"
                                    title="Cambiar Contraseña de este Usuario"
                                  >
                                    <KeyRound className="w-3.5 h-3.5" />
                                  </button>
                                )}

                              {canManageOther2fa &&
                                (currentUser.rol === 'superusuario' || user.rol !== 'superusuario') && (
                                  <button
                                    type="button"
                                    onClick={() => setTwoFactorTargetUser(user)}
                                    className={`p-1.5 rounded border cursor-pointer transition-colors ${
                                      user.totpEnabled
                                        ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
                                        : 'bg-slate-100 hover:bg-blue-100 text-slate-700 hover:text-blue-800 border-slate-200'
                                    }`}
                                    title={
                                      user.totpEnabled
                                        ? 'Gestionar / Desactivar Google Authenticator (2FA)'
                                        : 'Activar Google Authenticator (2FA) para este usuario'
                                    }
                                  >
                                    <Smartphone className="w-3.5 h-3.5" />
                                  </button>
                                )}

                              {canFullUserCrud && (
                                <button
                                  disabled={isCurrentUser}
                                  onClick={() => setDeleteConfirmUser({ isOpen: true, user })}
                                  className="p-1.5 bg-slate-100 hover:bg-red-100 text-slate-700 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed rounded cursor-pointer transition-colors"
                                  title={isCurrentUser ? 'No puedes eliminarte a ti mismo' : 'Eliminar Usuario'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              currentPage={usersPagination.currentPage}
              totalPages={usersPagination.totalPages}
              pageSize={usersPagination.pageSize}
              totalItems={usersPagination.totalItems}
              startIndex={usersPagination.startIndex}
              endIndex={usersPagination.endIndex}
              onPageChange={usersPagination.setCurrentPage}
              onPageSizeChange={usersPagination.setPageSize}
              itemLabel="usuarios"
            />
          </div>
        </div>
      )}

      {/* VISTA 2: ROLES Y PERMISOS POR ACCIONES */}
      {activeSubTab === 'roles' && (
        <div className="space-y-4">
          {/* Barra de Filtro de Roles Plegable */}
          <CollapsibleFilterBar
            title="Filtros de Búsqueda de Roles"
            activeFiltersCount={searchRolTerm.trim() ? 1 : 0}
            onClear={() => setSearchRolTerm('')}
            summaryRight={
              <span>
                Mostrando <strong>{visibleRoles.length}</strong> de <strong>{rolesList.length}</strong> roles
              </span>
            }
          >
            <div className="relative w-full sm:w-96 text-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchRolTerm}
                onChange={(e) => setSearchRolTerm(e.target.value)}
                placeholder="Buscar roles por nombre o descripción..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-800 text-xs focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </CollapsibleFilterBar>

          {/* Grid de Roles */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {rolesPagination.paginatedItems.map((rol) => {
              const usersCount = getUsuariosCountByRol(rol);
              const badgeClass = getRolBadgeClass(rol.color);
              const totalModulos = (rol.modulosPermitidos || []).length;

              // Contar acciones activas sobre catálogo completo
              const ACCION_KEYS_CATALOG: (keyof AccionesRol)[] = [
                'puedeCrear',
                'puedeVer',
                'puedeModificar',
                'puedeEliminar',
                'puedeExportarPdf',
                'puedeExportarCsv',
                'puedeVerOtrasDelegaciones',
                'puedeModificarActuacionesCargadas',
                'puedeAdministrarModulos',
                'puedeResetearContadores',
                'puedeRecargarOtrasDelegaciones',
                'puedeGestionarUsuarios',
                'puedeConfirmarFotografias',
                'puedeCambiarPasswordOtros',
                'puedeGestionar2faOtros',
                'puedeEntregarElementos',
                'puedeEmitirNovedades',
                'puedeVerDetallePersonal',
                'puedeEditarPersonal',
                'puedeVerDetalleGrupos',
                'puedeEditarGrupos',
              ];
              const totalAccionesActivas = ACCION_KEYS_CATALOG.filter((k) =>
                Boolean(rol.acciones?.[k])
              ).length;
              const tienePersonalMod = (rol.modulosPermitidos || []).includes('personal');
              const tieneGruposMod = (rol.modulosPermitidos || []).includes('grupos');

              return (
                <div
                  key={rol.id}
                  className="bg-white rounded-xl border border-slate-200 shadow-xs hover:shadow-md transition-shadow flex flex-col overflow-hidden"
                >
                  {/* Header de Tarjeta */}
                  <div className="p-4 border-b border-slate-100 flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badgeClass}`}>
                          {rol.nombre}
                        </span>
                        {rol.esSistema ? (
                          <span className="text-[10px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded border border-slate-200">
                            Predeterminado
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold bg-blue-50 text-blue-700 px-2 py-0.5 rounded border border-blue-200">
                            Personalizado
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {rol.descripcion || 'Sin descripción asignada.'}
                      </p>
                    </div>

                    <div className="text-right shrink-0">
                      <span className="text-xs font-bold text-slate-800 bg-slate-100 px-2 py-1 rounded-md border border-slate-200 flex items-center gap-1">
                        <Users className="w-3 h-3 text-slate-600" />
                        <span>{usersCount}</span>
                      </span>
                    </div>
                  </div>

                  {/* Cuerpo: Acciones Granulares Especificadas */}
                  <div className="p-4 flex-1 space-y-3 text-xs">
                    <div>
                      <div className="flex items-center justify-between text-[11px] font-bold text-slate-700 mb-1.5">
                        <span className="flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-blue-700" />
                          <span>Acciones Granulares ({totalAccionesActivas}/{ACCION_KEYS_CATALOG.length}):</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeCrear ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeCrear ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3" />}
                          <span>Crear Registros</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeVer ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeVer ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3" />}
                          <span>Visualizar/Consultar</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeModificar ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeModificar ? <Check className="w-3 h-3 text-amber-600" /> : <X className="w-3 h-3" />}
                          <span>Modificar Registros</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeEliminar ? 'bg-rose-50 text-rose-800 border-rose-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeEliminar ? <Check className="w-3 h-3 text-rose-600" /> : <X className="w-3 h-3" />}
                          <span>Eliminar Contenido</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeExportarPdf ? 'bg-blue-50 text-blue-800 border-blue-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeExportarPdf ? <Check className="w-3 h-3 text-blue-600" /> : <X className="w-3 h-3" />}
                          <span>Imprimir / PDF</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeExportarCsv ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeExportarCsv ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3" />}
                          <span>Excel / CSV</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeVerOtrasDelegaciones ? 'bg-blue-50 text-blue-800 border-blue-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeVerOtrasDelegaciones ? <Check className="w-3 h-3 text-blue-600" /> : <X className="w-3 h-3" />}
                          <span>Otras Delegaciones</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeModificarActuacionesCargadas ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeModificarActuacionesCargadas ? <Check className="w-3 h-3 text-amber-600" /> : <X className="w-3 h-3" />}
                          <span>Modif. Actuaciones</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeRecargarOtrasDelegaciones ? 'bg-blue-50 text-blue-800 border-blue-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeRecargarOtrasDelegaciones ? <Check className="w-3 h-3 text-blue-600" /> : <X className="w-3 h-3" />}
                          <span>Recargas Otras Del.</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeResetearContadores ? 'bg-rose-50 text-rose-800 border-rose-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeResetearContadores ? <Check className="w-3 h-3 text-rose-600" /> : <X className="w-3 h-3" />}
                          <span>Contadores Oficiales</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeAdministrarModulos ? 'bg-indigo-50 text-indigo-800 border-indigo-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeAdministrarModulos ? <Check className="w-3 h-3 text-indigo-600" /> : <X className="w-3 h-3" />}
                          <span>Estructura Módulos</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeGestionarUsuarios ? 'bg-purple-50 text-purple-800 border-purple-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeGestionarUsuarios ? <Check className="w-3 h-3 text-purple-600" /> : <X className="w-3 h-3" />}
                          <span>Gestión Usuarios</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeConfirmarFotografias ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeConfirmarFotografias ? <Check className="w-3 h-3 text-amber-600" /> : <X className="w-3 h-3" />}
                          <span>Confirmar Fotos I.O.</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeEmitirNovedades ? 'bg-sky-50 text-sky-800 border-sky-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeEmitirNovedades ? <Check className="w-3 h-3 text-sky-600" /> : <X className="w-3 h-3" />}
                          <span>Emitir Novedades</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeVerDetallePersonal ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                          {rol.acciones.puedeVerDetallePersonal ? <Check className="w-3 h-3 text-emerald-600" /> : <Eye className="w-3 h-3 text-slate-500" />}
                          <span>
                            {rol.acciones.puedeVerDetallePersonal
                              ? 'Personal: Detalles'
                              : tienePersonalMod
                              ? 'Personal: Solo Lista'
                              : 'Personal: Sin Detalle'}
                          </span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeEditarPersonal ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeEditarPersonal ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3" />}
                          <span>Personal: Editar</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeVerDetalleGrupos ? 'bg-teal-50 text-teal-800 border-teal-200 font-semibold' : 'bg-slate-100 text-slate-600 border-slate-300'}`}>
                          {rol.acciones.puedeVerDetalleGrupos ? <Check className="w-3 h-3 text-teal-600" /> : <Eye className="w-3 h-3 text-slate-500" />}
                          <span>
                            {rol.acciones.puedeVerDetalleGrupos
                              ? 'Grupos: Detalles'
                              : tieneGruposMod
                              ? 'Grupos: Solo Lista'
                              : 'Grupos: Sin Detalle'}
                          </span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeEditarGrupos ? 'bg-teal-50 text-teal-800 border-teal-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeEditarGrupos ? <Check className="w-3 h-3 text-teal-600" /> : <X className="w-3 h-3" />}
                          <span>Grupos: Editar</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeCambiarPasswordOtros ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeCambiarPasswordOtros ? <Check className="w-3 h-3 text-amber-600" /> : <X className="w-3 h-3" />}
                          <span>Cambiar Pass Otros</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 ${rol.acciones.puedeGestionar2faOtros ? 'bg-emerald-50 text-emerald-800 border-emerald-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeGestionar2faOtros ? <Check className="w-3 h-3 text-emerald-600" /> : <X className="w-3 h-3" />}
                          <span>Gestionar 2FA Otros</span>
                        </span>

                        <span className={`px-1.5 py-0.5 rounded border flex items-center gap-1 col-span-2 ${rol.acciones.puedeEntregarElementos ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold' : 'bg-slate-50 text-slate-400 border-slate-200 line-through'}`}>
                          {rol.acciones.puedeEntregarElementos ? <Check className="w-3 h-3 text-amber-600" /> : <X className="w-3 h-3" />}
                          <span>Emitir Entrega de Elementos (Logística)</span>
                        </span>
                      </div>
                    </div>

                    {/* Módulos Habilitados */}
                    <div>
                      <span className="text-[11px] font-bold text-slate-700 block mb-1">
                        Módulos Permitidos ({totalModulos}/{MODULOS_DISPONIBLES.length}):
                      </span>
                      <div className="flex flex-wrap gap-1 max-h-16 overflow-y-auto">
                        {(rol.modulosPermitidos || []).map((mId) => {
                          const mod = MODULOS_DISPONIBLES.find((m) => m.id === mId);
                          return (
                            <span
                              key={mId}
                              className="text-[9px] bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200"
                              title={mod?.desc}
                            >
                              {mod ? mod.label : mId}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Footer de Tarjeta con Botones */}
                  <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-[10px] text-slate-400 font-mono">
                      ID: {rol.id}
                    </span>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => handleCloneRol(rol)}
                        className="p-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-200 rounded cursor-pointer transition-colors"
                        title="Duplicar y crear rol derivado"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>

                      <button
                        onClick={() => {
                          setEditingRol(rol);
                          setIsRolModalOpen(true);
                        }}
                        className="px-2.5 py-1 bg-white hover:bg-blue-50 border border-slate-300 hover:border-blue-300 text-slate-700 hover:text-blue-800 font-semibold rounded text-xs cursor-pointer flex items-center gap-1"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Editar</span>
                      </button>

                      <button
                        disabled={rol.esSistema || usersCount > 0}
                        onClick={() => handleDeleteRolAttempt(rol)}
                        className="p-1.5 text-slate-400 hover:text-rose-700 hover:bg-rose-50 disabled:opacity-30 disabled:cursor-not-allowed rounded cursor-pointer transition-colors"
                        title={
                          rol.esSistema
                            ? 'Rol de sistema protegido'
                            : usersCount > 0
                            ? 'Tiene usuarios asignados'
                            : 'Eliminar Rol'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <PaginationBar
              currentPage={rolesPagination.currentPage}
              totalPages={rolesPagination.totalPages}
              pageSize={rolesPagination.pageSize}
              totalItems={rolesPagination.totalItems}
              startIndex={rolesPagination.startIndex}
              endIndex={rolesPagination.endIndex}
              onPageChange={rolesPagination.setCurrentPage}
              onPageSizeChange={rolesPagination.setPageSize}
              itemLabel="roles"
            />
          </div>
        </div>
      )}

      {/* VISTA 3: DELEGACIONES POLICIALES (SOLO SUPERUSUARIO) */}
      {activeSubTab === 'delegaciones' && currentUser.rol === 'superusuario' && onSaveDelegacion && (
        <DelegacionesManager
          delegacionesList={delegacionesList}
          usuariosList={usuariosList}
          currentUser={currentUser}
          activeDelegacionId={activeDelegacionId}
          onSaveDelegacion={onSaveDelegacion}
          onDeleteDelegacion={onDeleteDelegacion}
        />
      )}

      {/* MODAL CREAR / EDITAR USUARIO */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-300 w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in duration-200">
            {/* Header Modal */}
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-blue-800 rounded-xl text-blue-200">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">
                    {editingUser ? `Editar Usuario: @${editingUser.username}` : 'Registrar Nuevo Usuario Institucional'}
                  </h2>
                  <p className="text-xs text-slate-300">
                    Organice cuenta, permisos operativos, módulos habilitados y configuración por solapas.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Solapas / Tabs del Usuario */}
            <div className="bg-slate-50 border-b border-slate-200 px-4 sm:px-6 pt-2 flex items-center gap-1.5 overflow-x-auto shrink-0">
              {[
                { id: 'cuenta' as const, label: '1. Cuenta y Rol', icon: User },
                { id: 'operativos' as const, label: '2. Permisos Operativos', icon: KeyRound },
                { id: 'modulos' as const, label: `3. Módulos (${formModulosPermitidos.length}/${MODULOS_DISPONIBLES.length})`, icon: Layers },
                { id: 'config' as const, label: '4. Configuración y Folios', icon: Shield },
              ].map((tab) => {
                const Icon = tab.icon;
                const active = userModalTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setUserModalTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-2.5 text-xs font-bold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border-blue-700 text-blue-900 bg-white rounded-t-lg'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Formulario */}
            <form onSubmit={handleSaveForm} className="flex flex-col flex-1 min-h-0">
              <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4 text-xs">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-red-800 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {userModalTab === 'cuenta' && (
              <div className="space-y-4">

              {/* Apellido y Nombre & Correo */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Apellido y Nombre *
                  </label>
                  <input
                    type="text"
                    required
                    value={formApellidoYNombre}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormApellidoYNombre(val);
                      if (!editingUser && formAutoGenerarCredenciales) {
                        setCredencialesCopiadas(false);
                        setFormUsername(
                          val.trim()
                            ? generarUsernameDesdeNombre(
                                val,
                                usuariosList.map((u) => u.username)
                              )
                            : ''
                        );
                      }
                    }}
                    placeholder="Ej. Crio. ALVAREZ Marcos"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Correo Institucional *
                  </label>
                  <input
                    type="email"
                    required
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="ejemplo@formosa.gov.ar"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 text-xs focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>
              </div>

              {/* Generación automática de credenciales al crear usuario */}
              {!editingUser && (
                <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formAutoGenerarCredenciales}
                        onChange={(e) => {
                          const checked = e.target.checked;
                          setFormAutoGenerarCredenciales(checked);
                          if (checked) {
                            if (formApellidoYNombre.trim()) {
                              setFormUsername(
                                generarUsernameDesdeNombre(
                                  formApellidoYNombre,
                                  usuariosList.map((u) => u.username)
                                )
                              );
                            }
                            if (!formPassword.trim()) {
                              setFormPassword(generarPasswordSegura(10));
                              setShowPassword(true);
                            }
                          }
                        }}
                        className="w-4 h-4 text-blue-700 rounded border-slate-300 focus:ring-blue-500"
                      />
                      <span className="font-bold text-blue-950 text-xs flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                        <span>Generar usuario y contraseña automáticamente desde Apellido y Nombre</span>
                      </span>
                    </label>

                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setFormUsername(
                            generarUsernameDesdeNombre(
                              formApellidoYNombre,
                              usuariosList.map((u) => u.username)
                            )
                          );
                          setCredencialesCopiadas(false);
                        }}
                        disabled={!formApellidoYNombre.trim()}
                        className="px-2 py-1 bg-white hover:bg-blue-100 disabled:opacity-50 text-blue-900 border border-blue-300 rounded-lg font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Generar usuario</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setFormPassword(generarPasswordSegura(10));
                          setShowPassword(true);
                          setCredencialesCopiadas(false);
                        }}
                        className="px-2 py-1 bg-white hover:bg-blue-100 text-blue-900 border border-blue-300 rounded-lg font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        <KeyRound className="w-3 h-3" />
                        <span>Nueva clave segura</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const text = `Usuario: ${formUsername.trim()}\nContraseña: ${formPassword.trim()}`;
                          if (navigator.clipboard?.writeText) {
                            navigator.clipboard.writeText(text).then(() => {
                              setCredencialesCopiadas(true);
                              setTimeout(() => setCredencialesCopiadas(false), 2500);
                            });
                          }
                        }}
                        disabled={!formUsername.trim() || !formPassword.trim()}
                        className="px-2 py-1 bg-blue-800 hover:bg-blue-900 disabled:opacity-50 text-white rounded-lg font-bold text-[10px] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                      >
                        {credencialesCopiadas ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                        <span>{credencialesCopiadas ? 'Copiado' : 'Copiar credenciales'}</span>
                      </button>
                    </div>
                  </div>
                  <p className="text-[11px] text-blue-900">
                    Al escribir el Apellido y Nombre se sugiere automáticamente el usuario (sin jerarquía ni acentos) y una clave segura aleatoria de 10 caracteres. Puede editarlos manualmente si lo desea.
                  </p>
                </div>
              )}

              {/* Usuario & Contraseña */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Nombre de Usuario (Login) *
                  </label>
                  <input
                    type="text"
                    required
                    value={formUsername}
                    onChange={(e) => {
                      setFormUsername(e.target.value);
                      setCredencialesCopiadas(false);
                    }}
                    placeholder="ej. alvarez.marcos"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-900 text-xs focus:ring-2 focus:ring-blue-600 focus:bg-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block font-semibold text-slate-700">
                      {editingUser ? 'Nueva Contraseña (opcional)' : 'Contraseña *'}
                    </label>
                    {(!editingUser || canChangeOtherPasswords || editingUser.id === currentUser.id) && (
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        className="text-[11px] text-blue-700 hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                        <span>{showPassword ? 'Ocultar' : 'Mostrar'}</span>
                      </button>
                    )}
                  </div>
                  {editingUser && !canChangeOtherPasswords && editingUser.id !== currentUser.id ? (
                    <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-[11px] text-slate-500">
                      Sin permiso para cambiar contraseña de otros usuarios
                    </div>
                  ) : (
                    <>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required={!editingUser}
                        minLength={!editingUser || formPassword.trim().length > 0 ? 8 : undefined}
                        value={formPassword}
                        onChange={(e) => {
                          setFormPassword(e.target.value);
                          setCredencialesCopiadas(false);
                        }}
                        placeholder={
                          editingUser
                            ? 'Dejar vacío para mantener contraseña actual'
                            : 'Mínimo 8 caracteres'
                        }
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-mono text-slate-900 text-xs focus:ring-2 focus:ring-blue-600 focus:bg-white"
                      />
                      {formPassword.length > 0 && (() => {
                        const strength = evaluarFortalezaPassword(formPassword);
                        return (
                          <div className="mt-1.5 space-y-1">
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="text-slate-500">Fortaleza:</span>
                              <span className={`font-bold ${strength.colorClass}`}>{strength.label}</span>
                            </div>
                            <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className={`h-full transition-all duration-300 ${strength.barColor}`}
                                style={{ width: `${(strength.score / 4) * 100}%` }}
                              />
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              </div>

              {/* Delegación & Selector Dinámico de Rol */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100">
                <div>
                  <SearchableSelect
                    label="Delegación a la que Corresponde"
                    required
                    value={formDelegacionId}
                    onChange={(val) => setFormDelegacionId(val || formDelegacionId)}
                    options={delegacionesList.map((d) => ({
                      value: d.id,
                      label: `${d.nombre} (${d.ciudad})`,
                    }))}
                    allowCustom={false}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-slate-700 text-xs">Rol en el Sistema *</span>
                    <span className="text-[10px] text-blue-700 font-normal">Aplica permisos y módulos</span>
                  </div>
                  <SearchableSelect
                    value={formRolId || formRol}
                    onChange={(val) => {
                      if (val) handleSelectRolChange(val);
                    }}
                    options={
                      rolesList.length > 0
                        ? rolesList
                            .filter((r) => currentUser.rol === 'superusuario' || r.nombre !== 'superusuario')
                            .map((r) => ({
                              value: r.id,
                              label: `${r.nombre} ${r.esSistema ? '(Sistema)' : '(Personalizado)'}`,
                            }))
                        : [
                            ...(currentUser.rol === 'superusuario'
                              ? [{ value: 'superusuario', label: 'Superusuario (Acceso irrestricto global)' }]
                              : []),
                            { value: 'Administrador', label: 'Administrador (Gestión y reportes de delegación)' },
                            { value: 'Oficial de Guardia', label: 'Oficial de Guardia (Control de guardia y móviles)' },
                            { value: 'Carga / Editor', label: 'Carga / Editor (Registro y edición operativa)' },
                            { value: 'Operador', label: 'Operador (Carga operativa de guardia)' },
                            { value: 'Solo Lectura (Auditor / Consulta)', label: 'Solo Lectura (Auditor / Consulta)' },
                          ]
                    }
                    allowCustom={false}
                  />
                </div>
              </div>

              {/* Perfil de Acceso a Tipos / Series de Folio */}
              {formRol !== 'superusuario' && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-bold text-slate-800 text-xs">
                      Perfil de Acceso a Tipos / Series de Folio (Control de Folios y Memos)
                    </label>
                    <span className="text-[10px] text-slate-500">
                      Determina qué series puede ver
                    </span>
                  </div>
                  <SearchableSelect
                    value={formPerfilFolio}
                    onChange={(val) => setFormPerfilFolio((val || '') as '' | PerfilAccesoFolio)}
                    options={[
                      {
                        value: '',
                        label: `Automático según Rol (${getPerfilFolioLabel(
                          resolveUserFolioPerfil({ ...currentUser, rol: formRol, perfilFolio: undefined })
                        )})`,
                      },
                      ...PERFILES_ACCESO_FOLIO_INFO.map((p) => ({
                        value: p.id,
                        label: `${p.label} — ${p.desc}`,
                      })),
                    ]}
                    allowCustom={false}
                    size="sm"
                  />
                </div>
              )}

              {/* Banner Informativo de Rol Seleccionado */}
              <div className="p-2.5 bg-blue-50/70 border border-blue-200 rounded-lg text-blue-900 text-[11px] flex items-center justify-between">
                <div className="flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0" />
                  <span>
                    Rol asignado: <strong>{formRol}</strong>. Las acciones y módulos han sido preconfigurados según este perfil institucional.
                  </span>
                </div>
              </div>
              </div>
              )}

              {userModalTab === 'operativos' && (
              <div className="space-y-4">
              {formEsSoloLectura && (
                <div className="p-3 bg-purple-50 border border-purple-300 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-purple-950">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-purple-700 shrink-0" />
                    <span>
                      El modo <strong>Solo Lectura</strong> está activo, por eso las casillas de carga, edición y borrado están bloqueadas.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setFormEsSoloLectura(false);
                      setFormPuedeCrear(true);
                      setFormPuedeModificar(true);
                    }}
                    className="px-3 py-1.5 bg-purple-700 hover:bg-purple-800 text-white rounded-lg font-bold text-[11px] cursor-pointer shrink-0"
                  >
                    Habilitar edición ahora
                  </button>
                </div>
              )}

              {/* Permisos Granulares y Estado */}
              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-blue-600" />
                    Permisos Operativos y de Carga
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                    <button
                      type="button"
                      onClick={() => {
                        setFormEsSoloLectura(false);
                        setFormPuedeCrear(true);
                        setFormPuedeModificar(false);
                        setFormPuedeEliminar(false);
                      }}
                      className={`px-2 py-1 rounded border font-bold cursor-pointer transition-colors ${
                        !formEsSoloLectura && formPuedeCrear && !formPuedeModificar && !formPuedeEliminar
                          ? 'bg-cyan-700 text-white border-cyan-700'
                          : 'bg-white text-cyan-800 border-cyan-300 hover:bg-cyan-50'
                      }`}
                    >
                      Solo Cargar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormEsSoloLectura(false);
                        setFormPuedeCrear(true);
                        setFormPuedeModificar(true);
                        setFormPuedeEliminar(false);
                      }}
                      className={`px-2 py-1 rounded border font-bold cursor-pointer transition-colors ${
                        !formEsSoloLectura && formPuedeCrear && formPuedeModificar && !formPuedeEliminar
                          ? 'bg-amber-600 text-white border-amber-600'
                          : 'bg-white text-amber-800 border-amber-300 hover:bg-amber-50'
                      }`}
                    >
                      Cargar + Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormEsSoloLectura(false);
                        setFormPuedeCrear(true);
                        setFormPuedeModificar(true);
                        setFormPuedeEliminar(true);
                      }}
                      className={`px-2 py-1 rounded border font-bold cursor-pointer transition-colors ${
                        !formEsSoloLectura && formPuedeCrear && formPuedeModificar && formPuedeEliminar
                          ? 'bg-emerald-700 text-white border-emerald-700'
                          : 'bg-white text-emerald-800 border-emerald-300 hover:bg-emerald-50'
                      }`}
                    >
                      Cargar + Editar + Eliminar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFormEsSoloLectura(true);
                        setFormPuedeCrear(false);
                        setFormPuedeModificar(false);
                        setFormPuedeEliminar(false);
                      }}
                      className={`px-2 py-1 rounded border font-bold cursor-pointer transition-colors ${
                        formEsSoloLectura
                          ? 'bg-purple-700 text-white border-purple-700'
                          : 'bg-white text-purple-800 border-purple-300 hover:bg-purple-50'
                      }`}
                    >
                      Solo Lectura
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={formPuedeCrear}
                      disabled={formEsSoloLectura}
                      onChange={(e) => setFormPuedeCrear(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">¿Permitir Cargar / Crear?</span>
                      <span className="text-[11px] text-slate-500">
                        Habilita la inserción de nuevos registros en módulos autorizados
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={formPuedeModificar}
                      disabled={formEsSoloLectura}
                      onChange={(e) => setFormPuedeModificar(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-amber-600 rounded border-slate-300 focus:ring-amber-500"
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">¿Permitir Editar / Modificar?</span>
                      <span className="text-[11px] text-slate-500">
                        Permite actualizar o corregir registros ya guardados
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={formPuedeEliminar}
                      disabled={formEsSoloLectura}
                      onChange={(e) => setFormPuedeEliminar(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-rose-600 rounded border-slate-300 focus:ring-rose-500"
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">¿Permitir Eliminar Contenido?</span>
                      <span className="text-[11px] text-slate-500">
                        Habilita borrar expedientes, intervenciones o registros
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="checkbox"
                      checked={formEsSoloLectura}
                      onChange={(e) => {
                        const val = e.target.checked;
                        setFormEsSoloLectura(val);
                        if (val) {
                          setFormPuedeCrear(false);
                          setFormPuedeModificar(false);
                          setFormPuedeEliminar(false);
                        }
                      }}
                      className="w-4 h-4 mt-0.5 text-purple-600 rounded border-slate-300 focus:ring-purple-500"
                    />
                    <div>
                      <span className="font-bold text-purple-900 block">Modo Solo Lectura (Auditor)</span>
                      <span className="text-[11px] text-purple-700">
                        Inhabilita creación, edición y borrado de cualquier registro
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2.5 p-2 bg-white rounded-lg border border-slate-200 cursor-pointer hover:bg-slate-50 sm:col-span-2">
                    <input
                      type="checkbox"
                      checked={formActivo}
                      onChange={(e) => setFormActivo(e.target.checked)}
                      className="w-4 h-4 mt-0.5 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                    />
                    <div>
                      <span className="font-bold text-slate-800 block">Usuario Activo en el Sistema</span>
                      <span className="text-[11px] text-slate-500">
                        Habilita el inicio de sesión y autenticación en la plataforma
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Permiso para ver datos de otras Delegaciones */}
              <div className="p-3.5 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formPuedeVerOtras}
                    onChange={(e) => setFormPuedeVerOtras(e.target.checked)}
                    className="w-4 h-4 text-blue-800 rounded border-slate-300 focus:ring-blue-500"
                  />
                  <div>
                    <span className="font-bold text-blue-950 block">
                      ¿Permitir visualizar datos de otras Delegaciones?
                    </span>
                    <span className="text-[11px] text-blue-800">
                      Habilita el selector de delegación en la barra superior bajo la fecha y hora
                    </span>
                  </div>
                </label>

                {formPuedeVerOtras && (
                  <div className="pt-2 border-t border-blue-200 space-y-1.5 animate-in fade-in">
                    <span className="font-bold text-[11px] text-slate-700 block">
                      Seleccione las Delegaciones autorizadas:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                      {delegacionesList.map((d) => {
                        const isChecked = formDelegacionesPermitidas.includes(d.id);
                        return (
                          <label
                            key={d.id}
                            className={`p-2 rounded-lg border flex items-center gap-2 cursor-pointer text-xs ${
                              isChecked
                                ? 'bg-blue-100/70 border-blue-400 text-blue-950 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleDelegacionPermitida(d.id)}
                              className="w-3.5 h-3.5 text-blue-600 rounded"
                            />
                            <span className="truncate">{d.ciudad} • {d.siglas}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Permiso Especial: Modificar Actuaciones e Intervenciones ya Cargadas */}
              <div className="p-3.5 bg-amber-50/80 border border-amber-300 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeModificarActuaciones}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeModificarActuaciones(e.target.checked)}
                    className="w-4 h-4 text-amber-700 rounded border-slate-300 focus:ring-amber-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-amber-950 block text-xs flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 text-amber-700" />
                      <span>¿Permitir modificar actuaciones e intervenciones ya cargadas?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-amber-900 block mt-0.5 leading-relaxed">
                      Por protocolo pericial, las actuaciones asentadas en <strong>Parte de Novedades</strong>, <strong>Inspecciones Oculares</strong> e <strong>Intervenciones</strong> quedan bloqueadas contra modificación una vez guardadas, salvo que el usuario cuente con este permiso explícito.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Administrar Estructura de Módulos */}
              <div className="p-3.5 bg-indigo-50/80 border border-indigo-200 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeAdministrarModulos}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeAdministrarModulos(e.target.checked)}
                    className="w-4 h-4 text-indigo-700 rounded border-slate-300 focus:ring-indigo-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-indigo-950 block text-xs flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-700" />
                      <span>¿Permitir administrar estructura de módulos y menú?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-indigo-900 block mt-0.5 leading-relaxed">
                      Autoriza a este usuario a gestionar el menú de módulos operativos: <strong>ordenar su jerarquía</strong> y <strong>configurarlos como submódulos</strong>.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Contadores y Numeradores Oficiales */}
              <div className="p-3.5 bg-rose-50/80 border border-rose-200 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeResetearContadores}
                    disabled={formRol === 'superusuario' || formEsSoloLectura}
                    onChange={(e) => setFormPuedeResetearContadores(e.target.checked)}
                    className="w-4 h-4 text-rose-700 rounded border-slate-300 focus:ring-rose-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-rose-950 block text-xs flex items-center gap-1.5">
                      <RotateCcw className="w-3.5 h-3.5 text-rose-700" />
                      <span>¿Permitir ver, ajustar y resetear contadores oficiales?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-rose-900 block mt-0.5 leading-relaxed">
                      Habilita el botón <strong># CONTADOR</strong> y el panel de contadores anuales de <strong>Criminalística (LC)</strong>, <strong>Seguridad Vial</strong> e <strong>Inspecciones Oculares (I.O.)</strong>. Si permanece desmarcado, los contadores no serán visibles ni utilizables para este usuario.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Recargar Personal en Otras Delegaciones */}
              <div className="p-3.5 bg-blue-50/80 border border-blue-200 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeRecargarOtrasDelegaciones}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeRecargarOtrasDelegaciones(e.target.checked)}
                    className="w-4 h-4 text-blue-700 rounded border-slate-300 focus:ring-blue-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-blue-950 block text-xs flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-blue-700" />
                      <span>¿Permitir realizar recargos de servicio a otras delegaciones?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-blue-900 block mt-0.5 leading-relaxed">
                      Habilita al usuario a seleccionar una delegación distinta a la propia al momento de programar un <strong>Recargo de Servicio</strong>.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Confirmar y Validar Fotografías de Inspecciones Oculares */}
              <div className="p-3.5 bg-amber-50/80 border border-amber-300 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeConfirmarFotografias}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeConfirmarFotografias(e.target.checked)}
                    className="w-4 h-4 text-amber-700 rounded border-slate-300 focus:ring-amber-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-amber-950 block text-xs flex items-center gap-1.5">
                      <FileCheck2 className="w-3.5 h-3.5 text-amber-700" />
                      <span>¿Permitir confirmar y validar cantidad de fotografías de Inspecciones Oculares (I.O.)?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-amber-900 block mt-0.5 leading-relaxed">
                      Autoriza al usuario a hacer clic sobre el estado de fotografías de una I.O. para otorgar <strong>conformidad fotográfica oficial</strong> y validar las tomas fotográficas registradas por el perito / fotógrafo.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Cambiar Contraseñas de Otros Usuarios */}
              <div className="p-3.5 bg-amber-50/60 border border-amber-200 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeCambiarPasswordOtros}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeCambiarPasswordOtros(e.target.checked)}
                    className="w-4 h-4 text-amber-700 rounded border-slate-300 focus:ring-amber-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-amber-950 block text-xs flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-amber-700" />
                      <span>¿Permitir cambiar contraseñas de otros usuarios?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-amber-900 block mt-0.5 leading-relaxed">
                      Habilita al usuario a restablecer o cambiar la contraseña de acceso de cuentas pertenecientes a sus delegaciones autorizadas (nunca de un Superusuario).
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Activar o Desactivar 2FA de Otros Usuarios */}
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-1.5 shadow-2xs">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formRol === 'superusuario' ? true : formPuedeGestionar2faOtros}
                    disabled={formRol === 'superusuario'}
                    onChange={(e) => setFormPuedeGestionar2faOtros(e.target.checked)}
                    className="w-4 h-4 text-emerald-700 rounded border-slate-300 focus:ring-emerald-500 mt-0.5"
                  />
                  <div>
                    <span className="font-bold text-emerald-950 block text-xs flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-emerald-700" />
                      <span>¿Permitir activar o desactivar Google Authenticator (2FA) de otros usuarios?</span>
                      {formRol === 'superusuario' && (
                        <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                          Automático (Superusuario)
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] text-emerald-900 block mt-0.5 leading-relaxed">
                      Autoriza a vincular (generar QR y códigos de respaldo) o desactivar la autenticación en 2 pasos de otros usuarios dentro de sus delegaciones autorizadas.
                    </span>
                  </div>
                </label>
              </div>

              {/* Permiso Especial: Emitir Entregas de Elementos */}
              {(() => {
                const selectedDel = delegacionesList.find((d) => d.id === formDelegacionId);
                const esDirGeneral = esDelegacionDireccionGeneral(selectedDel, formDelegacionId);
                return (
                  <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl space-y-1.5 shadow-2xs">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formRol === 'superusuario' ? true : formPuedeEntregarElementos}
                        disabled={formRol === 'superusuario'}
                        onChange={(e) => setFormPuedeEntregarElementos(e.target.checked)}
                        className="w-4 h-4 text-amber-700 rounded border-slate-300 focus:ring-amber-500 mt-0.5"
                      />
                      <div>
                        <span className="font-bold text-amber-950 block text-xs flex flex-wrap items-center gap-1.5">
                          <PackagePlus className="w-3.5 h-3.5 text-amber-700" />
                          <span>¿Permitir emitir Entregas de Elementos (Logística)?</span>
                          {formRol === 'superusuario' && (
                            <span className="text-[10px] text-purple-700 font-bold bg-purple-100 px-1.5 py-0.2 rounded border border-purple-200">
                              Automático (Superusuario)
                            </span>
                          )}
                          {formRol !== 'superusuario' && esDirGeneral && (
                            <span className="text-[10px] text-amber-900 font-bold bg-amber-100 px-1.5 py-0.2 rounded border border-amber-300">
                              Habilitado por defecto (Dirección General)
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-amber-900 block mt-0.5 leading-relaxed">
                          Por defecto, únicamente la <strong>Dirección General</strong> emite entregas de insumos (guantes, alcohol, CD/DVD, etc.) a Delegaciones u Oficinas internas. Marque esta casilla si desea autorizar excepcionalmente a este usuario a registrar o modificar entregas.
                        </span>
                      </div>
                    </label>
                  </div>
                );
              })()}

              {/* Permiso Especial: Emitir Novedades y Gestionar Usuarios */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 bg-sky-50/70 border border-sky-200 rounded-xl space-y-1 shadow-2xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formEsSoloLectura ? false : formPuedeEmitirNovedades}
                      disabled={formRol === 'superusuario' || formEsSoloLectura}
                      onChange={(e) => setFormPuedeEmitirNovedades(e.target.checked)}
                      className="w-4 h-4 text-sky-700 rounded border-slate-300 focus:ring-sky-500 mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-sky-950 block text-xs flex items-center gap-1">
                        <Bell className="w-3.5 h-3.5 text-sky-700" />
                        <span>¿Permitir emitir Novedades?</span>
                      </span>
                      <span className="text-[10px] text-sky-900 block mt-0.5 leading-relaxed">
                        Habilita redactar y enviar avisos o novedades hacia otras dependencias.
                      </span>
                    </div>
                  </label>
                </div>

                <div className="p-3.5 bg-purple-50/70 border border-purple-200 rounded-xl space-y-1 shadow-2xs">
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formEsSoloLectura ? false : formPuedeGestionarUsuarios}
                      disabled={formRol === 'superusuario' || formEsSoloLectura}
                      onChange={(e) => setFormPuedeGestionarUsuarios(e.target.checked)}
                      className="w-4 h-4 text-purple-700 rounded border-slate-300 focus:ring-purple-500 mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-purple-950 block text-xs flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-purple-700" />
                        <span>¿Permitir gestionar Usuarios y Roles?</span>
                      </span>
                      <span className="text-[10px] text-purple-900 block mt-0.5 leading-relaxed">
                        Autoriza administrar cuentas de usuario y perfiles institucionales.
                      </span>
                    </div>
                  </label>
                </div>
              </div>

              {/* Permisos Granulares para Nómina de Personal y Grupos de Guardia */}
              <div className="p-3.5 bg-emerald-50/70 border border-emerald-200 rounded-xl space-y-2.5 shadow-2xs">
                <div>
                  <span className="font-bold text-emerald-950 text-xs flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-emerald-700" />
                    <span>Nómina de Personal y Grupos de Guardia (Modo Solo Lista vs. Detalle/Edición)</span>
                  </span>
                  <span className="text-[11px] text-emerald-900 block mt-0.5 leading-relaxed">
                    Si el usuario tiene habilitado el módulo <strong>Personal Policial</strong> o <strong>Grupos de Guardia</strong> pero estas opciones permanecen desmarcadas, únicamente verá una lista básica sin legajos, DNI, armamento ni opciones de edición.
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="flex items-start gap-2 p-2.5 bg-white rounded-lg border border-emerald-200 cursor-pointer hover:border-emerald-400">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formPuedeVerDetallePersonal}
                      disabled={formRol === 'superusuario'}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormPuedeVerDetallePersonal(checked);
                        if (!checked) setFormPuedeEditarPersonal(false);
                      }}
                      className="w-4 h-4 text-emerald-700 rounded mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-emerald-950 block text-xs">
                        Personal: Ver Detalles y Legajos
                      </span>
                      <span className="text-[10px] text-slate-600 block leading-tight">
                        Ver DNI, armamento, chalecos, licencias, cumpleaños y reportes PDF.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2 p-2.5 bg-white rounded-lg border border-emerald-200 cursor-pointer hover:border-emerald-400">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formEsSoloLectura ? false : formPuedeEditarPersonal}
                      disabled={formRol === 'superusuario' || formEsSoloLectura}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormPuedeEditarPersonal(checked);
                        if (checked) setFormPuedeVerDetallePersonal(true);
                      }}
                      className="w-4 h-4 text-emerald-700 rounded mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-emerald-950 block text-xs">
                        Personal: Cargar, Editar y Trasladar
                      </span>
                      <span className="text-[10px] text-slate-600 block leading-tight">
                        Crear, modificar, trasladar de delegación y eliminar efectivos.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2 p-2.5 bg-white rounded-lg border border-teal-200 cursor-pointer hover:border-teal-400">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formPuedeVerDetalleGrupos}
                      disabled={formRol === 'superusuario'}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormPuedeVerDetalleGrupos(checked);
                        if (!checked) setFormPuedeEditarGrupos(false);
                      }}
                      className="w-4 h-4 text-teal-700 rounded mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-teal-950 block text-xs">
                        Grupos: Ver Detalles y Nómina PDF
                      </span>
                      <span className="text-[10px] text-slate-600 block leading-tight">
                        Ver tarjetas detalladas, DNI de integrantes, estadísticas y PDF.
                      </span>
                    </div>
                  </label>

                  <label className="flex items-start gap-2 p-2.5 bg-white rounded-lg border border-teal-200 cursor-pointer hover:border-teal-400">
                    <input
                      type="checkbox"
                      checked={formRol === 'superusuario' ? true : formEsSoloLectura ? false : formPuedeEditarGrupos}
                      disabled={formRol === 'superusuario' || formEsSoloLectura}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormPuedeEditarGrupos(checked);
                        if (checked) setFormPuedeVerDetalleGrupos(true);
                      }}
                      className="w-4 h-4 text-teal-700 rounded mt-0.5"
                    />
                    <div>
                      <span className="font-bold text-teal-950 block text-xs">
                        Grupos: Crear, Editar y Gestionar
                      </span>
                      <span className="text-[10px] text-slate-600 block leading-tight">
                        Crear grupos, asignar o quitar efectivos y eliminar grupos.
                      </span>
                    </div>
                  </label>
                </div>
              </div>
              </div>
              )}

              {/* Módulos Permitidos agrupados por Carpeta */}
              {userModalTab === 'modulos' && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-bold text-slate-900 block">
                      Módulos Permitidos en el Sistema * ({formModulosPermitidos.length}/{MODULOS_DISPONIBLES.length})
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Organizados por acceso directo y carpetas. Si un usuario no tiene módulos de una carpeta, esa carpeta no se le mostrará.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSelectAllModulos}
                    className="text-blue-700 hover:underline font-bold text-xs cursor-pointer"
                  >
                    {formModulosPermitidos.length === MODULOS_DISPONIBLES.length
                      ? 'Deseleccionar todos'
                      : 'Seleccionar todos'}
                  </button>
                </div>

                <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                  {buildModulosAgrupadosParaSelector(config?.estructuraModulos).map((grupo) => {
                    const modIds = grupo.modulos.map((m) => m.id);
                    const selectedCount = modIds.filter((id) =>
                      formModulosPermitidos.includes(id)
                    ).length;
                    const allGroupSelected = selectedCount === modIds.length;
                    const tonal = getTonalidadStyle(grupo.colorTonalidad);

                    return (
                      <div
                        key={grupo.id}
                        className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs"
                      >
                        <div className="px-3 py-1.5 bg-slate-100/80 border-b border-slate-200 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-2.5 h-2.5 rounded-full shrink-0 ${tonal.swatchBg}`}
                            />
                            {grupo.esCarpeta && (
                              <Folder className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                            )}
                            <span className="font-bold text-[11px] text-slate-800 truncate">
                              {grupo.label}
                            </span>
                            <span className="text-[10px] font-mono font-bold text-slate-500">
                              ({selectedCount}/{modIds.length})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => toggleGrupoModulos(modIds)}
                            className="text-[10px] font-bold text-blue-700 hover:underline cursor-pointer shrink-0"
                          >
                            {allGroupSelected ? 'Quitar grupo' : 'Marcar grupo'}
                          </button>
                        </div>
                        <div className="p-2 grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {grupo.modulos.map((m) => {
                            const isChecked = formModulosPermitidos.includes(m.id);
                            return (
                              <label
                                key={m.id}
                                className={`p-2 rounded-lg border flex items-start gap-2 cursor-pointer transition-all ${
                                  isChecked
                                    ? 'bg-blue-50 border-blue-400 text-blue-950'
                                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={isChecked}
                                  onChange={() => toggleModulo(m.id)}
                                  className="w-4 h-4 text-blue-600 rounded mt-0.5"
                                />
                                <div className="truncate">
                                  <span className="font-bold text-xs block">{m.label}</span>
                                  <span className="text-[10px] text-slate-500 block truncate">
                                    {m.desc}
                                  </span>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              )}

              {/* Solapa 4: Configuración y Folios */}
              {userModalTab === 'config' && (
              <div className="space-y-4">
              {formRol === 'superusuario' ? (
                <div className="p-4 bg-purple-50 border border-purple-200 rounded-xl text-purple-950 text-xs">
                  El rol <strong>Superusuario</strong> tiene acceso completo a todas las secciones de Configuración y a todos los tipos/series de Control de Folios.
                </div>
              ) : (
                <>
                  {/* Secciones Permitidas dentro de Configuración */}
                  {!formModulosPermitidos.includes('config') ? (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="font-bold text-slate-900 text-xs block">
                          El módulo Configuración no está habilitado para este usuario
                        </span>
                        <span className="text-[11px] text-slate-600">
                          Habilítelo para elegir qué pestañas podrá ver dentro de Configuración (Respaldos, Importar Excel/Word, Catálogos, etc.).
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setFormModulosPermitidos((prev) =>
                            prev.includes('config') ? prev : [...prev, 'config']
                          )
                        }
                        className="px-3.5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg text-xs font-bold cursor-pointer shrink-0"
                      >
                        Habilitar Configuración
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                            <Shield className="w-3.5 h-3.5 text-blue-800" />
                            <span>Opciones Visibles en Configuración</span>
                          </span>
                          <span className="text-[11px] text-slate-600 block mt-0.5">
                            Haga clic en cualquier opción para activarla o desactivarla libremente.
                          </span>
                        </div>
                        <div className="flex items-center gap-2 text-[11px]">
                          <button
                            type="button"
                            onClick={() =>
                              setFormConfigSeccionesPermitidas(
                                CONFIG_SECCIONES_CATALOGO.filter(
                                  (sec) => !sec.requiresSuperusuario
                                ).map((sec) => sec.id)
                              )
                            }
                            className="text-blue-700 hover:underline font-bold cursor-pointer"
                          >
                            Marcar todas
                          </button>
                          <span className="text-slate-300">•</span>
                          <button
                            type="button"
                            onClick={() => {
                              if (formConfigSeccionesPermitidas === undefined) {
                                const defaults = getDefaultConfigSectionsForUser({
                                  rol: formRol,
                                  esSoloLectura: formEsSoloLectura,
                                  puedeEliminar: formPuedeEliminar,
                                  puedeAdministrarModulos: formPuedeAdministrarModulos,
                                  puedeResetearContadores: formPuedeResetearContadores,
                                });
                                setFormConfigSeccionesPermitidas(defaults);
                              } else {
                                setFormConfigSeccionesPermitidas(undefined);
                              }
                            }}
                            className="text-slate-600 hover:underline font-semibold cursor-pointer"
                          >
                            {formConfigSeccionesPermitidas === undefined
                              ? 'Modo automático (clic para fijar)'
                              : 'Volver a automático por Rol'}
                          </button>
                        </div>
                      </div>

                      {(() => {
                        const isCustom = formConfigSeccionesPermitidas !== undefined;
                        const activeList = isCustom
                          ? formConfigSeccionesPermitidas
                          : getDefaultConfigSectionsForUser({
                              rol: formRol,
                              esSoloLectura: formEsSoloLectura,
                              puedeEliminar: formPuedeEliminar,
                              puedeAdministrarModulos: formPuedeAdministrarModulos,
                              puedeResetearContadores: formPuedeResetearContadores,
                            });
                        return (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                            {CONFIG_SECCIONES_CATALOGO.filter((sec) => !sec.requiresSuperusuario).map(
                              (sec) => {
                                const checked = activeList.includes(sec.id);
                                return (
                                  <label
                                    key={sec.id}
                                    className={`p-2.5 rounded-lg border flex items-start gap-2.5 cursor-pointer text-xs transition-colors ${
                                      checked
                                        ? 'bg-blue-50/70 border-blue-400 text-blue-950 font-semibold'
                                        : 'bg-white border-slate-200 text-slate-800 hover:border-blue-300'
                                    }`}
                                  >
                                    <input
                                      type="checkbox"
                                      checked={checked}
                                      onChange={() => {
                                        const base = isCustom
                                          ? [...formConfigSeccionesPermitidas!]
                                          : [...activeList];
                                        const isEnabling = !base.includes(sec.id);
                                        const next = isEnabling
                                          ? [...base, sec.id]
                                          : base.filter((x) => x !== sec.id);
                                        setFormConfigSeccionesPermitidas(next);
                                        if (sec.id === 'numeradores' && isEnabling) {
                                          setFormPuedeResetearContadores(true);
                                        }
                                      }}
                                      className="w-4 h-4 text-blue-700 rounded mt-0.5 shrink-0"
                                    />
                                    <div className="min-w-0">
                                      <span className="block truncate">{sec.tabLabel}</span>
                                      <span className="text-[10px] font-normal text-slate-600 block truncate">
                                        {sec.shortDesc}
                                      </span>
                                    </div>
                                  </label>
                                );
                              }
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  )}

                  {/* Visibilidad de Tipos y Series de Control de Folios en Memos y Notas */}
                  <div className="p-4 bg-cyan-50/60 border border-cyan-200 rounded-xl space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-cyan-950 text-xs flex items-center gap-1.5">
                          <EyeOff className="w-3.5 h-3.5 text-cyan-800" />
                          <span>Memos y Notas: Ocultar Tipos / Series de Control de Folios</span>
                        </span>
                        <span className="text-[11px] text-cyan-900 block mt-0.5">
                          Si un tipo figura restringido por perfil, cambie el perfil de folio aquí arriba para habilitarlo.
                        </span>
                      </div>
                      <span className="text-[10px] font-mono font-bold text-cyan-900 bg-cyan-100 px-2 py-0.5 rounded">
                        {formTiposMemosOcultos.length} oculto(s)
                      </span>
                    </div>

                    <div className="max-w-md">
                      <SearchableSelect
                        value={formPerfilFolio}
                        onChange={(val) => setFormPerfilFolio((val || '') as '' | PerfilAccesoFolio)}
                        options={[
                          {
                            value: '',
                            label: `Perfil automático (${getPerfilFolioLabel(
                              resolveUserFolioPerfil({ ...currentUser, rol: formRol, perfilFolio: undefined })
                            )})`,
                          },
                          ...PERFILES_ACCESO_FOLIO_INFO.map((p) => ({
                            value: p.id,
                            label: `${p.label} — ${p.desc}`,
                          })),
                        ]}
                        allowCustom={false}
                        size="sm"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-56 overflow-y-auto pt-1">
                      {buildUnifiedTiposMemosOptions(
                        config || DEFAULT_CONFIG,
                        seriesNumerarioList
                      ).map((opt) => {
                        const simUser: UsuarioSistema = {
                          ...currentUser,
                          rol: formRol,
                          perfilFolio: formPerfilFolio || undefined,
                          tiposMemosOcultos: formTiposMemosOcultos,
                        };
                        const effectivePerfil = resolveUserFolioPerfil(simUser);
                        const hiddenByProfile = !opt.perfilesVisibles.includes(effectivePerfil);
                        const isHidden = isTipoMemoHiddenForUser(
                          opt,
                          simUser,
                          undefined,
                          seriesNumerarioList,
                          config || DEFAULT_CONFIG
                        );
                        return (
                          <label
                            key={opt.key}
                            className={`p-2 rounded-lg border flex items-center justify-between gap-2 text-[11px] ${
                              hiddenByProfile
                                ? 'bg-amber-50 border-amber-300 text-amber-950 font-semibold cursor-not-allowed'
                                : isHidden
                                ? 'bg-red-50 border-red-300 text-red-950 font-bold cursor-pointer'
                                : 'bg-white border-slate-200 text-slate-800 cursor-pointer hover:border-cyan-400'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={isHidden}
                                disabled={hiddenByProfile}
                                onChange={() => {
                                  setFormTiposMemosOcultos((prev) => {
                                    if (isHidden) {
                                      return prev.filter(
                                        (h) =>
                                          h !== opt.key &&
                                          h !== opt.serieFolioId &&
                                          h !== `serie:${opt.serieFolioId}` &&
                                          normalizeTipoKey(h) !== normalizeTipoKey(opt.nombre) &&
                                          normalizeTipoKey(h) !== `tipo:${normalizeTipoKey(opt.nombre)}`
                                      );
                                    }
                                    return [...prev, opt.key];
                                  });
                                }}
                                className="w-3.5 h-3.5 accent-red-600 shrink-0"
                              />
                              <span className="truncate">{opt.nombre}</span>
                            </div>
                            <span className="text-[9px] text-slate-500 shrink-0">
                              {hiddenByProfile
                                ? `Perfil: ${getPerfilFolioLabel(effectivePerfil)}`
                                : opt.esDeControlFolios
                                ? 'Folio'
                                : 'Tipo'}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
              </div>
              )}
              </div>

              {/* Footer Modal */}
              <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-2.5 shrink-0">
                <div className="flex items-center gap-1.5">
                  {userModalTab !== 'cuenta' && (
                    <button
                      type="button"
                      onClick={() => {
                        const order: Array<'cuenta' | 'operativos' | 'modulos' | 'config'> = [
                          'cuenta',
                          'operativos',
                          'modulos',
                          'config',
                        ];
                        const idx = order.indexOf(userModalTab);
                        if (idx > 0) setUserModalTab(order[idx - 1]);
                      }}
                      className="px-3 py-2 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-lg font-semibold text-xs cursor-pointer"
                    >
                      Anterior
                    </button>
                  )}
                  {userModalTab !== 'config' && (
                    <button
                      type="button"
                      onClick={() => {
                        const order: Array<'cuenta' | 'operativos' | 'modulos' | 'config'> = [
                          'cuenta',
                          'operativos',
                          'modulos',
                          'config',
                        ];
                        const idx = order.indexOf(userModalTab);
                        if (idx < order.length - 1) setUserModalTab(order[idx + 1]);
                      }}
                      className="px-3 py-2 border border-blue-300 bg-blue-50 text-blue-800 hover:bg-blue-100 rounded-lg font-bold text-xs cursor-pointer"
                    >
                      Siguiente solapa
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 rounded-lg font-semibold text-xs cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-blue-900 hover:bg-blue-800 text-white rounded-lg font-bold text-xs shadow-xs cursor-pointer"
                  >
                    {editingUser ? 'Guardar Cambios' : 'Crear Usuario'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR / EDITAR ROL */}
      <RolModal
        isOpen={isRolModalOpen}
        onClose={() => setIsRolModalOpen(false)}
        rolToEdit={editingRol}
        config={config}
        assignedUsersCount={editingRol ? getUsuariosCountByRol(editingRol) : 0}
        onSaveRol={(rol, syncAssignedUsers) => {
          if (onSaveRol) {
            onSaveRol(rol, syncAssignedUsers);
          }
        }}
      />

      {/* MODAL CONFIRMAR ELIMINACIÓN DE USUARIO */}
      <ConfirmModal
        isOpen={deleteConfirmUser.isOpen}
        title="Eliminar Usuario"
        message={`¿Confirma eliminar definitivamente al usuario @${deleteConfirmUser.user?.username || ''} (${deleteConfirmUser.user?.apellidoYNombre || ''})?`}
        confirmLabel="Eliminar Usuario"
        isDestructive={true}
        onConfirm={() => {
          if (deleteConfirmUser.user) {
            onDeleteUsuario(deleteConfirmUser.user.id);
          }
        }}
        onClose={() => setDeleteConfirmUser({ isOpen: false, user: null })}
      />

      {/* MODAL CONFIRMAR ELIMINACIÓN DE ROL */}
      <ConfirmModal
        isOpen={deleteConfirmRol.isOpen}
        title="Eliminar Rol Institucional"
        message={`¿Confirma eliminar definitivamente el rol "${deleteConfirmRol.rol?.nombre || ''}"? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar Rol"
        isDestructive={true}
        onConfirm={() => {
          if (deleteConfirmRol.rol && onDeleteRol) {
            onDeleteRol(deleteConfirmRol.rol.id);
          }
        }}
        onClose={() => setDeleteConfirmRol({ isOpen: false, rol: null })}
      />

      {/* MODAL CONFIRMAR RESTABLECIMIENTO 2FA */}
      <ConfirmModal
        isOpen={reset2faConfirmUser.isOpen}
        title="Restablecer Google Authenticator (2FA)"
        message={`¿Confirma desactivar Google Authenticator (2FA) y revocar todos los dispositivos de confianza de @${reset2faConfirmUser.user?.username || ''} (${reset2faConfirmUser.user?.apellidoYNombre || ''})? Úselo solo si el usuario extravió su teléfono y no tiene códigos de respaldo.`}
        confirmLabel="Restablecer 2FA"
        isDestructive={true}
        onConfirm={() => {
          if (reset2faConfirmUser.user && onAdminReset2fa) {
            onAdminReset2fa(reset2faConfirmUser.user.id);
          }
        }}
        onClose={() => setReset2faConfirmUser({ isOpen: false, user: null })}
      />

      {/* MODAL CAMBIAR CONTRASEÑA DE OTRO USUARIO */}
      {passwordTargetUser && (
        <AdminChangePasswordModal
          targetUser={passwordTargetUser}
          onUserUpdated={(updated) => {
            if (onUserUpdated) onUserUpdated(updated);
            setBannerMsg({
              text: `Contraseña actualizada correctamente para @${updated.username}.`,
              isError: false,
            });
          }}
          onClose={() => setPasswordTargetUser(null)}
        />
      )}

      {/* MODAL ACTIVAR / DESACTIVAR 2FA DE OTRO USUARIO */}
      {twoFactorTargetUser && (
        <AdminUser2faModal
          targetUser={
            usuariosList.find((u) => u.id === twoFactorTargetUser.id) || twoFactorTargetUser
          }
          onUserUpdated={(updated) => {
            if (onUserUpdated) onUserUpdated(updated);
            setTwoFactorTargetUser(updated);
          }}
          onClose={() => setTwoFactorTargetUser(null)}
        />
      )}
    </div>
  );
};
