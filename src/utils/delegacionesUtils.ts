import { DelegacionPolicial } from '../types/police';

export const DEFAULT_FALLBACK_DELEGACION_ID = 'del-laguna-blanca';

/**
 * Resuelve la Delegación Principal del sistema.
 * Prioridad:
 * 1) Delegación activa con esPrincipal === true
 * 2) Cualquier delegación con esPrincipal === true
 * 3) Delegación base 'del-laguna-blanca' si está activa
 * 4) Primera delegación activa
 * 5) Primera delegación disponible
 */
export function resolvePrincipalDelegacion(
  delegacionesList?: DelegacionPolicial[] | null
): DelegacionPolicial | undefined {
  if (!Array.isArray(delegacionesList) || delegacionesList.length === 0) {
    return undefined;
  }

  const activePrincipal = delegacionesList.find(
    (d) => d && d.esPrincipal === true && d.activo !== false
  );
  if (activePrincipal) return activePrincipal;

  const anyPrincipal = delegacionesList.find((d) => d && d.esPrincipal === true);
  if (anyPrincipal) return anyPrincipal;

  const activeLaguna = delegacionesList.find(
    (d) => d && d.id === DEFAULT_FALLBACK_DELEGACION_ID && d.activo !== false
  );
  if (activeLaguna) return activeLaguna;

  const firstActive = delegacionesList.find((d) => d && d.activo !== false);
  if (firstActive) return firstActive;

  return delegacionesList[0];
}

export function getPrincipalDelegacionId(
  delegacionesList?: DelegacionPolicial[] | null
): string {
  return resolvePrincipalDelegacion(delegacionesList)?.id || DEFAULT_FALLBACK_DELEGACION_ID;
}

export function sortDelegacionesConPrincipal<T extends Partial<DelegacionPolicial>>(
  delegacionesList?: T[] | null
): T[] {
  if (!Array.isArray(delegacionesList)) return [];
  return [...delegacionesList].sort((a, b) => {
    const aPrincipal = a?.esPrincipal === true ? 1 : 0;
    const bPrincipal = b?.esPrincipal === true ? 1 : 0;
    if (aPrincipal !== bPrincipal) return bPrincipal - aPrincipal;

    const aActivo = a?.activo !== false ? 1 : 0;
    const bActivo = b?.activo !== false ? 1 : 0;
    if (aActivo !== bActivo) return bActivo - aActivo;

    return String(a?.nombre || '').localeCompare(String(b?.nombre || ''), 'es');
  });
}
