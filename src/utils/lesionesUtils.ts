import { IntervencionParte, ParteNovedadesGuardia } from '../types/police';
import { getPersonalPolicialEfectivos } from './personalPolicialUtils';

export const LESION_A_DETERMINAR = 'A Determinar';

export function esTipoLesionADeterminar(valor?: string | null): boolean {
  if (!valor) return false;
  return valor.trim().toLowerCase().includes('determinar');
}

export function getResumenLesionADeterminarIntervencion(interv: IntervencionParte): {
  tienePendiente: boolean;
  motivos: string[];
} {
  const motivos: string[] = [];
  const nombresPendientes = new Set<string>();

  (interv.involucrados || []).forEach((inv) => {
    if (esTipoLesionADeterminar(inv.tipoLesion)) {
      const nombre = inv.apellidoYNombre || 'Sin nombre';
      nombresPendientes.add(nombre.trim().toLowerCase());
      motivos.push(`Involucrado: ${nombre} (${inv.tipoLesion})`);
    }
  });

  (interv.vehiculosSiniestro || []).forEach((v) => {
    if (esTipoLesionADeterminar(v.lesiones)) {
      motivos.push(`${v.identificador || 'Vehículo'} (${v.lesiones})`);
    }
  });

  if (esTipoLesionADeterminar(interv.tipoLesionesLC)) {
    motivos.push(`Lesiones LC (${interv.tipoLesionesLC})`);
  }

  getPersonalPolicialEfectivos(interv).forEach((ef) => {
    if (esTipoLesionADeterminar(ef.tipoLesion)) {
      const nombre = ef.apellidoYNombre || 'Efectivo';
      if (!nombresPendientes.has(nombre.trim().toLowerCase())) {
        nombresPendientes.add(nombre.trim().toLowerCase());
        motivos.push(`Personal Policial: ${nombre} (${ef.tipoLesion})`);
      }
    }
  });

  return {
    tienePendiente: motivos.length > 0,
    motivos,
  };
}

export function getResumenLesionADeterminarParte(parte: ParteNovedadesGuardia): {
  cantidadIntervenciones: number;
  intervenciones: IntervencionParte[];
} {
  const pendientes = (parte.intervenciones || []).filter(
    (i) => getResumenLesionADeterminarIntervencion(i).tienePendiente
  );
  return {
    cantidadIntervenciones: pendientes.length,
    intervenciones: pendientes,
  };
}
