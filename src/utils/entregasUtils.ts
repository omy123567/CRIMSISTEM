import { DelegacionPolicial, UsuarioSistema } from '../types/police';
import { getCrudPermissions } from './permisosUtils';

export const SECTORES_DEPENDENCIA_DEFAULT: string[] = [
  'Guardia de Prevención',
  'Oficina de Sumarios y Judiciales',
  'Sala de Pericias / Laboratorio',
  'Oficina de Accidentología Vial',
  'Oficina de Criminalística',
  'Oficina de Fotografía / Cibercrimen',
  'Jefatura / Secretaría',
  'Sanitarios y Vestuarios',
  'Cocina / Comedor',
  'Parque Automotor / Cochera',
  'Instalación Eléctrica y Tableros',
  'Techos, Desagües y Mampostería',
  'Patio y Perímetro Exterior',
  'Climatización / Aires Acondicionados',
];

export const TIPOS_ELEMENTO_ENTREGA_DEFAULT: string[] = [
  'Descartables y Bioseguridad',
  'Higiene y Desinfección',
  'Soportes Ópticos (CD / DVD)',
  'Papelería y Librería',
  'Insumos Periciales y Reactivos',
  'Insumos Informáticos',
  'Indumentaria y Protección',
  'Otros Insumos',
];

export const TALLAS_ELEMENTO_DEFAULT: string[] = [
  'XS',
  'S',
  'M',
  'L',
  'XL',
  'XXL',
  'XXXL',
  'Única',
];

export const ELEMENTOS_POR_CATEGORIA_DEFAULT: Record<string, string[]> = {
  'Descartables y Bioseguridad': [
    'Guantes de Látex - Talle S',
    'Guantes de Látex - Talle M',
    'Guantes de Látex - Talle L',
    'Guantes de Látex - Talle XL',
    'Guantes de Nitrilo - Talle S',
    'Guantes de Nitrilo - Talle M',
    'Guantes de Nitrilo - Talle L',
    'Guantes de Nitrilo - Talle XL',
    'Traje Biológico / Tyvek - Talle S',
    'Traje Biológico / Tyvek - Talle M',
    'Traje Biológico / Tyvek - Talle L',
    'Traje Biológico / Tyvek - Talle XL',
    'Traje Biológico / Tyvek - Talle XXL',
    'Barbijos / Mascarillas Descartables',
    'Barbijos N95 / KN95',
    'Cofias Descartables',
    'Cubrezapatos / Botas Descartables',
    'Antiparras de Protección',
    'Bolsas de Residuos Patológicos',
  ],
  'Higiene y Desinfección': [
    'Alcohol Líquido 70%',
    'Alcohol Líquido 96%',
    'Alcohol en Gel',
    'Lavandina / Hipoclorito',
    'Desinfectante de Superficies',
    'Jabón Líquido Antibacterial',
    'Rolletes / Toallas de Papel',
    'Bolsas de Residuos Consorcio',
  ],
  'Soportes Ópticos (CD / DVD)': [
    'Discos CD-R (Tubo / Pack)',
    'Discos DVD-R (Tubo / Pack)',
    'Sobres para Discos CD/DVD',
    'Estuches / Cajas para CD/DVD',
  ],
  'Papelería y Librería': [
    'Resma de Hojas A4',
    'Resma de Hojas Oficio',
    'Sobres Papel Madera / Oficio',
    'Carpetas / Biblioratos',
    'Lapiceras / Marcadores',
    'Cuadernos / Actas',
  ],
  'Insumos Periciales y Reactivos': [
    'Bolsas de Residuos / Evidencia',
    'Precintos y Fajas de Seguridad',
    'Sobres Kraft para Evidencia',
    'Hisopos Estériles',
    'Reactivos Reveladores de Huellas',
    'Cinta de Embalar / Seguridad',
  ],
  'Insumos Informáticos': [
    'Tóner / Tinta de Impresora',
    'Pendrive / Memoria USB',
    'Disco Externo / SSD',
    'Cables / Adaptadores',
  ],
  'Indumentaria y Protección': [
    'Chaleco Reflectivo - Talle M',
    'Chaleco Reflectivo - Talle L',
    'Chaleco Reflectivo - Talle XL',
    'Guantes de Trabajo / Tácticos',
    'Botines / Calzado de Seguridad',
    'Capas / Pilotos de Lluvia',
  ],
  'Otros Insumos': [],
};

