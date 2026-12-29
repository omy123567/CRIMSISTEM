import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  DEFAULT_DELEGACIONES,
  DEFAULT_ROLES,
  DEFAULT_SERIES_NUMERARIO,
  DEFAULT_CONFIG,
  standardizeControlFoliosSeries,
  enforceMemorandumRVisibilityRestriction,
} from '../src/db/database';
import { DEFAULT_FERIADOS_ARGENTINA, DEFAULT_TIPOS_LICENCIA } from '../src/services/licenciaService';
import { DEFAULT_TIPOS_MEMO } from '../src/utils/memosCatalogUtils';
import { standardizeModulosFolders } from '../src/utils/modulosCatalogo';
import {
  SECTORES_DEPENDENCIA_DEFAULT,
  TIPOS_ELEMENTO_ENTREGA_DEFAULT,
} from '../src/utils/entregasUtils';
import { getSessionSecret } from './security';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const DB_FILE = path.resolve(DATA_DIR, 'sispol_database.json');

export interface SispolDatabase {
  version: number;
  lastUpdated: string;
  configuracion: any[];
  usuarios: any[];
  delegaciones: any[];
  roles: any[];
  seriesNumerario: any[];
  personal: any[];
  grupos: any[];
  expedientes: any[];
  casosFaltaOficio: any[];
  moviles: any[];
  reparaciones: any[];
  recargos: any[];
  partesGuardia: any[];
  inspeccionesOculares: any[];
  forenses: any[];
  licenciados: any[];
  informesTecnicos: any[];
  intervenciones: any[];
  accidentologia: any[];
  folios: any[];
  auditoria: any[];
  novedadesDelegaciones: any[];
  charlasPrevencion: any[];
  charlasAcademia: any[];
  licenciasPoliciales: any[];
  saldosLicencias: any[];
  feriados: any[];
  memosNotas: any[];
  inventarioBienes: any[];
  actasCambioJefe: any[];
  reparacionesDependencia: any[];
  entregasElementos: any[];
  elementosDisponibles: any[];
  _dbHmac?: string;
}

let cachedDb: SispolDatabase | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function resetDbCacheForTests(): void {
  cachedDb = null;
}

export function withDbWriteLock<T>(fn: () => Promise<T> | T): Promise<T> {
  const run = writeQueue.then(() => fn());
  writeQueue = run.then(
    () => undefined,
    () => undefined
  );
  return run;
}

function ensureSecureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
  try {
    fs.chmodSync(DATA_DIR, 0o700);
  } catch {
    // ignore on filesystems that disallow chmod
  }
}

function computeDbHmac(data: SispolDatabase): string {
  const payload = { ...data };
  delete payload._dbHmac;
  const serialized = JSON.stringify(payload);
  return crypto
    .createHmac('sha256', `sispol-db-v1:${getSessionSecret()}`)
    .update(serialized, 'utf8')
    .digest('hex');
}

function getInitialDatabase(): SispolDatabase {
  return {
    version: 1,
    lastUpdated: new Date().toISOString(),
    configuracion: [{ ...DEFAULT_CONFIG }],
    usuarios: [],
    delegaciones: DEFAULT_DELEGACIONES.map((d) => ({ ...d })),
    roles: DEFAULT_ROLES.map((r) => ({ ...r })),
    seriesNumerario: DEFAULT_SERIES_NUMERARIO.map((s) => ({ ...s })),
    personal: [],
    grupos: [],
    expedientes: [],
    casosFaltaOficio: [],
    moviles: [],
    reparaciones: [],
    recargos: [],
    partesGuardia: [],
    inspeccionesOculares: [],
    forenses: [],
    licenciados: [],
    informesTecnicos: [],
    intervenciones: [],
    accidentologia: [],
    folios: [],
    auditoria: [],
    novedadesDelegaciones: [],
    charlasPrevencion: [],
    charlasAcademia: [],
    licenciasPoliciales: [],
    saldosLicencias: [],
    feriados: DEFAULT_FERIADOS_ARGENTINA.map((f) => ({ ...f })),
    memosNotas: [],
    inventarioBienes: [],
    actasCambioJefe: [],
    reparacionesDependencia: [],
    entregasElementos: [],
    elementosDisponibles: [],
  };
}

