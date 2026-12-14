import {
  AccidentologiaRegistro,
  InvolucradoIntervencion,
  PersonalPolicialCausa,
  RegistroCibercrimenGuardia,
} from '../types/police';

export interface RegistroConPersonalPolicial {
  involucraPersonalPolicial?: boolean;
  personalPolicial?: PersonalPolicialCausa | null;
  personalPolicialList?: PersonalPolicialCausa[] | null;
  ppi?: {
    tienePPI?: boolean;
    jerarquia?: string;
    plaza?: string;
    apellidoYNombre?: string;
    dni?: string;
    rol?: string;
    dependencia?: string;
  } | null;
  involucrados?: InvolucradoIntervencion[] | null;
}

export function hasEfectivoData(
  p?: Partial<PersonalPolicialCausa> | null
): boolean {
  if (!p) return false;
  return Boolean(
    (p.apellidoYNombre || '').trim() ||
      (p.plaza || '').trim() ||
      (p.dni || '').trim() ||
      (p.dependenciaRevista || '').trim() ||
      (p.destino || '').trim() ||
      (p.unidadRegional || '').trim()
  );
}

function getEfectivoKey(p: Partial<PersonalPolicialCausa>): string {
  const plaza = (p.plaza || '').trim().toLowerCase();
  const dni = (p.dni || '').trim().toLowerCase();
  const nombre = (p.apellidoYNombre || '').trim().toLowerCase();
  if (dni && dni !== 's/d') return `dni:${dni}`;
  if (plaza && plaza !== 's/d' && plaza !== 's/p') return `plaza:${plaza}:${nombre}`;
  if (nombre) return `nom:${nombre}`;
  return `raw:${(p.jerarquia || '').trim().toLowerCase()}:${(p.destino || p.dependenciaRevista || '').trim().toLowerCase()}`;
}

export function mapInvolucradoToEfectivo(
  inv: InvolucradoIntervencion
): PersonalPolicialCausa {
  return {
    jerarquia: inv.jerarquia || 'Oficial',
    plaza: inv.plaza || '',
    apellidoYNombre: inv.apellidoYNombre || '',
    dni: inv.dni || '',
    rol: inv.condicion || inv.funcionEnHecho || 'Personal Policial',
    dependenciaRevista: inv.destino || '',
    destino: inv.destino || '',
    unidadRegional: inv.unidadRegional || '',
    tipoLesion: inv.tipoLesion || 'Sin Lesiones',
    alcohotest: inv.alcohotest || '',
  };
}

/**
 * Normaliza y retorna todos los efectivos policiales involucrados en un registro,
 * manteniendo total compatibilidad con registros legados (personalPolicial / ppi / involucrados).
 */
export function getPersonalPolicialEfectivos(
  record?: RegistroConPersonalPolicial | null
): PersonalPolicialCausa[] {
  if (!record) return [];
  const result: PersonalPolicialCausa[] = [];
  const seenKeys = new Set<string>();

  const pushUnique = (item?: Partial<PersonalPolicialCausa> | null) => {
    if (!item || !hasEfectivoData(item)) return;
    const normalized: PersonalPolicialCausa = {
      jerarquia: item.jerarquia || 'Oficial',
      plaza: item.plaza || '',
      apellidoYNombre: item.apellidoYNombre || '',
      dni: item.dni || '',
      rol: item.rol || 'Involucrado',
      dependenciaRevista: item.dependenciaRevista || item.destino || '',
      destino: item.destino || item.dependenciaRevista || '',
      unidadRegional: item.unidadRegional || '',
      observaciones: item.observaciones || '',
      tipoLesion: item.tipoLesion,
      tipoRodado: item.tipoRodado,
      alcohotest: item.alcohotest,
    };
    const key = getEfectivoKey(normalized);
    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      result.push(normalized);
    }
  };

  if (Array.isArray(record.personalPolicialList)) {
    record.personalPolicialList.forEach((item) => pushUnique(item));
  }

  if (Array.isArray(record.involucrados)) {
    record.involucrados
      .filter((inv) => Boolean(inv.esPersonalPolicial))
      .forEach((inv) => pushUnique(mapInvolucradoToEfectivo(inv)));
  }

  if (record.personalPolicial && (record.involucraPersonalPolicial !== false || result.length === 0)) {
    pushUnique(record.personalPolicial);
  }

  if (record.ppi?.tienePPI) {
    pushUnique({
      jerarquia: record.ppi.jerarquia || 'Oficial',
      plaza: record.ppi.plaza || '',
      apellidoYNombre: record.ppi.apellidoYNombre || '',
      dni: record.ppi.dni || '',
      rol: record.ppi.rol || 'Involucrado',
      dependenciaRevista: record.ppi.dependencia || '',
    });
  }

  return result;
}

/**
 * Normaliza y retorna todos los efectivos policiales involucrados en una actuación de Cibercrimen.
 */
