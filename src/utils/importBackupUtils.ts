import { DelegacionPolicial } from '../types/police';

export const NON_REMAPPABLE_COLLECTIONS = new Set<string>([
  'delegaciones',
  'roles',
  'feriados',
  'auditoria',
  'usuarios',
  'configuracion',
]);

export const DELEGATION_NAMED_COLLECTIONS = new Set<string>([
  'charlasPrevencion',
  'charlasAcademia',
  'reparacionesDependencia',
  'memosNotas',
  'inventarioBienes',
  'actasCambioJefe',
]);

/**
 * Normaliza distintos formatos de exportación JSON de Sis.Pol.:
 * - Respaldo general v1/v2/v3 ({ personal: [...], expedientes: [...], ... })
 * - Respaldo por período ({ exportType: 'period_backup', partesGuardia: [...], ... })
 * - Exportación rápida de módulo individual ({ module: 'personal', data: [...] })
 */
export function normalizeBackupDataPayload(raw: any): Record<string, any> | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  if (typeof raw.module === 'string' && raw.module.trim() && Array.isArray(raw.data)) {
    const modName = raw.module.trim();
    return {
      ...raw,
      version: raw.version || '3.0',
      system: raw.system || 'Sis.Pol.',
      modulosIncluidos: [modName],
      [modName]: raw.data,
    };
  }

  return raw;
}

/**
 * Garantiza un ID válido y reasigna la delegación destino cuando el usuario
 * elige importar los registros dentro de una delegación específica.
 */
export function prepareImportedCollectionItems(params: {
  collection: string;
  items: any[];
  targetDelegacionId?: string;
  delegacionesList?: Partial<DelegacionPolicial>[];
  fallbackDelegacionId?: string;
}): any[] {
  const {
    collection,
    items,
    targetDelegacionId,
    delegacionesList = [],
    fallbackDelegacionId,
  } = params;

  if (!Array.isArray(items)) return [];

  const shouldRemap =
    Boolean(targetDelegacionId) &&
    targetDelegacionId !== 'PRESERVE' &&
    !NON_REMAPPABLE_COLLECTIONS.has(collection);

  const targetDelObj = shouldRemap
    ? delegacionesList.find((d) => d.id === targetDelegacionId)
    : undefined;

  const delNameById = new Map<string, string>();
  for (const d of delegacionesList) {
    if (d?.id && d?.nombre) {
      delNameById.set(d.id, d.nombre);
    }
  }

  const nowTag = Date.now();

  return items
    .filter((item) => item && typeof item === 'object')
    .map((rawItem, idx) => {
      const item = { ...rawItem };

      if (!item.id || typeof item.id !== 'string' || !item.id.trim()) {
        item.id = `${collection}-imp-${nowTag}-${idx}`;
      }

      if (collection === 'auditoria' || collection === 'roles' || collection === 'delegaciones' || collection === 'feriados') {
        return item;
      }

      if (collection === 'novedadesDelegaciones') {
        if (shouldRemap && targetDelegacionId) {
          item.origenDelegacionId = targetDelegacionId;
          if (targetDelObj?.nombre) {
            item.origenDelegacionNombre = targetDelObj.nombre;
          }
        }
        return item;
      }

      if (collection === 'usuarios' || collection === 'configuracion') {
        return item;
      }

      const effectiveDelId = shouldRemap
        ? targetDelegacionId
        : item.delegacionId || fallbackDelegacionId;

      if (effectiveDelId) {
        item.delegacionId = effectiveDelId;
      }

      const effectiveDelName =
        targetDelObj?.nombre || (effectiveDelId ? delNameById.get(effectiveDelId) : undefined);

      if (shouldRemap && effectiveDelName) {
        if (collection === 'entregasElementos') {
          item.delegacionOrigenNombre = effectiveDelName;
        } else if (DELEGATION_NAMED_COLLECTIONS.has(collection) || typeof item.delegacionNombre === 'string') {
          item.delegacionNombre = effectiveDelName;
        }
      }

      if (collection === 'partesGuardia' && Array.isArray(item.intervenciones) && effectiveDelId) {
        item.intervenciones = item.intervenciones.map((interv: any) =>
          interv && typeof interv === 'object'
            ? { ...interv, delegacionId: shouldRemap ? effectiveDelId : interv.delegacionId || effectiveDelId }
            : interv
        );
      }

      return item;
    });
}
