import { Personal } from '../types/police';

export interface LicenciaCategoriaOption {
  id: string;
  value: string;
  title: string;
  description: string;
  icon: 'bike' | 'car' | 'shield' | 'truck' | 'machinery';
}

export const LICENCIA_CATEGORIAS_OPTIONS: LicenciaCategoriaOption[] = [
  {
    id: 'A',
    value: 'Motocicleta (Clase A)',
    title: 'Motocicleta (Clase A)',
    description: 'Motos, ciclomotores y triciclos',
    icon: 'bike',
  },
  {
    id: 'B',
    value: 'Automóvil / Pick-up (Clase B)',
    title: 'Automóvil / Pick-up (Clase B)',
    description: 'Autos, utilitarios y camionetas (hasta 3.500 kg)',
    icon: 'car',
  },
  {
    id: 'D',
    value: 'Vehículos de Seguridad / Emergencia (Clase D)',
    title: 'Vehículos de Seguridad / Emergencia (Clase D)',
    description: 'Patrulleros, vehículos oficiales de seguridad y emergencia',
    icon: 'shield',
  },
  {
    id: 'C',
    value: 'Camión / Carga (Clase C)',
    title: 'Camión / Carga (Clase C)',
    description: 'Transporte de carga y camiones sin acoplado',
    icon: 'truck',
  },
  {
    id: 'EG',
    value: 'Articulados / Maquinaria (Clase E/G)',
    title: 'Articulados / Maquinaria (Clase E/G)',
    description: 'Vehículos articulados, acoplados o maquinaria especial',
    icon: 'machinery',
  },
];

export function normalizeCompareText(value?: string): string {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function dedupeStringList(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  items.forEach((raw) => {
    const clean = String(raw || '').trim();
    if (!clean) return;
    const key = normalizeCompareText(clean);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(clean);
    }
  });
  return result;
}

export function parseLicenciaCategorias(
  personal?: Pick<Personal, 'licenciaCategorias' | 'licenciaCategoria'> | null
): string[] {
  if (!personal) return [];
  if (Array.isArray(personal.licenciaCategorias) && personal.licenciaCategorias.length > 0) {
    return dedupeStringList(personal.licenciaCategorias);
  }
  const raw = String(personal.licenciaCategoria || '').trim();
  if (!raw) return [];

  // Mapear valores legacy (ej. "B1 Particular Autos", "A1 / A2 Motovehículos", etc.)
  const matched: string[] = [];
  const normRaw = normalizeCompareText(raw);
  const parts = raw.split(',').map((s) => s.trim()).filter(Boolean);

  for (const part of parts) {
    const exact = LICENCIA_CATEGORIAS_OPTIONS.find(
      (opt) => normalizeCompareText(opt.value) === normalizeCompareText(part)
    );
    if (exact) {
      matched.push(exact.value);
      continue;
    }
    const nPart = normalizeCompareText(part);
    if (nPart.includes('moto') || /^a[12]?\b/.test(nPart)) matched.push(LICENCIA_CATEGORIAS_OPTIONS[0].value);
    else if (nPart.includes('auto') || nPart.includes('particular') || nPart.includes('pick') || /^b[12]?\b/.test(nPart)) matched.push(LICENCIA_CATEGORIAS_OPTIONS[1].value);
    else if (nPart.includes('seguridad') || nPart.includes('emergencia') || nPart.includes('policial') || /^d[12]?\b/.test(nPart)) matched.push(LICENCIA_CATEGORIAS_OPTIONS[2].value);
    else if (nPart.includes('camion') || nPart.includes('carga') || /^c[12]?\b/.test(nPart)) matched.push(LICENCIA_CATEGORIAS_OPTIONS[3].value);
    else if (nPart.includes('articulado') || nPart.includes('maquinaria') || /^e\b|^g\b/.test(nPart)) matched.push(LICENCIA_CATEGORIAS_OPTIONS[4].value);
    else if (part) matched.push(part);
  }

  if (matched.length === 0 && normRaw) {
    matched.push(raw);
  }
  return dedupeStringList(matched);
}

