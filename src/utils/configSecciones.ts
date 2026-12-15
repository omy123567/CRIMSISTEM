import { UsuarioSistema } from '../types/police';

export type ConfigSectionId =
  | 'backup'
  | 'periodo'
  | 'delegaciones'
  | 'membrete'
  | 'catalogos'
  | 'numeradores'
  | 'estructura'
  | 'moviles';

export interface ConfigSeccionMeta {
  id: ConfigSectionId;
  tabLabel: string;
  title: string;
  shortDesc: string;
  tone?: 'default' | 'danger';
  requiresSuperusuario?: boolean;
}

export const CONFIG_SECCIONES_CATALOGO: ConfigSeccionMeta[] = [
  {
    id: 'backup',
    tabLabel: 'Base de Datos & Backup',
    title: 'Estado de la Base de Datos & Centro Avanzado de Backup / Exportación',
    shortDesc: 'Contadores, respaldos SHA-256, cifrado AES-256, planillas CSV y restauración',
  },
  {
    id: 'periodo',
    tabLabel: 'Datos por Período',
    title: 'Gestión de Datos por Período Específico',
    shortDesc: 'Depuración, exportación y restauración filtrada por rango de fechas',
    tone: 'danger',
  },
  {
    id: 'delegaciones',
    tabLabel: 'Delegaciones Policiales',
    title: 'Administración de Delegaciones Policiales',
    shortDesc: 'Alta, edición y administración global de delegaciones',
    requiresSuperusuario: true,
  },
  {
    id: 'membrete',
    tabLabel: 'Membrete Oficial',
    title: 'Membrete Oficial Policial (Configuración de Reportes & PDFs)',
    shortDesc: 'Logos, líneas institucionales, siglas y pie de página en PDFs',
  },
  {
    id: 'catalogos',
    tabLabel: 'Catálogos Dinámicos',
    title: 'Editor de Catálogos Dinámicos (Sin Opciones Fijas)',
    shortDesc: 'Jerarquías, juzgados, vías, dependencias y opciones de carga',
  },
  {
    id: 'numeradores',
    tabLabel: 'Numeradores',
    title: 'Control de Numeradores de Intervenciones (Inicio Anual, Horario y Reseteo)',
    shortDesc: 'Correlativos anuales de Criminalística (LC) y Accidentología',
  },
  {
    id: 'estructura',
    tabLabel: 'Módulos y Submódulos',
    title: 'Estructura, Orden y Submódulos del Sistema',
    shortDesc: 'Jerarquía del menú lateral, carpetas y submódulos desplegables',
  },
  {
    id: 'moviles',
    tabLabel: 'RTO & Servis Móviles',
    title: 'Control y Recordatorios de Mantenimiento de Móviles (RTO & Servis)',
    shortDesc: 'Alertas preventivas de vencimiento RTO y frecuencia de service',
  },
];

const VALID_CONFIG_SECTION_IDS = new Set<ConfigSectionId>(
  CONFIG_SECCIONES_CATALOGO.map((s) => s.id)
);

export function getDefaultConfigSectionsForUser(
  user?: Partial<UsuarioSistema> | null
): ConfigSectionId[] {
  if (!user) {
    return ['membrete', 'catalogos', 'moviles'];
  }
  if (user.rol === 'superusuario') {
    return CONFIG_SECCIONES_CATALOGO.map((s) => s.id);
  }

  const isAdmin = user.rol === 'Administrador';
  const isJefe = user.rol === 'Jefe';
  const isSoloLectura = Boolean(
    user.esSoloLectura || user.rol === 'Solo Lectura (Auditor / Consulta)'
  );
  const canResetear = Boolean(
    user.puedeResetearContadores || user.accionesPersonalizadas?.puedeResetearContadores
  );
  const canAdminModulos =
    isAdmin ||
    Boolean(user.puedeAdministrarModulos || user.accionesPersonalizadas?.puedeAdministrarModulos);
  const canDelete =
    !isSoloLectura && Boolean(user.puedeEliminar || user.accionesPersonalizadas?.puedeEliminar);

  const allowed: ConfigSectionId[] = [];

  if (isAdmin && !isSoloLectura) allowed.push('backup');
  if ((isAdmin || canDelete) && !isSoloLectura) allowed.push('periodo');
  if ((isAdmin || isJefe) && !isSoloLectura) allowed.push('membrete');
  if (!isSoloLectura) allowed.push('catalogos');
  if (canResetear && !isSoloLectura) allowed.push('numeradores');
  if (canAdminModulos && !isSoloLectura) allowed.push('estructura');
  allowed.push('moviles');

  return allowed;
}

export function getAllowedConfigSections(
  user?: Partial<UsuarioSistema> | null
): ConfigSectionId[] {
  if (!user) return getDefaultConfigSectionsForUser(user);
  if (user.rol === 'superusuario') {
    return CONFIG_SECCIONES_CATALOGO.map((s) => s.id);
  }

  const isSoloLectura = Boolean(
    user.esSoloLectura || user.rol === 'Solo Lectura (Auditor / Consulta)'
  );

  const canResetear = Boolean(
    !isSoloLectura &&
      (user.puedeResetearContadores || user.accionesPersonalizadas?.puedeResetearContadores)
  );

  if (Array.isArray(user.configSeccionesPermitidas)) {
    const allowedSet = new Set(
      user.configSeccionesPermitidas.filter((id): id is ConfigSectionId => {
        if (!VALID_CONFIG_SECTION_IDS.has(id as ConfigSectionId)) return false;
        if (id === 'delegaciones') return false; // Solo Superusuario
        if (id === 'numeradores' && !canResetear) return false;
        if (isSoloLectura && (id === 'backup' || id === 'periodo' || id === 'numeradores' || id === 'estructura')) {
          return false;
        }
        return true;
      })
    );
    return CONFIG_SECCIONES_CATALOGO.map((s) => s.id).filter((id) => allowedSet.has(id));
  }

  return getDefaultConfigSectionsForUser(user);
}