export function initDatabase(): SispolDatabase {
  if (cachedDb) {
    return cachedDb;
  }

  ensureSecureDataDir();

  if (!fs.existsSync(DB_FILE)) {
    const initial = getInitialDatabase();
    saveDatabase(initial);
    console.log('[Sis.Pol. DB] Base de datos central creada en:', DB_FILE);
    cachedDb = initial;
    return initial;
  }

  let parsed: any;
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    parsed = JSON.parse(raw);
  } catch (err) {
    console.error('[Sis.Pol. DB] Error leyendo o parseando la base de datos:', err);
    throw new Error('No se pudo leer la base de datos central (archivo dañado o inaccesible). Se aborta para evitar pérdida de datos.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estructura de base de datos inválida.');
  }

  // Verificar firma HMAC-SHA256 si ya fue sellada previamente; si falta (migración inicial), se sella al guardar
  let modified = false;
  if (typeof parsed._dbHmac === 'string' && parsed._dbHmac.length > 0) {
    const expectedHmac = computeDbHmac(parsed as SispolDatabase);
    const actualBuf = Buffer.from(parsed._dbHmac, 'utf8');
    const expectedBuf = Buffer.from(expectedHmac, 'utf8');
    if (actualBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(actualBuf, expectedBuf)) {
      throw new Error('Fallo de integridad HMAC-SHA256 en la base de datos central. Posible alteración externa.');
    }
  } else {
    modified = true;
  }

  try {
    try {
      fs.chmodSync(DB_FILE, 0o600);
    } catch {
      // ignore
    }

    // Asegurar que existan todos los arrays requeridos
    const initial = getInitialDatabase();
    for (const key of Object.keys(initial) as (keyof SispolDatabase)[]) {
      if (Array.isArray(initial[key]) && !Array.isArray(parsed[key])) {
        parsed[key] = initial[key];
        modified = true;
      }
    }

    // Asegurar existencia de delegaciones y exactamente una Delegación Principal
    if (parsed.delegaciones && Array.isArray(parsed.delegaciones)) {
      for (const defDel of DEFAULT_DELEGACIONES) {
        if (!parsed.delegaciones.some((d: any) => d.id === defDel.id)) {
          parsed.delegaciones.push({ ...defDel, esPrincipal: false });
          modified = true;
        }
      }
      if (parsed.delegaciones.length > 0) {
        const principals = parsed.delegaciones.filter((d: any) => d && d.esPrincipal === true);
        if (principals.length === 0) {
          const fallback =
            parsed.delegaciones.find((d: any) => d.id === 'del-laguna-blanca' && d.activo !== false) ||
            parsed.delegaciones.find((d: any) => d.activo !== false) ||
            parsed.delegaciones[0];
          if (fallback) {
            fallback.esPrincipal = true;
            modified = true;
          }
        } else if (principals.length > 1) {
          const chosen = principals.find((d: any) => d.activo !== false) || principals[0];
          parsed.delegaciones = parsed.delegaciones.map((d: any) => ({
            ...d,
            esPrincipal: d.id === chosen.id,
          }));
          modified = true;
        }
      }
    }

    // Migración incremental: asegurar módulos 'licencias' y 'memos-notas' y sus catálogos en configuraciones existentes
    if (Array.isArray(parsed.configuracion)) {
      parsed.configuracion = parsed.configuracion.map((cfg: any) => {
        let cfgMod = false;
        const copy = { ...cfg };
        if (!Array.isArray(copy.tiposLicenciaCatalogo) || copy.tiposLicenciaCatalogo.length === 0) {
          copy.tiposLicenciaCatalogo = DEFAULT_TIPOS_LICENCIA;
          cfgMod = true;
        }
        if (!Array.isArray(copy.tiposMemoCatalogo) || copy.tiposMemoCatalogo.length === 0) {
          copy.tiposMemoCatalogo = DEFAULT_TIPOS_MEMO;
          cfgMod = true;
        }
        if (Array.isArray(copy.estructuraModulos) && !copy.estructuraModulos.some((m: any) => m.id === 'licencias')) {
          copy.estructuraModulos = [
            ...copy.estructuraModulos,
            { id: 'licencias', label: 'Licencia Policial', desc: 'Régimen, Saldos Art. 7 y Feriados', orden: 3, padreId: null, visible: true },
          ];
          cfgMod = true;
        }
        if (Array.isArray(copy.estructuraModulos) && !copy.estructuraModulos.some((m: any) => m.id === 'memos-notas')) {
          copy.estructuraModulos = [
            ...copy.estructuraModulos,
            { id: 'memos-notas', label: 'Memos y Notas', desc: 'Memorándums, Nota V, Notas & Anexos', orden: copy.estructuraModulos.length + 1, padreId: null, visible: true },
          ];
          cfgMod = true;
        }
        if (Array.isArray(copy.estructuraModulos) && !copy.estructuraModulos.some((m: any) => m.id === 'inventario')) {
          copy.estructuraModulos = [
            ...copy.estructuraModulos,
            { id: 'inventario', label: 'Inventario y Cambio de Jefe', desc: 'Patrimonio, Bienes y Actas de Relevo', orden: copy.estructuraModulos.length + 1, padreId: null, visible: true },
          ];
          cfgMod = true;
        }
        if (cfgMod) modified = true;
        return copy;
      });
    }

    if (Array.isArray(parsed.roles)) {
      for (const defRol of DEFAULT_ROLES) {
        if (!parsed.roles.some((r: any) => r.id === defRol.id)) {
          parsed.roles.push({ ...defRol });
          modified = true;
        }
      }
      parsed.roles = parsed.roles.map((r: any) => {
        if (
          (r.id === 'rol-superusuario' ||
            r.id === 'rol-admin' ||
            r.id === 'rol-jefe' ||
            r.id === 'rol-mayoria-judicial') &&
          Array.isArray(r.modulosPermitidos)
        ) {
          const updatedMods = [...r.modulosPermitidos];
          let changed = false;
          if (!updatedMods.includes('licencias')) {
            updatedMods.push('licencias');
            changed = true;
          }
          if (!updatedMods.includes('memos-notas')) {
            updatedMods.push('memos-notas');
            changed = true;
          }
          if (!updatedMods.includes('inventario')) {
            updatedMods.push('inventario');
            changed = true;
          }
          if (changed) {
            modified = true;
            return { ...r, modulosPermitidos: updatedMods };
          }
        }
        return r;
      });
    }

    if (Array.isArray(parsed.usuarios)) {
      parsed.usuarios = parsed.usuarios.map((u: any) => {
        const rolLow = String(u.rol || '').toLowerCase();
        if (
          (u.rol === 'superusuario' ||
            u.rol === 'Administrador' ||
            rolLow.includes('jefe') ||
            rolLow.includes('mayoria') ||
            rolLow.includes('judicial')) &&
          Array.isArray(u.modulosPermitidos)
        ) {
          const updatedMods = [...u.modulosPermitidos];
          let changed = false;
          if (!updatedMods.includes('licencias')) {
            updatedMods.push('licencias');
            changed = true;
          }
          if (!updatedMods.includes('memos-notas')) {
            updatedMods.push('memos-notas');
            changed = true;
          }
          if (!updatedMods.includes('inventario')) {
            updatedMods.push('inventario');
            changed = true;
          }
          if (changed) {
            modified = true;
            return { ...u, modulosPermitidos: updatedMods };
          }
        }
        return u;
      });
    }

    if (Array.isArray(parsed.feriados) && parsed.feriados.length === 0 && !parsed.feriadosInitialized) {
      parsed.feriados = DEFAULT_FERIADOS_ARGENTINA.map((f) => ({ ...f }));
      parsed.feriadosInitialized = true;
      modified = true;
    }

    if (!parsed.seriesNumerarioStandardizedV2) {
      const migration = standardizeControlFoliosSeries(
        Array.isArray(parsed.seriesNumerario) ? parsed.seriesNumerario : [],
        Array.isArray(parsed.folios) ? parsed.folios : [],
        Array.isArray(parsed.memosNotas) ? parsed.memosNotas : []
      );
      parsed.seriesNumerario = migration.series;
      parsed.seriesNumerarioStandardizedV2 = true;
      modified = true;
    }

    if (!parsed.memorandumRRestrictedV3) {
      const memRMig = enforceMemorandumRVisibilityRestriction(
        Array.isArray(parsed.seriesNumerario) ? parsed.seriesNumerario : [],
        Array.isArray(parsed.configuracion) ? parsed.configuracion : []
      );
      parsed.seriesNumerario = memRMig.series;
      if (Array.isArray(parsed.configuracion)) {
        parsed.configuracion = memRMig.configuraciones;
      }
      parsed.memorandumRRestrictedV3 = true;
      modified = true;
    }

    if (
      !parsed.modulosFoldersStandardizedV4 ||
      !parsed.modulosCharlasAcademiasV5 ||
      !parsed.modulosReparacionesDepV6 ||
      !parsed.modulosEntregasElementosV7
    ) {
      if (Array.isArray(parsed.configuracion)) {
        const nowIso = new Date().toISOString();
        parsed.configuracion = parsed.configuracion.map((cfg: any) => {
          const res = standardizeModulosFolders(cfg?.estructuraModulos);
          const needsSectores = !Array.isArray(cfg?.sectoresDependenciaCatalogo) || cfg.sectoresDependenciaCatalogo.length === 0;
          const needsTiposEnt = !Array.isArray(cfg?.tiposElementosCatalogo) || cfg.tiposElementosCatalogo.length === 0;
          if (res.changed || needsSectores || needsTiposEnt) {
            return {
              ...cfg,
              estructuraModulos: res.estructuraModulos,
              estructuraModulosUpdatedAt: res.changed ? nowIso : cfg?.estructuraModulosUpdatedAt,
              sectoresDependenciaCatalogo: needsSectores ? SECTORES_DEPENDENCIA_DEFAULT : cfg.sectoresDependenciaCatalogo,
              tiposElementosCatalogo: needsTiposEnt ? TIPOS_ELEMENTO_ENTREGA_DEFAULT : cfg.tiposElementosCatalogo,
            };
          }
          return cfg;
        });
      }
      if (Array.isArray(parsed.roles)) {
        parsed.roles = parsed.roles.map((r: any) => {
          if (!Array.isArray(r.modulosPermitidos)) return r;
          const nextMods = [...r.modulosPermitidos];
          let changed = false;
          if (nextMods.includes('charlas-prevencion') && !nextMods.includes('charlas-academia')) {
            nextMods.push('charlas-academia');
            changed = true;
          }
          if (
            (nextMods.includes('inventario') || nextMods.includes('moviles')) &&
            !nextMods.includes('reparaciones-dependencia')
          ) {
            nextMods.push('reparaciones-dependencia');
            changed = true;
          }
          if (
            (nextMods.includes('inventario') || nextMods.includes('reparaciones-dependencia')) &&
            !nextMods.includes('entregas-elementos')
          ) {
            nextMods.push('entregas-elementos');
            changed = true;
          }
          return changed ? { ...r, modulosPermitidos: nextMods } : r;
        });
      }
      if (Array.isArray(parsed.usuarios)) {
        parsed.usuarios = parsed.usuarios.map((u: any) => {
          if (!Array.isArray(u.modulosPermitidos)) return u;
          const nextMods = [...u.modulosPermitidos];
          let changed = false;
          if (nextMods.includes('charlas-prevencion') && !nextMods.includes('charlas-academia')) {
            nextMods.push('charlas-academia');
            changed = true;
          }
          if (
            (nextMods.includes('inventario') || nextMods.includes('moviles')) &&
            !nextMods.includes('reparaciones-dependencia')
          ) {
            nextMods.push('reparaciones-dependencia');
            changed = true;
          }
          if (
            (nextMods.includes('inventario') || nextMods.includes('reparaciones-dependencia')) &&
            !nextMods.includes('entregas-elementos')
          ) {
            nextMods.push('entregas-elementos');
            changed = true;
          }
          return changed ? { ...u, modulosPermitidos: nextMods } : u;
        });
      }
      parsed.modulosFoldersStandardizedV4 = true;
      parsed.modulosCharlasAcademiasV5 = true;
      parsed.modulosReparacionesDepV6 = true;
      parsed.modulosEntregasElementosV7 = true;
      modified = true;
    }

    if (!parsed.rolesGranularPermisosV8) {
      if (Array.isArray(parsed.roles)) {
        parsed.roles = parsed.roles.map((r: any) => {
          if (!r || typeof r !== 'object') return r;
          const nextAcc = { ...(r.acciones || {}) };
          if (r.id === 'rol-superusuario') {
            nextAcc.puedeResetearContadores = true;
            nextAcc.puedeEmitirNovedades = true;
            nextAcc.puedeVerDetallePersonal = true;
            nextAcc.puedeEditarPersonal = true;
            nextAcc.puedeVerDetalleGrupos = true;
            nextAcc.puedeEditarGrupos = true;
          } else if (r.id === 'rol-admin') {
            if (typeof nextAcc.puedeResetearContadores !== 'boolean') nextAcc.puedeResetearContadores = false;
            if (typeof nextAcc.puedeEmitirNovedades !== 'boolean') nextAcc.puedeEmitirNovedades = true;
            if (typeof nextAcc.puedeVerDetallePersonal !== 'boolean') nextAcc.puedeVerDetallePersonal = true;
            if (typeof nextAcc.puedeEditarPersonal !== 'boolean') nextAcc.puedeEditarPersonal = true;
            if (typeof nextAcc.puedeVerDetalleGrupos !== 'boolean') nextAcc.puedeVerDetalleGrupos = true;
            if (typeof nextAcc.puedeEditarGrupos !== 'boolean') nextAcc.puedeEditarGrupos = true;
          } else {
            if (typeof nextAcc.puedeResetearContadores !== 'boolean') nextAcc.puedeResetearContadores = false;
            if (typeof nextAcc.puedeEmitirNovedades !== 'boolean') {
              nextAcc.puedeEmitirNovedades = r.id !== 'rol-solo-lectura';
            }
            if (typeof nextAcc.puedeVerDetallePersonal !== 'boolean') nextAcc.puedeVerDetallePersonal = false;
            if (typeof nextAcc.puedeEditarPersonal !== 'boolean') nextAcc.puedeEditarPersonal = false;
            if (typeof nextAcc.puedeVerDetalleGrupos !== 'boolean') nextAcc.puedeVerDetalleGrupos = false;
            if (typeof nextAcc.puedeEditarGrupos !== 'boolean') nextAcc.puedeEditarGrupos = false;
          }
          return { ...r, acciones: nextAcc };
        });
      }
      if (Array.isArray(parsed.usuarios)) {
        parsed.usuarios = parsed.usuarios.map((u: any) => {
          if (!u || typeof u !== 'object') return u;
          if (String(u.rol || '').toLowerCase() === 'superusuario') {
            return {
              ...u,
              puedeResetearContadores: true,
              puedeEmitirNovedades: true,
              puedeVerDetallePersonal: true,
              puedeEditarPersonal: true,
              puedeVerDetalleGrupos: true,
              puedeEditarGrupos: true,
            };
          }
          if (u.rol === 'Administrador') {
            return {
              ...u,
              puedeVerDetallePersonal:
                typeof u.puedeVerDetallePersonal === 'boolean' ? u.puedeVerDetallePersonal : true,
              puedeEditarPersonal:
                typeof u.puedeEditarPersonal === 'boolean' ? u.puedeEditarPersonal : true,
              puedeVerDetalleGrupos:
                typeof u.puedeVerDetalleGrupos === 'boolean' ? u.puedeVerDetalleGrupos : true,
              puedeEditarGrupos:
                typeof u.puedeEditarGrupos === 'boolean' ? u.puedeEditarGrupos : true,
            };
          }
          return u;
        });
      }
      parsed.rolesGranularPermisosV8 = true;
      modified = true;
    }

    if (modified) {
      saveDatabase(parsed);
    }

    cachedDb = parsed;
    return parsed;
  } catch (err) {
    console.error('[Sis.Pol. DB] Error inicializando migraciones de base de datos:', err);
    throw err;
  }
}