export const ELEMENTOS_SUGERIDOS_ENTREGA: string[] = Array.from(
  new Set(Object.values(ELEMENTOS_POR_CATEGORIA_DEFAULT).flat())
);

export const OFICINAS_CENTRAL_SUGERIDAS: string[] = [
  'Dirección General / Jefatura',
  'Secretaría General',
  'División Criminalística',
  'División Accidentología Vial',
  'División Investigación Cibercrimen',
  'Laboratorio Pericial / Química Legal',
  'Oficina de Fotografía y Planimetría',
  'Oficina de Balística y Rastros',
  'Área Forense y Médica',
  'Mayoría / Administración y Logística',
  'Guardia de Prevención Central',
];

export const UNIDADES_ENTREGA_DEFAULT: string[] = [
  'Unidades',
  'Cajas',
  'Paquetes',
  'Litros',
  'Botellas',
  'Bidones',
  'Tubos',
  'Resmas',
  'Kits',
  'Pares',
];

export function getElementosPorCategoriaMap(config?: {
  tiposElementosCatalogo?: string[];
  elementosPorCategoriaCatalogo?: Record<string, string[]>;
}): Record<string, string[]> {
  const result: Record<string, string[]> = {};

  const categoriasBase = Array.isArray(config?.tiposElementosCatalogo) && config!.tiposElementosCatalogo.length > 0
    ? config!.tiposElementosCatalogo
    : TIPOS_ELEMENTO_ENTREGA_DEFAULT;

  const customMap = config?.elementosPorCategoriaCatalogo;
  const hasCustomMap = customMap && typeof customMap === 'object' && Object.keys(customMap).length > 0;

  // Primero cargamos lo configurado por el usuario si existe, o los defaults
  if (hasCustomMap) {
    Object.entries(customMap!).forEach(([cat, items]) => {
      const cleanCat = String(cat || '').trim();
      if (!cleanCat) return;
      const seen = new Set<string>();
      const list: string[] = [];
      (Array.isArray(items) ? items : []).forEach((it) => {
        const cleanIt = String(it || '').trim();
        if (!cleanIt) return;
        const k = cleanIt.toLowerCase();
        if (!seen.has(k)) {
          seen.add(k);
          list.push(cleanIt);
        }
      });
      result[cleanCat] = list;
    });
  } else {
    Object.entries(ELEMENTOS_POR_CATEGORIA_DEFAULT).forEach(([cat, items]) => {
      result[cat] = [...items];
    });
  }

  // Aseguramos que toda categoría presente en tiposElementosCatalogo exista como clave
  categoriasBase.forEach((cat) => {
    const cleanCat = String(cat || '').trim();
    if (!cleanCat) return;
    if (!(cleanCat in result)) {
      const foundKey = Object.keys(result).find((k) => k.toLowerCase() === cleanCat.toLowerCase());
      if (!foundKey) {
        result[cleanCat] = ELEMENTOS_POR_CATEGORIA_DEFAULT[cleanCat]
          ? [...ELEMENTOS_POR_CATEGORIA_DEFAULT[cleanCat]]
          : [];
      }
    }
  });

  return result;
}

export function getElementosDeCategoria(
  config:
    | {
        tiposElementosCatalogo?: string[];
        elementosPorCategoriaCatalogo?: Record<string, string[]>;
        elementosEntregaCatalogo?: string[];
      }
    | undefined,
  categoria: string
): string[] {
  const cleanCat = String(categoria || '').trim();
  if (!cleanCat) return [];
  const map = getElementosPorCategoriaMap(config);
  const exact = map[cleanCat];
  if (Array.isArray(exact)) return exact;
  const matchedKey = Object.keys(map).find(
    (k) => k.toLowerCase() === cleanCat.toLowerCase()
  );
  if (matchedKey) return map[matchedKey];
  return [];
}