export function getCibercrimenPpiList(
  ciber?: RegistroCibercrimenGuardia | null
): PersonalPolicialCausa[] {
  if (!ciber) return [];
  const list: PersonalPolicialCausa[] = [];
  if (Array.isArray(ciber.personalPolicialList) && ciber.personalPolicialList.length > 0) {
    ciber.personalPolicialList.forEach((p) => {
      if (hasEfectivoData(p) || (p.jerarquia || '').trim()) {
        list.push({
          jerarquia: p.jerarquia || '',
          plaza: p.plaza || '',
          apellidoYNombre: p.apellidoYNombre || '',
          dni: p.dni || '',
          rol: p.rol || 'Involucrado',
          unidadRegional: p.unidadRegional || '',
          destino: p.destino || '',
          dependenciaRevista: p.dependenciaRevista || p.destino || '',
          observaciones: p.observaciones || '',
        });
      }
    });
  }
  if (list.length === 0 && ciber.conPersonalPolicialInvolucrado && ciber.personalPolicial) {
    list.push({
      jerarquia: ciber.personalPolicial.jerarquia || '',
      plaza: ciber.personalPolicial.plaza || '',
      apellidoYNombre: ciber.personalPolicial.apellidoYNombre || ciber.apellidoYNombre || '',
      dni: ciber.personalPolicial.dni || ciber.dni || '',
      rol: ciber.personalPolicial.rol || 'Involucrado',
      unidadRegional: ciber.personalPolicial.unidadRegional || '',
      destino: ciber.personalPolicial.destino || '',
      dependenciaRevista: ciber.personalPolicial.destino || '',
    });
  }
  return list;
}

/**
 * Retorna todos los efectivos involucrados en un registro de Accidentología Vial.
 */
export function getAccidentologiaEfectivos(
  reg?: AccidentologiaRegistro | null
): PersonalPolicialCausa[] {
  if (!reg) return [];
  const principal: PersonalPolicialCausa = {
    jerarquia: reg.jerarquia || 'Oficial',
    apellidoYNombre: reg.apellidoYNombre || '',
    destino: reg.destino || '',
    dependenciaRevista: reg.destino || '',
    unidadRegional: reg.unidadRegional || '',
    tipoLesion: reg.tipoLesiones || '',
    alcohotest: reg.alcohotest || '',
    tipoRodado: reg.tipoRodadoPolicial || '',
    observaciones: reg.observacionesPersonal || '',
  };
  const extras = Array.isArray(reg.personalPolicialAdicional)
    ? reg.personalPolicialAdicional.filter((p) => hasEfectivoData(p))
    : [];
  return [principal, ...extras];
}

export function esCausaMultiEfectivos(efectivos: PersonalPolicialCausa[]): boolean {
  return efectivos.length > 1;
}

export function formatEfectivoCorto(p: Partial<PersonalPolicialCausa>): string {
  const nombre = `${p.jerarquia || ''} ${p.apellidoYNombre || ''}`.trim() || 'Efectivo Policial';
  const extras: string[] = [];
  if (p.plaza && p.plaza.trim() && p.plaza !== 'S/D') extras.push(`Plaza ${p.plaza.trim()}`);
  if (p.dni && p.dni.trim() && p.dni !== 'S/D') extras.push(`DNI ${p.dni.trim()}`);
  return extras.length > 0 ? `${nombre} (${extras.join(', ')})` : nombre;
}

export function formatEfectivoDetallado(p: Partial<PersonalPolicialCausa>): string {
  const base = `${p.jerarquia || ''} ${p.apellidoYNombre || 'Sin nombre'}`.trim();
  const detalles: string[] = [];
  if (p.plaza && p.plaza.trim()) detalles.push(`Plaza: ${p.plaza.trim()}`);
  if (p.dni && p.dni.trim()) detalles.push(`DNI: ${p.dni.trim()}`);
  if (p.rol && p.rol.trim()) detalles.push(`Rol: ${p.rol.trim()}`);
  const revista = p.dependenciaRevista || p.destino;
  if (revista && revista.trim()) detalles.push(`Destino/Rev.: ${revista.trim()}`);
  if (p.unidadRegional && p.unidadRegional.trim()) detalles.push(`UR: ${p.unidadRegional.trim()}`);
  if (p.tipoLesion && p.tipoLesion.trim()) detalles.push(`Lesión: ${p.tipoLesion.trim()}`);
  if (p.alcohotest && p.alcohotest.trim()) detalles.push(`Alcohotest: ${p.alcohotest.trim()}`);
  return detalles.length > 0 ? `${base} (${detalles.join(' | ')})` : base;
}

/**
 * Formatea el texto para reportes oficiales. Cuando hay más de 1 efectivo involucrado,
 * especifica explícitamente que la causa tiene múltiples efectivos policiales involucrados.
 */
export function formatResumenPersonalPolicialReporte(
  efectivos: PersonalPolicialCausa[],
  options?: { inline?: boolean }
): string {
  if (!efectivos || efectivos.length === 0) return '';
  if (efectivos.length === 1) {
    return formatEfectivoDetallado(efectivos[0]);
  }
  const header = `CAUSA CON MÚLTIPLES EFECTIVOS POLICIALES INVOLUCRADOS (${efectivos.length} efectivos):`;
  const sep = options?.inline ? ' ; ' : '\n';
  const items = efectivos
    .map((e, idx) => `${idx + 1}) ${formatEfectivoDetallado(e)}`)
    .join(sep);
  return options?.inline ? `${header} ${items}` : `${header}\n${items}`;
}

export function syncPersonalPolicialFields(list: PersonalPolicialCausa[]): {
  involucraPersonalPolicial: boolean;
  personalPolicial?: PersonalPolicialCausa;
  personalPolicialList?: PersonalPolicialCausa[];
} {
  const validos = (list || []).filter((item) => hasEfectivoData(item));
  if (validos.length === 0) {
    return {
      involucraPersonalPolicial: false,
      personalPolicial: undefined,
      personalPolicialList: undefined,
    };
  }
  return {
    involucraPersonalPolicial: true,
    personalPolicial: validos[0],
    personalPolicialList: validos,
  };
}