export function getLicenciaEstado(fechaVencimiento?: string): {
  status: 'vigente' | 'por-vencer' | 'vencida' | 'sin-fecha';
  label: string;
  sublabel: string;
} {
  if (!fechaVencimiento) {
    return { status: 'sin-fecha', label: 'Sin fecha', sublabel: 'Cargar vencimiento' };
  }
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(`${fechaVencimiento.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(exp.getTime())) {
    return { status: 'sin-fecha', label: 'Sin fecha', sublabel: 'Estado Licencia' };
  }
  const diffDays = Math.round((exp.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return { status: 'vencida', label: 'Vencida', sublabel: `Hace ${Math.abs(diffDays)} d.` };
  }
  if (diffDays <= 30) {
    return {
      status: 'por-vencer',
      label: 'Por vencer',
      sublabel: diffDays === 0 ? 'Vence hoy' : `En ${diffDays} d.`,
    };
  }
  return { status: 'vigente', label: 'Vigente', sublabel: 'Estado Licencia' };
}

export const ARMAMENTO_MODELOS_POR_MARCA: Record<string, string[]> = {
  Bersa: [
    'Thunder 9 Pro',
    'TPR 9',
    'TPR 9C',
    'TPR 9 XT',
    'Thunder 9',
    'Thunder .40 Pro',
    'BP9CC',
    'Thunder .380',
  ],
  Taurus: ['PT 92', 'PT 917', 'TH9', 'G3', 'G2C', 'PT 809', 'Revólver .38'],
  Glock: ['17 Gen 4', '17 Gen 5', '19 Gen 4', '19 Gen 5', '22', '26', '43X'],
  'Browning / FM': ['Hi-Power GP35', 'FM M95 Classic', 'FM M02 AR', 'Detective'],
  'Pietro Beretta': ['92FS', '92A1', 'PX4 Storm', 'APX'],
  CZ: ['75 B', '75 SP-01', 'P-07', 'P-09', 'P-10C'],
  'Sig Sauer': ['P320', 'P226', 'P229', 'SP2022'],
  'Smith & Wesson': ['M&P9', 'M&P40', 'Revólver .38 Special', 'Revólver .357 Magnum'],
  'Heckler & Koch': ['USP', 'VP9', 'MP5'],
  Remington: ['870 Police', '870 Express'],
  Mossberg: ['500', '590', 'Maverick 88'],
  Hatsan: ['Escort AimGuard', 'Escort MP'],
  Rexio: ['SpecOps 12/70', 'Revólver .38'],
};

export const ARMAMENTO_MARCAS_DEFAULT: string[] = Object.keys(ARMAMENTO_MODELOS_POR_MARCA);

export const ARMAMENTO_CALIBRES_DEFAULT: string[] = [
  '9x19 mm',
  '.40 S&W',
  '.45 ACP',
  '.380 ACP',
  '.38 Special',
  '.357 Magnum',
  '12/70 UAB',
  '12/70 Posta de Goma',
  '5.56x45 mm',
  '7.62x51 mm',
];

export const CARGOS_FIRMANTE_DEFAULT: string[] = [
  'Director',
  'Subdirector',
  'Jefe',
  'Segundo Jefe',
  'Jefe de División',
  'Jefe de Delegación',
  'A Cargo de Dependencia',
];

export function esPersonalAdministrativo(p: Personal): boolean {
  const txt = normalizeCompareText(
    `${p.seccionGrupo || ''} ${p.destinoActual || ''} ${p.observaciones || ''}`
  );
  return (
    txt.includes('administrativ') ||
    txt.includes('secretari') ||
    txt.includes('mayoria') ||
    txt.includes('despacho') ||
    txt.includes('mesa de entrada') ||
    txt.includes('oficina')
  );
}
