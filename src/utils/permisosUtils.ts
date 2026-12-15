import { AccionesRol, RolSistema, UsuarioSistema } from '../types/police';

export interface CrudPermissions {
  isSuperUser: boolean;
  isSoloLectura: boolean;
  canCreate: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export interface PersonalPermissions {
  isSuperUser: boolean;
  isSoloLectura: boolean;
  canViewDetails: boolean;
  canCreatePersonal: boolean;
  canEditPersonal: boolean;
  canDeletePersonal: boolean;
}

export interface GruposPermissions {
  isSuperUser: boolean;
  isSoloLectura: boolean;
  canViewDetails: boolean;
  canCreateGrupos: boolean;
  canEditGrupos: boolean;
  canDeleteGrupos: boolean;
}

export function resolveRolForUser(
  currentUser?: UsuarioSistema | null,
  rolesList?: RolSistema[]
): RolSistema | undefined {
  if (!currentUser || !Array.isArray(rolesList) || rolesList.length === 0) return undefined;
  return rolesList.find(
    (r) =>
      (currentUser.rolId && r.id === currentUser.rolId) ||
      r.nombre.toLowerCase() === String(currentUser.rol || '').toLowerCase()
  );
}

export function hasGranularFlag(
  currentUser: UsuarioSistema | null | undefined,
  flag: keyof AccionesRol,
  rolesList?: RolSistema[]
): boolean {
  if (!currentUser) return false;
  if (currentUser.rol === 'superusuario') return true;

  const topVal = (currentUser as unknown as Record<string, unknown>)[flag];
  if (typeof topVal === 'boolean') return topVal;

  const customVal = currentUser.accionesPersonalizadas?.[flag];
  if (typeof customVal === 'boolean') return customVal;

  const matchedRol = resolveRolForUser(currentUser, rolesList);
  if (matchedRol && typeof matchedRol.acciones?.[flag] === 'boolean') {
    return Boolean(matchedRol.acciones[flag]);
  }

  return false;
}

export function getCrudPermissions(currentUser?: UsuarioSistema | null): CrudPermissions {
  if (!currentUser) {
    return {
      isSuperUser: false,
      isSoloLectura: false,
      canCreate: true,
      canEdit: true,
      canDelete: false,
    };
  }

  const isSuperUser = currentUser.rol === 'superusuario';
  const isSoloLectura = Boolean(
    currentUser.esSoloLectura || currentUser.rol === 'Solo Lectura (Auditor / Consulta)'
  );
  const canCreate =
    !isSoloLectura &&
    (isSuperUser ||
      (currentUser.puedeCrear !== false &&
        currentUser.accionesPersonalizadas?.puedeCrear !== false));
  const canEdit =
    !isSoloLectura &&
    (isSuperUser ||
      (currentUser.puedeModificar !== false &&
        currentUser.accionesPersonalizadas?.puedeModificar !== false));
  const canDelete =
    !isSoloLectura &&
    (isSuperUser ||
      Boolean(
        currentUser.puedeEliminar === true ||
          currentUser.accionesPersonalizadas?.puedeEliminar === true
      ));

  return {
    isSuperUser,
    isSoloLectura,
    canCreate,
    canEdit,
    canDelete,
  };
}

/**
 * Permiso exclusivo para visualizar, ajustar y resetear contadores/numeradores oficiales.
 * Si el usuario no cuenta con este permiso, los controles de contadores deben permanecer ocultos.
 */
export function canUseContadores(
  currentUser?: UsuarioSistema | null,
  rolesList?: RolSistema[]
): boolean {
  if (!currentUser) return false;
  if (currentUser.rol === 'superusuario') return true;
  if (currentUser.esSoloLectura || currentUser.rol === 'Solo Lectura (Auditor / Consulta)') {
    return false;
  }
  return hasGranularFlag(currentUser, 'puedeResetearContadores', rolesList);
}

/**
 * Permisos específicos de Nómina de Personal:
 * Por defecto (sin permisos adicionales), el usuario solo visualiza una lista básica sin detalles ni edición.
 */
export function getPersonalPermissions(
  currentUser?: UsuarioSistema | null,
  rolesList?: RolSistema[]
): PersonalPermissions {
  const crud = getCrudPermissions(currentUser);
  if (!currentUser) {
    return {
      isSuperUser: false,
      isSoloLectura: true,
      canViewDetails: false,
      canCreatePersonal: false,
      canEditPersonal: false,
      canDeletePersonal: false,
    };
  }
  if (crud.isSuperUser) {
    return {
      isSuperUser: true,
      isSoloLectura: false,
      canViewDetails: true,
      canCreatePersonal: true,
      canEditPersonal: true,
      canDeletePersonal: true,
    };
  }

  const canEditFlag = hasGranularFlag(currentUser, 'puedeEditarPersonal', rolesList);
  const canViewFlag = hasGranularFlag(currentUser, 'puedeVerDetallePersonal', rolesList);

  const canCreatePersonal = !crud.isSoloLectura && crud.canCreate && canEditFlag;
  const canEditPersonal = !crud.isSoloLectura && crud.canEdit && canEditFlag;
  const canDeletePersonal = !crud.isSoloLectura && crud.canDelete && canEditFlag;
  const canViewDetails = canViewFlag || canEditPersonal || canCreatePersonal;

  return {
    isSuperUser: false,
    isSoloLectura: crud.isSoloLectura,
    canViewDetails,
    canCreatePersonal,
    canEditPersonal,
    canDeletePersonal,
  };
}

/**
 * Permisos específicos de Grupos de Guardia:
 * Por defecto (sin permisos adicionales), el usuario solo visualiza el listado básico sin detalles ni edición.
 */
export function getGruposPermissions(
  currentUser?: UsuarioSistema | null,
  rolesList?: RolSistema[]
): GruposPermissions {
  const crud = getCrudPermissions(currentUser);
  if (!currentUser) {
    return {
      isSuperUser: false,
      isSoloLectura: true,
      canViewDetails: false,
      canCreateGrupos: false,
      canEditGrupos: false,
      canDeleteGrupos: false,
    };
  }
  if (crud.isSuperUser) {
    return {
      isSuperUser: true,
      isSoloLectura: false,
      canViewDetails: true,
      canCreateGrupos: true,
      canEditGrupos: true,
      canDeleteGrupos: true,
    };
  }

  const canEditFlag = hasGranularFlag(currentUser, 'puedeEditarGrupos', rolesList);
  const canViewFlag = hasGranularFlag(currentUser, 'puedeVerDetalleGrupos', rolesList);

  const canCreateGrupos = !crud.isSoloLectura && crud.canCreate && canEditFlag;
  const canEditGrupos = !crud.isSoloLectura && crud.canEdit && canEditFlag;
  const canDeleteGrupos = !crud.isSoloLectura && crud.canDelete && canEditFlag;
  const canViewDetails = canViewFlag || canEditGrupos || canCreateGrupos;

  return {
    isSuperUser: false,
    isSoloLectura: crud.isSoloLectura,
    canViewDetails,
    canCreateGrupos,
    canEditGrupos,
    canDeleteGrupos,
  };
}

export function isUserModuleAllowed(
  currentUser: UsuarioSistema | null | undefined,
  moduleId: string
): boolean {
  if (!currentUser) return true;
  if (moduleId === 'auditoria') {
    return currentUser.rol === 'superusuario';
  }
  if (currentUser.rol === 'superusuario') return true;
  if (
    moduleId === 'usuarios' &&
    (currentUser.puedeCambiarPasswordOtros ||
      currentUser.puedeGestionar2faOtros ||
      currentUser.accionesPersonalizadas?.puedeCambiarPasswordOtros ||
      currentUser.accionesPersonalizadas?.puedeGestionar2faOtros)
  ) {
    return true;
  }
  if (Array.isArray(currentUser.modulosPermitidos)) {
    return currentUser.modulosPermitidos.includes(moduleId);
  }
  if (currentUser.rol === 'Administrador') return true;
  if (moduleId === 'usuarios' || moduleId === 'config') return false;
  return true;
}