export function saveDatabase(data: SispolDatabase): void {
  try {
    ensureSecureDataDir();
    data.lastUpdated = new Date().toISOString();
    data._dbHmac = computeDbHmac(data);
    const tmpFile = `${DB_FILE}.tmp.${Date.now()}.${crypto.randomBytes(3).toString('hex')}`;
    fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
    try {
      fs.chmodSync(DB_FILE, 0o600);
    } catch {
      // ignore
    }
    cachedDb = data;
  } catch (err) {
    console.error('[Sis.Pol. DB] Error guardando base de datos:', err);
    throw err;
  }
}

export function getDatabase(): SispolDatabase {
  return initDatabase();
}

export function saveItem(collection: keyof SispolDatabase, item: any): SispolDatabase {
  const db = initDatabase();
  if (!Array.isArray(db[collection])) {
    (db[collection] as any) = [];
  }

  const list = db[collection] as any[];
  const idKey = item.id ? 'id' : item.username ? 'username' : 'id';
  const existingIdx = list.findIndex((x) => x[idKey] === item[idKey]);

  if (existingIdx >= 0) {
    list[existingIdx] = { ...list[existingIdx], ...item };
  } else {
    list.unshift(item);
  }

  saveDatabase(db);
  return db;
}

export function deleteItem(collection: keyof SispolDatabase, id: string): SispolDatabase {
  const db = initDatabase();
  if (Array.isArray(db[collection])) {
    const list = db[collection] as any[];
    const filtered = list.filter((x) => x.id !== id && x.username !== id);
    (db[collection] as any) = filtered;
    saveDatabase(db);
  }
  return db;
}