function normalizeText(value?: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function esDelegacionDireccionGeneral(
  delegacion?: DelegacionPolicial | null,
  delegacionId?: string
): boolean {
  const idNorm = normalizeText(delegacion?.id || delegacionId);
  if (idNorm === 'del-formosa-central') return true;

  const nombre = normalizeText(delegacion?.nombre);
  const unidadRegional = normalizeText(delegacion?.unidadRegional);
  const siglas = normalizeText(delegacion?.siglas);

  if (
    nombre.includes('direccion general') ||
    nombre.includes('sede central') ||
    nombre.includes('central')
  ) {
    return true;
  }

  if (
    unidadRegional.includes('direccion general') &&
    unidadRegional.includes('central')
  ) {
    return true;
  }

  if (siglas === 'dgpc' || siglas === 'dgpc-central' || siglas === 'dg') {
    return true;
  }

  return false;
}

export function puedeUsuarioEmitirEntregas(
  user?: UsuarioSistema | null,
  delegacionesList: DelegacionPolicial[] = [],
  activeDelegacionId?: string
): boolean {
  if (!user) return false;
  if (user.rol === 'superusuario') return true;

  const perms = getCrudPermissions(user);
  if (perms.isSoloLectura) return false;
  if (!perms.canCreate && !perms.canEdit) return false;

  const hasExplicitPermission = Boolean(
    user.puedeEntregarElementos || user.accionesPersonalizadas?.puedeEntregarElementos
  );
  if (hasExplicitPermission) return true;

  const targetDelId = activeDelegacionId || user.delegacionId;
  const userDel = delegacionesList.find((d) => d.id === user.delegacionId) || null;
  const activeDel = delegacionesList.find((d) => d.id === targetDelId) || null;

  return (
    esDelegacionDireccionGeneral(activeDel, targetDelId) &&
    esDelegacionDireccionGeneral(userDel, user.delegacionId)
  );
}

const RANK_PREFIX_REGEX =
  /^(?:comisario\s+general|comisario\s+mayor|comisario\s+inspector|comisario|subcomisario|crio\.?\s*(?:gral\.?|my\.?|insp\.?)?|subcrio\.?|oficial\s+principal|oficial\s+inspector|oficial\s+subinspector|oficial\s+ayudante|of\.?\s*(?:ppal\.?|insp\.?|subinsp\.?|ayte\.?)?|suboficial\s+mayor|suboficial\s+principal|subof\.?\s*(?:my\.?|ppal\.?)?|sargento\s+ayudante|sargento\s+1[°ºo]?|sargento|sgto\.?\s*(?:ayte\.?|1[°ºo]?)?|cabo\s+1[°ºo]?|cabo|agente|agte\.?|lic\.?|dr\.?|dra\.?|ing\.?)\s+/i;

export function generarUsernameDesdeNombre(
  apellidoYNombre: string,
  existingUsernames: string[] = [],
  excludeUsername?: string
): string {
  let clean = String(apellidoYNombre || '').trim();
  // Strip one or more leading rank/title prefixes
  for (let i = 0; i < 2; i++) {
    clean = clean.replace(RANK_PREFIX_REGEX, '').trim();
  }

  const normalized = clean
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .trim();

  const words = normalized.split(/\s+/).filter(Boolean);
  let base = 'usuario.pol';

  if (words.length >= 2) {
    const first = words[0].slice(0, 16);
    const second = words[words.length - 1].slice(0, 16);
    base = `${first}.${second}`;
  } else if (words.length === 1) {
    base = words[0].slice(0, 20);
  }

  const taken = new Set(
    existingUsernames
      .map((u) => u.trim().toLowerCase())
      .filter((u) => u && u !== (excludeUsername || '').trim().toLowerCase())
  );

  if (!taken.has(base)) {
    return base;
  }

  let suffix = 2;
  while (taken.has(`${base}${suffix}`)) {
    suffix++;
  }
  return `${base}${suffix}`;
}

export function generarPasswordSegura(length = 10): string {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;

  const getRandomInt = (max: number): number => {
    if (typeof window !== 'undefined' && window.crypto && window.crypto.getRandomValues) {
      const arr = new Uint32Array(1);
      window.crypto.getRandomValues(arr);
      return arr[0] % max;
    }
    return Math.floor(Math.random() * max);
  };

  const chars: string[] = [
    upper[getRandomInt(upper.length)],
    lower[getRandomInt(lower.length)],
    digits[getRandomInt(digits.length)],
    symbols[getRandomInt(symbols.length)],
  ];

  const targetLen = Math.max(8, length);
  while (chars.length < targetLen) {
    chars.push(all[getRandomInt(all.length)]);
  }

  // Fisher-Yates shuffle
  for (let i = chars.length - 1; i > 0; i--) {
    const j = getRandomInt(i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}
