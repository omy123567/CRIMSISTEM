import {
  AccidentologiaRegistro,
  ConfiguracionSistema,
  IntervencionParte,
  ParteNovedadesGuardia,
} from '../types/police';
import { getPersonalPolicialEfectivos } from './personalPolicialUtils';
import { esTipoLesionADeterminar } from './lesionesUtils';

const MESES_CODIGO = [
  'Ene',
  'Feb',
  'Mar',
  'Abr',
  'May',
  'Jun',
  'Jul',
  'Ago',
  'Sep',
  'Oct',
  'Nov',
  'Dic',
];

const DIAS_SEMANA = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

export function calcularCodigoMensualSync(
  fechaStr: string,
  existentes: AccidentologiaRegistro[],
  excludeId?: string
): string {
  const parts = (fechaStr || new Date().toISOString().slice(0, 10)).split('-');
  const mesIdx = parts.length >= 2 ? parseInt(parts[1], 10) - 1 : new Date().getMonth();
  const prefijoMes = MESES_CODIGO[mesIdx] || 'Ene';

  const regsDelMes = existentes.filter(
    (r) =>
      r.id !== excludeId &&
      (r.codigo || '').toLowerCase().startsWith(prefijoMes.toLowerCase())
  );

  let maxNum = 0;
  regsDelMes.forEach((r) => {
    const match = (r.codigo || '').match(/-(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  });

  const nextNum = String(maxNum + 1).padStart(2, '0');
  return `${prefijoMes}-${nextNum}`;
}

export function esIntervencionVial(iv: IntervencionParte): boolean {
  if (!iv) return false;
  if (iv.tipoIntervencion === 'Accidentológica') return true;
  const texto = `${iv.hecho || ''} ${iv.referencia || ''}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase();

  return (
    texto.includes('SINIESTRO') ||
    texto.includes('COLIS') ||
    texto.includes('TRANSITO') ||
    texto.includes('DESPISTE') ||
    texto.includes('VUELCO') ||
    texto.includes('CHOQUE') ||
    texto.includes('ATROPELLO') ||
    texto.includes('ACCIDENTE VIAL')
  );
}

export function mergeIntervencionesSources(
  intervencionesDirectas: IntervencionParte[] = [],
  partesGuardia: ParteNovedadesGuardia[] = []
): IntervencionParte[] {
  const map = new Map<string, IntervencionParte>();
  partesGuardia.forEach((p) => {
    (p.intervenciones || []).forEach((iv) => {
      if (iv && iv.id) {
        map.set(iv.id, {
          ...iv,
          delegacionId: iv.delegacionId || p.delegacionId,
          parteId: iv.parteId || p.id,
        });
      }
    });
  });
  intervencionesDirectas.forEach((iv) => {
    if (iv && iv.id) {
      map.set(iv.id, iv);
    }
  });
  return Array.from(map.values());
}

export function buildAccidentologiaFromIntervencion(
  inter: IntervencionParte,
  existingList: AccidentologiaRegistro[],
  config: ConfiguracionSistema,
  fallbackDelegacionId: string
): AccidentologiaRegistro | null {
  if (!esIntervencionVial(inter)) return null;

  const regExistente = existingList.find(
    (a) => a.intervencionId === inter.id || a.id === `acc-auto-${inter.id}`
  );
  const fecha = inter.inspeccionFecha || new Date().toISOString().slice(0, 10);
  const codigo = regExistente
    ? regExistente.codigo
    : calcularCodigoMensualSync(fecha, existingList);

  const dObj = new Date(`${fecha}T12:00:00`);
  const diaAuto = !isNaN(dObj.getTime()) ? DIAS_SEMANA[dObj.getDay()] : 'Día de guardia';

  const efectivosPol = getPersonalPolicialEfectivos(inter);
  const polInvolucradosInv = (inter.involucrados || []).filter((i) => i.esPersonalPolicial);
  const polInvolucrado = polInvolucradosInv[0];
  const tienePersonalPolicial =
    Boolean(inter.involucraPersonalPolicial) ||
    Boolean(inter.personalPolicial?.apellidoYNombre) ||
    efectivosPol.length > 0;

  const primerEf = efectivosPol[0];
  const civilPrincipal = (inter.involucrados || []).find((i) => !i.esPersonalPolicial);
  const veh0 = inter.vehiculosSiniestro?.[0];
  const veh1 = inter.vehiculosSiniestro?.[1];

  const jerarquia = tienePersonalPolicial
    ? polInvolucrado?.jerarquia ||
      primerEf?.jerarquia ||
      inter.personalPolicial?.jerarquia ||
      'Oficial'
    : 'No involucra';

  const apellidoYNombre = tienePersonalPolicial
    ? polInvolucrado?.apellidoYNombre ||
      primerEf?.apellidoYNombre ||
      inter.personalPolicial?.apellidoYNombre ||
      'Personal Policial'
    : civilPrincipal?.apellidoYNombre ||
      veh0?.propietarioOConductor ||
      'Siniestro Vial Particular / Civil';

  const edad = tienePersonalPolicial
    ? polInvolucrado?.edad || 30
    : civilPrincipal?.edad || 30;

  const destino = tienePersonalPolicial
    ? polInvolucrado?.destino ||
      primerEf?.destino ||
      primerEf?.dependenciaRevista ||
      inter.personalPolicial?.destino ||
      config.dependencia ||
      'División Policía Científica'
    : inter.dependencia || config.dependencia || 'Jurisdicción Civil';

  const unidadRegional = tienePersonalPolicial
    ? polInvolucrado?.unidadRegional ||
      primerEf?.unidadRegional ||
      config.unidadRegional ||
      'Unidad Regional'
    : config.unidadRegional || 'Jurisdicción Provincial';

  const tipoLesiones = tienePersonalPolicial
    ? polInvolucrado?.tipoLesion ||
      primerEf?.tipoLesion ||
      inter.personalPolicial?.tipoLesion ||
      ''
    : civilPrincipal?.tipoLesion || (veh0?.lesiones ? 'Con lesiones' : 'Sin Lesiones');

  const alcohotest = tienePersonalPolicial
    ? polInvolucrado?.alcohotest || primerEf?.alcohotest || ''
    : civilPrincipal?.alcohotest || 'No realizado / Particular';

  const adicionales =
    efectivosPol.length > 1
      ? efectivosPol.slice(1)
      : regExistente?.personalPolicialAdicional;

  const tipoLesionPendiente =
    tienePersonalPolicial && (!tipoLesiones || esTipoLesionADeterminar(tipoLesiones));
  const faltanDatos =
    tienePersonalPolicial && (tipoLesionPendiente || !alcohotest);
  const datosFaltantes: string[] = [];
  if (tipoLesionPendiente) datosFaltantes.push('tipoLesiones');
  if (tienePersonalPolicial && !alcohotest) datosFaltantes.push('alcohotest');

  const formatVehiculo = (v?: typeof veh0) => {
    if (!v) return '';
    const desc = [v.tipo, v.marca, v.modelo].filter(Boolean).join(' ');
    return v.dominio ? `${desc} (${v.dominio})` : desc;
  };

  const vehiculosNombres = (inter.vehiculosSiniestro || [])
    .map((v) => formatVehiculo(v))
    .filter(Boolean);

  const delegacionResuelta =
    inter.delegacionId ||
    regExistente?.delegacionId ||
    (fallbackDelegacionId !== 'todas' ? fallbackDelegacionId : 'del-laguna-blanca');

  return {
    id: regExistente ? regExistente.id : `acc-auto-${inter.id}`,
    codigo,
    delegacionId: delegacionResuelta,
    intervencionId: inter.id,
    fecha,
    dia: regExistente?.dia && regExistente.dia !== 'Día de guardia' ? regExistente.dia : diaAuto,
    localidad: regExistente?.localidad || config.ciudadDependencia || 'Laguna Blanca',
    lugarOcurrido: inter.inspeccionLugar || inter.direccion || 'Lugar de guardia',
    horarioOcurrido: inter.inspeccionHora ? `${inter.inspeccionHora} hs.` : '08:00 hs.',
    dependenciaInterviniente: inter.dependencia || config.dependencia || 'Comisaría',
    tipoSiniestro: inter.hecho || inter.referencia || 'Siniestro Vial',
    zona: regExistente?.zona || 'Urbana',
    tipoVia: regExistente?.tipoVia || 'RECTA',
    tipoCalzada: regExistente?.tipoCalzada || 'Asfalto',
    estadoCalzada: regExistente?.estadoCalzada || 'Bueno',
    senalizacion: regExistente?.senalizacion || 'SI',
    anguloVisual: regExistente?.anguloVisual || 'Bueno',
    iluminacion: regExistente?.iluminacion || 'Bueno',
    estadoClima: regExistente?.estadoClima || 'Despejado',
    observacionesSiniestro:
      inter.sintesisHecho ||
      (inter.referencia ? `Referencia: ${inter.referencia}` : '') ||
      regExistente?.observacionesSiniestro ||
      '',
    jerarquia,
    apellidoYNombre,
    edad,
    destino,
    unidadRegional,
    situacionLaboral: tienePersonalPolicial
      ? regExistente?.situacionLaboral && regExistente.situacionLaboral !== 'CIVIL / PARTICULAR'
        ? regExistente.situacionLaboral
        : 'ACTIVO'
      : 'CIVIL / PARTICULAR',
    situacionServicio: tienePersonalPolicial
      ? regExistente?.situacionServicio || 'ENTRANTE'
      : 'NO APLICA',
    tipoServicio: tienePersonalPolicial
      ? regExistente?.tipoServicio || 'ENTRANTE'
      : 'NO APLICA',
    vestimenta: tienePersonalPolicial
      ? regExistente?.vestimenta || 'UNIFORMADO'
      : 'CIVIL',
    tipoLesiones:
      tipoLesiones ||
      regExistente?.tipoLesiones ||
      (tienePersonalPolicial ? 'Pendiente de registrar' : 'Sin Lesiones'),
    alcohotest:
      alcohotest ||
      regExistente?.alcohotest ||
      (tienePersonalPolicial ? 'Pendiente de registrar' : 'No especificado'),
    observacionesPersonal: regExistente?.observacionesPersonal || '',
    personalPolicialAdicional: adicionales,
    tipoRodadoPolicial:
      primerEf?.tipoRodado ||
      inter.personalPolicial?.tipoRodado ||
      (tienePersonalPolicial ? formatVehiculo(veh0) : 'No involucra') ||
      regExistente?.tipoRodadoPolicial ||
      'No involucra',
    tipoRodadoOtros:
      (!tienePersonalPolicial ? vehiculosNombres.join(' / ') : formatVehiculo(veh1) || formatVehiculo(veh0)) ||
      regExistente?.tipoRodadoOtros ||
      'Automóvil',
    otrosInvolucrados:
      regExistente?.otrosInvolucrados ||
      ((inter.involucrados || []).length > 0
        ? (inter.involucrados || [])
            .map((i) => `${i.apellidoYNombre}${i.condicion ? ` (${i.condicion})` : ''}`)
            .join(', ')
        : 'Ninguno'),
    cascoPolicial: tienePersonalPolicial ? regExistente?.cascoPolicial || 'Colocado' : 'No aplica',
    cascoOtro: regExistente?.cascoOtro || 'No aplica',
    resultadoPolicial: tienePersonalPolicial
      ? regExistente?.resultadoPolicial || 'EMBESTIDO'
      : 'PARTICULAR',
    persPolHuellas: regExistente?.persPolHuellas || 'FRENADA',
    personalPolicialDinamica:
      regExistente?.personalPolicialDinamica ||
      ((inter.hecho || '').toUpperCase().includes('DESPISTE') ||
      (inter.hecho || '').toUpperCase().includes('VUELCO') ||
      (inter.referencia || '').toUpperCase().includes('DESPISTE') ||
      (inter.referencia || '').toUpperCase().includes('VUELCO')
        ? 'DESPISTE / VUELCO'
        : 'COLISIÓN'),
    evidencias: inter.laborCriminalistica || regExistente?.evidencias || '',
    faltaDatos: faltanDatos,
    datosPendientes: datosFaltantes,
    createdAt: regExistente?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}