export function wipeOperationalData(): SispolDatabase {
  const db = initDatabase();
  // Vaciar solo las tablas operativas, preservando cuentas, delegaciones, config y auditoría
  db.personal = [];
  db.grupos = [];
  db.expedientes = [];
  db.casosFaltaOficio = [];
  db.moviles = [];
  db.reparaciones = [];
  db.recargos = [];
  db.partesGuardia = [];
  db.inspeccionesOculares = [];
  db.forenses = [];
  db.licenciados = [];
  db.informesTecnicos = [];
  db.intervenciones = [];
  db.accidentologia = [];
  db.folios = [];
  db.novedadesDelegaciones = [];
  db.charlasPrevencion = [];
  db.charlasAcademia = [];
  db.licenciasPoliciales = [];
  db.saldosLicencias = [];
  db.memosNotas = [];
  db.inventarioBienes = [];
  db.actasCambioJefe = [];
  db.reparacionesDependencia = [];
  db.entregasElementos = [];
  db.elementosDisponibles = [];

  saveDatabase(db);
  return db;
}

export function getDatabaseStatus() {
  const db = initDatabase();
  const counts: Record<string, number> = {};
  for (const [key, val] of Object.entries(db)) {
    if (Array.isArray(val)) {
      counts[key] = val.length;
    }
  }

  let fileSize = 0;
  if (fs.existsSync(DB_FILE)) {
    fileSize = fs.statSync(DB_FILE).size;
  }

  return {
    filePath: DB_FILE,
    fileSizeBytes: fileSize,
    lastUpdated: db.lastUpdated,
    counts,
  };
}
