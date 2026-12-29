import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import mammoth from 'mammoth';
import {
  FileSpreadsheet,
  FileText,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  Building2,
  ArrowRight,
  Download,
  RefreshCw,
} from 'lucide-react';
import {
  ConfiguracionSistema,
  DelegacionPolicial,
  ElementoDisponible,
  InventarioBien,
  Personal,
  UsuarioSistema,
} from '../../types/police';
import { db } from '../../db/database';
import { saveItemToServer } from '../../services/apiService';
import { SearchableSelect } from '../common/SearchableSelect';
import { sortDelegacionesConPrincipal, getPrincipalDelegacionId } from '../../utils/delegacionesUtils';

type TargetImportType = 'personal' | 'elementos-disponibles' | 'inventario';

interface FieldDef {
  key: string;
  label: string;
  required?: boolean;
  aliases: string[];
}

const TARGET_FIELDS: Record<TargetImportType, FieldDef[]> = {
  personal: [
    { key: 'apellidoYNombre', label: 'Apellido y Nombre', required: true, aliases: ['apellido y nombre', 'apellido', 'nombre', 'efectivo', 'personal', 'agente', 'nombres', 'apenom'] },
    { key: 'dni', label: 'DNI', aliases: ['dni', 'nro dni', 'n° dni', 'documento', 'doc', 'cuil'] },
    { key: 'jerarquia', label: 'Jerarquía', aliases: ['jerarquia', 'jerarquía', 'grado', 'rango', 'cargo'] },
    { key: 'plaza', label: 'Plaza / Legajo', aliases: ['plaza', 'legajo', 'nro legajo', 'lp', 'plaza legajo'] },
    { key: 'telefono', label: 'Teléfono', aliases: ['telefono', 'teléfono', 'celular', 'cel', 'tel', 'contacto'] },
    { key: 'email', label: 'Correo', aliases: ['email', 'correo', 'mail'] },
    { key: 'seccionGrupo', label: 'Grupo / Sección', aliases: ['grupo', 'seccion', 'sección', 'guardia', 'brigada', 'area', 'área', 'oficina', 'turno'] },
    { key: 'domicilio', label: 'Domicilio', aliases: ['domicilio', 'direccion', 'dirección', 'barrio'] },
    { key: 'fechaNacimiento', label: 'Fecha Nacimiento', aliases: ['fecha nacimiento', 'fecha de nacimiento', 'nacimiento', 'f nac', 'fnac'] },
    { key: 'estadoCivil', label: 'Estado Civil', aliases: ['estado civil', 'est civil'] },
    { key: 'fechaIngreso', label: 'Fecha de Ingreso a la Institución', aliases: ['fecha de ingreso a la institucion', 'fecha de ingreso', 'fecha ingreso', 'f ingreso', 'ingreso'] },
    { key: 'sexo', label: 'Sexo (M/F)', aliases: ['sexo', 'genero', 'género'] },
    { key: 'estado', label: 'Estado', aliases: ['estado', 'estado de revista', 'situacion', 'situación'] },
    { key: 'licenciaNro', label: 'Licencia de Conducir N°', aliases: ['licencia de conducir n', 'licencia de conducir', 'licencia n', 'nro licencia', 'registro conducir', 'carnet conducir', 'licencia'] },
    { key: 'licenciaCategoria', label: 'Categoría Licencia', aliases: ['categoria licencia', 'categoria habilitada', 'cat licencia', 'categoria'] },
    { key: 'licenciaVencimiento', label: 'Fecha de Vencimiento', aliases: ['fecha de vencimiento', 'fecha vencimiento', 'vencimiento licencia', 'vto licencia', 'vencimiento', 'vto'] },
    { key: 'obraSocialNro', label: 'Obra Social N° / Afiliado', aliases: ['obra social n afiliado', 'obra social n', 'obra social', 'nro afiliado', 'afiliado', 'iosp'] },
    { key: 'credencialNro', label: 'Credencial Policial N°', aliases: ['credencial policial n', 'credencial policial', 'credencial n', 'nro credencial', 'credencial'] },
    { key: 'armamentoProvisto', label: 'Armamento Provisto a Cargo', aliases: ['armamento provisto a cargo', 'armamento provisto', 'armamento', 'arma'] },
    { key: 'armaMarca', label: 'Marca', aliases: ['marca arma', 'arma marca', 'marca'] },
    { key: 'armaModelo', label: 'Modelo', aliases: ['modelo arma', 'arma modelo', 'modelo'] },
    { key: 'armaSerie', label: 'Serie N°', aliases: ['serie n', 'nro serie', 'serie arma', 'arma serie', 'serie armamento', 'serie'] },
    { key: 'armaCalibre', label: 'Calibre', aliases: ['calibre arma', 'arma calibre', 'calibre', 'cal'] },
    { key: 'chalecoSerie', label: 'Chaleco Serie N°', aliases: ['chaleco serie n', 'chaleco serie', 'serie chaleco', 'nro chaleco', 'chaleco'] },
    { key: 'chalecoTalla', label: 'Talla', aliases: ['talla chaleco', 'chaleco talla', 'talle chaleco', 'chaleco talle', 'talla', 'talle'] },
    { key: 'chalecoLote', label: 'Lote', aliases: ['lote chaleco', 'chaleco lote', 'nro lote chaleco', 'lote', 'nro lote'] },
    { key: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'obs', 'notas', 'detalle'] },
  ],
  'elementos-disponibles': [
    { key: 'elemento', label: 'Elemento / Insumo', required: true, aliases: ['elemento', 'insumo', 'nombre', 'articulo', 'artículo', 'producto', 'descripcion', 'descripción'] },
    { key: 'tipo', label: 'Categoría / Tipo', aliases: ['tipo', 'categoria', 'categoría', 'rubro'] },
    { key: 'talla', label: 'Talla / Talle', aliases: ['talla', 'talle', 'medida talle'] },
    { key: 'variante', label: 'Variante / Subtipo', aliases: ['variante', 'subtipo', 'presentacion', 'presentación', 'formato'] },
    { key: 'stockDisponible', label: 'Cantidad / Stock', required: true, aliases: ['cantidad', 'stock', 'disponible', 'cant', 'unidades', 'existencia'] },
    { key: 'unidad', label: 'Unidad de Medida', aliases: ['unidad', 'medida', 'unidad de medida'] },
    { key: 'fechaVencimiento', label: 'Fecha Vencimiento', aliases: ['vencimiento', 'vence', 'fecha vencimiento', 'fv', 'caducidad'] },
    { key: 'lote', label: 'Lote', aliases: ['lote', 'nro lote', 'serie'] },
    { key: 'stockMinimo', label: 'Stock Mínimo', aliases: ['minimo', 'mínimo', 'stock minimo', 'alerta'] },
    { key: 'ubicacionDeposito', label: 'Ubicación Depósito', aliases: ['ubicacion', 'ubicación', 'deposito', 'depósito', 'estante'] },
    { key: 'proveedorOrigen', label: 'Proveedor / Origen', aliases: ['proveedor', 'origen', 'remitente'] },
    { key: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'obs', 'notas'] },
  ],
  inventario: [
    { key: 'descripcion', label: 'Descripción del Bien', required: true, aliases: ['descripcion', 'descripción', 'bien', 'nombre', 'elemento', 'detalle'] },
    { key: 'categoria', label: 'Categoría', aliases: ['categoria', 'categoría', 'tipo', 'rubro'] },
    { key: 'cantidad', label: 'Cantidad', aliases: ['cantidad', 'cant', 'unidades'] },
    { key: 'marca', label: 'Marca', aliases: ['marca'] },
    { key: 'modelo', label: 'Modelo', aliases: ['modelo'] },
    { key: 'nroSerie', label: 'N° Serie', aliases: ['serie', 'nro serie', 'n° serie', 'patrimonio'] },
    { key: 'codigoPatrimonial', label: 'Código Patrimonial', aliases: ['codigo', 'código', 'inventario', 'codigo patrimonial'] },
    { key: 'ubicacion', label: 'Ubicación / Oficina', aliases: ['ubicacion', 'ubicación', 'oficina', 'sector'] },
    { key: 'estado', label: 'Estado', aliases: ['estado', 'condicion', 'condición'] },
    { key: 'observaciones', label: 'Observaciones', aliases: ['observaciones', 'obs', 'notas'] },
  ],
};

function normalizeText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function normalizeDateString(raw: string): string {
  const s = String(raw || '').trim();
  if (!s) return '';
  // Excel numeric date serial
  if (/^\d{5}$/.test(s)) {
    const num = Number(s);
    const utcDays = Math.floor(num - 25569);
    const dt = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(dt.getTime())) {
      return dt.toISOString().slice(0, 10);
    }
  }
  // DD/MM/YYYY or DD-MM-YYYY
  const m = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m) {
    const dd = m[1].padStart(2, '0');
    const mm = m[2].padStart(2, '0');
    let yyyy = m[3];
    if (yyyy.length === 2) yyyy = Number(yyyy) > 30 ? `19${yyyy}` : `20${yyyy}`;
    return `${yyyy}-${mm}-${dd}`;
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  return '';
}

function autoMapColumns(headers: string[], targetType: TargetImportType): Record<string, string> {
  const mapping: Record<string, string> = {};
  const fields = TARGET_FIELDS[targetType];
  const usedCols = new Set<string>();

  // Pasada 1: coincidencias exactas por etiqueta o alias
  for (const field of fields) {
    const nLabel = normalizeText(field.label);
    const found = headers.find((h) => {
      if (usedCols.has(h)) return false;
      const nh = normalizeText(h);
      if (nh === nLabel) return true;
      return field.aliases.some((alias) => nh === normalizeText(alias));
    });
    if (found) {
      mapping[field.key] = found;
      usedCols.add(found);
    }
  }

  // Pasada 2: coincidencias parciales (evitando colisión con "chaleco serie" vs "serie")
  for (const field of fields) {
    if (mapping[field.key]) continue;
    const found = headers.find((h) => {
      if (usedCols.has(h)) return false;
      const nh = normalizeText(h);
      if (field.key === 'armaSerie' && nh.includes('chaleco')) return false;
      return field.aliases.some((alias) => {
        const na = normalizeText(alias);
        return nh.includes(na) || na.includes(nh);
      });
    });
    if (found) {
      mapping[field.key] = found;
      usedCols.add(found);
    }
  }
  return mapping;
}

function parseJerarquiaFromLine(line: string, jerarquias: string[]): { jerarquia: string; nombre: string } {
  const clean = line.replace(/^[\d]+[.)\-\s]+/, '').trim();
  const ordered = [...jerarquias].sort((a, b) => b.length - a.length);
  const normLine = normalizeText(clean);
  for (const j of ordered) {
    const nj = normalizeText(j);
    if (normLine.startsWith(nj + ' ')) {
      return {
        jerarquia: j,
        nombre: clean.slice(j.length).replace(/^[\s\-.:]+/, '').trim(),
      };
    }
  }
  return { jerarquia: '', nombre: clean };
}

interface ImportarDocumentosPanelProps {
  config: ConfiguracionSistema;
  delegacionesList: DelegacionPolicial[];
  activeDelegacionId: string;
  currentUser?: UsuarioSistema;
  onReloadAllData: () => void;
}

export const ImportarDocumentosPanel: React.FC<ImportarDocumentosPanelProps> = ({
  config,
  delegacionesList,
  activeDelegacionId,
  currentUser,
  onReloadAllData,
}) => {
  const sortedDelegaciones = useMemo(
    () => sortDelegacionesConPrincipal(delegacionesList),
    [delegacionesList]
  );
  const [targetType, setTargetType] = useState<TargetImportType>('personal');
  const [targetDelegacionId, setTargetDelegacionId] = useState<string>(
    activeDelegacionId && activeDelegacionId !== 'todas'
      ? activeDelegacionId
      : getPrincipalDelegacionId(delegacionesList)
  );
  const [fileName, setFileName] = useState<string>('');
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [selectedRows, setSelectedRows] = useState<Set<number>>(new Set());
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [skipDuplicates, setSkipDuplicates] = useState(true);
  const [isParsing, setIsParsing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [status, setStatus] = useState<{ text: string; isError?: boolean } | null>(null);
  const [existingDnis, setExistingDnis] = useState<Set<string>>(new Set());

  const fields = TARGET_FIELDS[targetType];

  const handleChangeTargetType = (next: TargetImportType) => {
    setTargetType(next);
    if (headers.length > 0) {
      setMapping(autoMapColumns(headers, next));
    }
    setStatus(null);
  };

  const loadParsedMatrix = async (matrix: string[][], sourceName: string) => {
    const nonEmpty = matrix.filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));
    if (nonEmpty.length === 0) {
      setStatus({ text: 'No se encontraron datos válidos en el archivo seleccionado.', isError: true });
      return;
    }

    const rawHeaders = nonEmpty[0].map((c, idx) => String(c ?? '').trim() || `Columna ${idx + 1}`);
    const dataRows = nonEmpty.slice(1).map((r) => {
      const obj: Record<string, string> = {};
      rawHeaders.forEach((h, idx) => {
        obj[h] = String(r[idx] ?? '').trim();
      });
      return obj;
    });

    if (targetType === 'personal') {
      const currentPersonal = await db.personal.toArray();
      setExistingDnis(
        new Set(
          currentPersonal
            .map((p) => String(p.dni || '').replace(/\D/g, ''))
            .filter((d) => d.length >= 6)
        )
      );
    }

    setFileName(sourceName);
    setHeaders(rawHeaders);
    setRows(dataRows);
    setSelectedRows(new Set(dataRows.map((_, i) => i)));
    setMapping(autoMapColumns(rawHeaders, targetType));
    setStatus({
      text: `Se detectaron ${dataRows.length} fila(s) en "${sourceName}". Revise el mapeo de columnas y confirme la importación.`,
    });
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsParsing(true);
    setStatus(null);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      if (ext === 'xlsx' || ext === 'xls' || ext === 'csv') {
        const buffer = await file.arrayBuffer();
        const workbook = XLSX.read(buffer, { type: 'array' });
        const firstSheet = workbook.SheetNames[0];
        if (!firstSheet) throw new Error('El archivo Excel no contiene hojas.');
        const sheet = workbook.Sheets[firstSheet];
        const matrix = XLSX.utils.sheet_to_json<string[]>(sheet, {
          header: 1,
          raw: false,
          defval: '',
        });
        await loadParsedMatrix(matrix, file.name);
      } else if (ext === 'docx') {
        const buffer = await file.arrayBuffer();
        // Primero intentamos extraer tablas desde HTML generado por Mammoth
        const htmlResult = await mammoth.convertToHtml({ arrayBuffer: buffer });
        const parser = new DOMParser();
        const doc = parser.parseFromString(htmlResult.value, 'text/html');
        const tables = doc.querySelectorAll('table');

        if (tables.length > 0) {
          const matrix: string[][] = [];
          tables.forEach((tbl, tIdx) => {
            const trs = tbl.querySelectorAll('tr');
            trs.forEach((tr, rIdx) => {
              const cells = Array.from(tr.querySelectorAll('th, td')).map((c) =>
                (c.textContent || '').replace(/\s+/g, ' ').trim()
              );
              if (tIdx > 0 && rIdx === 0 && matrix.length > 0) return;
              if (cells.some(Boolean)) matrix.push(cells);
            });
          });
          if (matrix.length > 1) {
            await loadParsedMatrix(matrix, file.name);
            return;
          }
        }

        // Si no hay tabla en el Word, extraemos líneas de texto y detectamos delimitadores o jerarquías
        const textResult = await mammoth.extractRawText({ arrayBuffer: buffer });
        const lines = textResult.value
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);

        if (lines.length === 0) {
          throw new Error('El documento Word no contiene texto legible.');
        }

        const hasTabOrSemi = lines.filter((l) => l.includes('\t') || l.includes(';') || l.includes('|')).length >= Math.min(2, lines.length);
        if (hasTabOrSemi) {
          const sep = lines[0].includes('\t') ? '\t' : lines[0].includes(';') ? ';' : '|';
          const matrix = lines.map((l) => l.split(sep).map((c) => c.trim()));
          await loadParsedMatrix(matrix, file.name);
        } else {
          // Lista simple de personal (una persona por línea)
          const matrix: string[][] = [['Jerarquía', 'Apellido y Nombre', 'DNI']];
          lines.forEach((line) => {
            const dniMatch = line.match(/\b(\d{1,2}\.?\d{3}\.?\d{3})\b/);
            const dni = dniMatch ? dniMatch[1].replace(/\./g, '') : '';
            const sinDni = dniMatch ? line.replace(dniMatch[0], '').replace(/[,\-\s]+$/g, '').trim() : line;
            const parsed = parseJerarquiaFromLine(sinDni, config.jerarquias || []);
            if (parsed.nombre) {
              matrix.push([parsed.jerarquia, parsed.nombre, dni]);
            }
          });
          await loadParsedMatrix(matrix, file.name);
        }
      } else if (ext === 'txt') {
        const text = await file.text();
        const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
        const sep = lines[0]?.includes('\t') ? '\t' : lines[0]?.includes(';') ? ';' : ',';
        const matrix = lines.map((l) => l.split(sep).map((c) => c.trim()));
        await loadParsedMatrix(matrix, file.name);
      } else {
        setStatus({
          text: 'Formato no soportado. Use archivos Excel (.xlsx, .xls), CSV (.csv), Word (.docx) o texto (.txt).',
          isError: true,
        });
      }
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'No se pudo leer el archivo seleccionado.',
        isError: true,
      });
    } finally {
      setIsParsing(false);
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    const headersRow = fields.map((f) => f.label);
    const sampleRow =
      targetType === 'personal'
        ? [
            'PEREZ Juan Carlos',
            '34567890',
            'Oficial Principal',
            '1234',
            '3704123456',
            'jperez@policia.gov.ar',
            'Guardia A',
            'Av. 25 de Mayo 123',
            '1990-05-14',
            'Soltero/a',
            '2015-03-01',
            'M',
            'Activo',
            'B-34567890',
            'B1 Particular',
            '2029-05-14',
            'IOSP-192834',
            'POL-0892',
            'Bersa Thunder 9 Pro',
            'Bersa',
            'Thunder 9 Pro',
            'F92810',
            '9x19 mm',
            'RB2-9901',
            'M',
            'L-2026-04',
            '',
          ]
        : targetType === 'elementos-disponibles'
        ? ['Guantes de Látex - Talle M', 'Descartables y Bioseguridad', 'M', 'Caja x 100 un.', '50', 'Cajas', '2027-06-30', 'LOT-2026-01', '10', 'Depósito Central', 'Dirección Logística', '']
        : ['Escritorio de Melamina', 'Mobiliario', '2', 'N/A', 'Standard', '', 'INV-001', 'Oficina Central', 'Bueno', ''];
    const ws = XLSX.utils.aoa_to_sheet([headersRow, sampleRow]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Plantilla');
    XLSX.writeFile(wb, `plantilla_${targetType}.xlsx`);
  };

  const getValue = (row: Record<string, string>, key: string): string => {
    const col = mapping[key];
    return col ? String(row[col] || '').trim() : '';
  };

  const handleImport = async () => {
    const requiredMissing = fields.filter((f) => f.required && !mapping[f.key]);
    if (requiredMissing.length > 0) {
      setStatus({
        text: `Debe asignar las columnas obligatorias: ${requiredMissing.map((f) => f.label).join(', ')}.`,
        isError: true,
      });
      return;
    }

    const indices = Array.from(selectedRows).sort((a, b) => a - b);
    if (indices.length === 0) {
      setStatus({ text: 'Seleccione al menos una fila para importar.', isError: true });
      return;
    }

    setIsSaving(true);
    let importedCount = 0;
    let skippedCount = 0;
    const now = new Date().toISOString();
    const targetDel = delegacionesList.find((d) => d.id === targetDelegacionId);

    try {
      if (targetType === 'personal') {
        const seenDnis = new Set(existingDnis);
        const batch: Personal[] = [];
        for (const idx of indices) {
          const row = rows[idx];
          const nombre = getValue(row, 'apellidoYNombre');
          if (!nombre) {
            skippedCount++;
            continue;
          }
          const rawDni = getValue(row, 'dni').replace(/\D/g, '');
          if (skipDuplicates && rawDni && seenDnis.has(rawDni)) {
            skippedCount++;
            continue;
          }
          if (rawDni) seenDnis.add(rawDni);

          const sexoRaw = getValue(row, 'sexo').toUpperCase();
          const sexo: 'M' | 'F' | 'Otro' = sexoRaw.startsWith('F')
            ? 'F'
            : sexoRaw.startsWith('M')
            ? 'M'
            : 'M';

          const armamentoProvisto = getValue(row, 'armamentoProvisto');
          const armaMarcaRaw = getValue(row, 'armaMarca');
          const armaModeloRaw = getValue(row, 'armaModelo');
          const credencialRaw = getValue(row, 'credencialNro');

          const person: Personal = {
            id: `per-imp-${Date.now()}-${idx}`,
            apellidoYNombre: nombre,
            dni: rawDni || getValue(row, 'dni'),
            sexo,
            jerarquia: getValue(row, 'jerarquia') || config.jerarquias?.[0] || 'Agente',
            plaza: getValue(row, 'plaza'),
            fechaNacimiento: normalizeDateString(getValue(row, 'fechaNacimiento')),
            fechaIngreso: normalizeDateString(getValue(row, 'fechaIngreso')) || undefined,
            estadoCivil: getValue(row, 'estadoCivil'),
            domicilio: getValue(row, 'domicilio'),
            email: getValue(row, 'email'),
            telefono: getValue(row, 'telefono'),
            seccionGrupo: getValue(row, 'seccionGrupo') || '',
            estado: (getValue(row, 'estado') as Personal['estado']) || 'Activo',
            licenciaNro: getValue(row, 'licenciaNro'),
            licenciaCategoria: getValue(row, 'licenciaCategoria'),
            licenciaVencimiento: normalizeDateString(getValue(row, 'licenciaVencimiento')),
            obraSocialNro: getValue(row, 'obraSocialNro'),
            credencialNro: credencialRaw || getValue(row, 'plaza'),
            armamento: {
              marca: armaMarcaRaw || armamentoProvisto,
              modelo: armaModeloRaw,
              serieNro: getValue(row, 'armaSerie'),
              calibre: getValue(row, 'armaCalibre'),
              secuestradoORetenido: false,
            },
            chaleco: {
              serieNro: getValue(row, 'chalecoSerie'),
              talla: getValue(row, 'chalecoTalla'),
              lote: getValue(row, 'chalecoLote') || undefined,
              secuestradoORetenido: false,
            },
            observaciones: getValue(row, 'observaciones'),
            delegacionId: targetDelegacionId,
            createdAt: now,
            updatedAt: now,
          };
          batch.push(person);
        }
        if (batch.length > 0) {
          await db.personal.bulkPut(batch);
          for (const item of batch) {
            await saveItemToServer('personal', item).catch(() => {});
          }
        }
        importedCount = batch.length;
      } else if (targetType === 'elementos-disponibles') {
        const batch: ElementoDisponible[] = [];
        for (const idx of indices) {
          const row = rows[idx];
          const nombre = getValue(row, 'elemento');
          if (!nombre) {
            skippedCount++;
            continue;
          }
          const cant = Math.max(0, Number(getValue(row, 'stockDisponible').replace(',', '.')) || 0);
          const min = Number(getValue(row, 'stockMinimo').replace(',', '.')) || 0;
          const elem: ElementoDisponible = {
            id: `eldisp-imp-${Date.now()}-${idx}`,
            tipo: getValue(row, 'tipo') || config.tiposElementosCatalogo?.[0] || 'Insumos Generales',
            elemento: nombre,
            talla: getValue(row, 'talla') || undefined,
            variante: getValue(row, 'variante') || undefined,
            lote: getValue(row, 'lote') || undefined,
            stockTotalIngresado: cant,
            stockDisponible: cant,
            unidad: getValue(row, 'unidad') || config.unidadesMedidaCatalogo?.[0] || 'Unidades',
            stockMinimo: min || undefined,
            fechaIngreso: now.slice(0, 10),
            fechaVencimiento: normalizeDateString(getValue(row, 'fechaVencimiento')) || undefined,
            ubicacionDeposito: getValue(row, 'ubicacionDeposito') || undefined,
            proveedorOrigen: getValue(row, 'proveedorOrigen') || undefined,
            observaciones: getValue(row, 'observaciones') || undefined,
            delegacionId: targetDelegacionId,
            delegacionNombre: targetDel?.nombre,
            creadoPorUsuario: currentUser?.apellidoYNombre || currentUser?.username,
            createdAt: now,
            updatedAt: now,
          };
          batch.push(elem);
        }
        if (batch.length > 0) {
          await db.elementosDisponibles.bulkPut(batch);
          for (const item of batch) {
            await saveItemToServer('elementosDisponibles', item).catch(() => {});
          }
        }
        importedCount = batch.length;
      } else {
        const batch: InventarioBien[] = [];
        for (const idx of indices) {
          const row = rows[idx];
          const desc = getValue(row, 'descripcion');
          if (!desc) {
            skippedCount++;
            continue;
          }
          const bien: InventarioBien = {
            id: `inv-imp-${Date.now()}-${idx}`,
            nroInventario: getValue(row, 'codigoPatrimonial') || `INV-${Date.now().toString().slice(-5)}-${idx + 1}`,
            categoria: getValue(row, 'categoria') || 'Mobiliario y Oficina',
            denominacion: desc,
            marcaModelo: [getValue(row, 'marca'), getValue(row, 'modelo')].filter(Boolean).join(' ') || undefined,
            nroSerie: getValue(row, 'nroSerie') || undefined,
            cantidad: Math.max(1, Number(getValue(row, 'cantidad')) || 1),
            estadoConservacion: getValue(row, 'estado') || 'Bueno',
            situacionPatrimonial: 'En Uso / Operativo',
            ubicacionSector: getValue(row, 'ubicacion') || 'Dependencia',
            fechaAlta: now.slice(0, 10),
            origenModulo: 'manual',
            observaciones: getValue(row, 'observaciones') || undefined,
            delegacionId: targetDelegacionId,
            delegacionNombre: targetDel?.nombre,
            usuarioRegistro: currentUser?.apellidoYNombre || currentUser?.username,
            createdAt: now,
            updatedAt: now,
          };
          batch.push(bien);
        }
        if (batch.length > 0) {
          await db.inventarioBienes.bulkPut(batch);
          for (const item of batch) {
            await saveItemToServer('inventarioBienes', item).catch(() => {});
          }
        }
        importedCount = batch.length;
      }

      onReloadAllData();
      setStatus({
        text: `Importación finalizada: ${importedCount} registro(s) cargado(s)${skippedCount > 0 ? ` y ${skippedCount} omitido(s)` : ''}.`,
      });
      setRows([]);
      setHeaders([]);
      setSelectedRows(new Set());
      setFileName('');
    } catch (err) {
      setStatus({
        text: err instanceof Error ? err.message : 'Ocurrió un error al guardar los registros.',
        isError: true,
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-emerald-700" />
            <span>Importar Listas desde Excel, CSV o Word</span>
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Suba planillas de Excel (.xlsx, .xls, .csv) o documentos de Word (.docx) con tablas o listas de personal para cargarlos en el sistema sin escribir uno por uno.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadTemplate}
          className="flex items-center gap-1.5 px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Descargar Plantilla Excel</span>
        </button>
      </div>

      {status && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center gap-2 ${
            status.isError
              ? 'bg-red-50 border border-red-200 text-red-800'
              : 'bg-emerald-50 border border-emerald-200 text-emerald-900'
          }`}
        >
          {status.isError ? (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{status.text}</span>
        </div>
      )}

      {/* Paso 1: Elegir qué importar y delegación destino */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700">1. ¿Qué datos va a importar?</label>
          <div className="grid grid-cols-1 gap-1.5">
            {[
              { id: 'personal' as const, label: 'Nómina de Personal Policial' },
              { id: 'elementos-disponibles' as const, label: 'Elementos Disponibles (Stock)' },
              { id: 'inventario' as const, label: 'Inventario Patrimonial' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleChangeTargetType(opt.id)}
                className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer transition-colors ${
                  targetType === opt.id
                    ? 'bg-blue-50 border-blue-500 text-blue-950'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5 text-blue-700" />
            <span>2. Delegación Destino</span>
          </label>
          <SearchableSelect
            value={targetDelegacionId}
            onChange={(val) => setTargetDelegacionId(val)}
            options={sortedDelegaciones.map((d) => ({
              value: d.id,
              label: `${d.siglas} — ${d.nombre}${d.esPrincipal ? ' (Principal)' : ''}`,
            }))}
            allowCustom={false}
          />
          {targetType === 'personal' && (
            <label className="flex items-center gap-2 pt-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={skipDuplicates}
                onChange={(e) => setSkipDuplicates(e.target.checked)}
                className="w-4 h-4 text-blue-700 rounded"
              />
              <span>Omitir efectivos con DNI ya registrado</span>
            </label>
          )}
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-bold text-slate-700">3. Subir archivo</label>
          <label className="flex flex-col items-center justify-center gap-2 p-5 border-2 border-dashed border-slate-300 hover:border-blue-500 rounded-xl bg-slate-50 hover:bg-blue-50/40 cursor-pointer transition-colors text-center">
            {isParsing ? (
              <RefreshCw className="w-6 h-6 text-blue-700 animate-spin" />
            ) : (
              <Upload className="w-6 h-6 text-blue-800" />
            )}
            <div className="text-xs">
              <span className="font-bold text-slate-900 block">
                {fileName || 'Seleccionar Excel, CSV o Word'}
              </span>
              <span className="text-[11px] text-slate-500">
                .xlsx, .xls, .csv, .docx o .txt
              </span>
            </div>
            <input
              type="file"
              accept=".xlsx,.xls,.csv,.docx,.txt"
              onChange={handleFileUpload}
              className="hidden"
            />
          </label>
        </div>
      </div>

      {/* Paso 2: Mapeo de columnas */}
      {headers.length > 0 && rows.length > 0 && (
        <div className="space-y-4 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-800" />
              <span>Relacionar columnas del archivo con el sistema</span>
            </h3>
            <button
              type="button"
              onClick={() => {
                setHeaders([]);
                setRows([]);
                setFileName('');
                setSelectedRows(new Set());
              }}
              className="text-xs text-red-700 hover:underline font-semibold flex items-center gap-1 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Quitar archivo</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {fields.map((field) => (
              <div key={field.key} className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg space-y-1">
                <label className="text-[11px] font-bold text-slate-800 block">
                  {field.label} {field.required && <span className="text-red-600">*</span>}
                </label>
                <select
                  value={mapping[field.key] || ''}
                  onChange={(e) =>
                    setMapping((prev) => ({
                      ...prev,
                      [field.key]: e.target.value,
                    }))
                  }
                  className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded text-xs text-slate-900"
                >
                  <option value="">— No importar —</option>
                  {headers.map((h) => (
                    <option key={h} value={h}>
                      {h}
                    </option>
                  ))}
                </select>
              </div>
            ))}
          </div>

          {/* Vista previa */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-slate-800">
                Vista previa ({selectedRows.size} de {rows.length} fila(s) seleccionada(s))
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedRows(new Set(rows.map((_, i) => i)))}
                  className="text-blue-700 hover:underline font-semibold cursor-pointer"
                >
                  Marcar todas
                </button>
                <span className="text-slate-300">|</span>
                <button
                  type="button"
                  onClick={() => setSelectedRows(new Set())}
                  className="text-slate-600 hover:underline font-semibold cursor-pointer"
                >
                  Desmarcar todas
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl max-h-72">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-100 text-slate-700 sticky top-0 border-b border-slate-200">
                  <tr>
                    <th className="p-2 w-8"></th>
                    {headers.slice(0, 6).map((h) => (
                      <th key={h} className="p-2 font-bold whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.slice(0, 100).map((row, idx) => {
                    const checked = selectedRows.has(idx);
                    return (
                      <tr key={idx} className={checked ? 'bg-white' : 'bg-slate-50 opacity-50'}>
                        <td className="p-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedRows((prev) => {
                                const next = new Set(prev);
                                if (next.has(idx)) next.delete(idx);
                                else next.add(idx);
                                return next;
                              })
                            }
                            className="w-3.5 h-3.5 text-blue-700 rounded"
                          />
                        </td>
                        {headers.slice(0, 6).map((h) => (
                          <td key={h} className="p-2 text-slate-700 whitespace-nowrap max-w-[200px] truncate">
                            {row[h] || '—'}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {rows.length > 100 && (
              <p className="text-[11px] text-slate-500">
                Mostrando las primeras 100 filas en la vista previa; al importar se procesarán las {selectedRows.size} filas marcadas.
              </p>
            )}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              disabled={isSaving || selectedRows.size === 0}
              onClick={handleImport}
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white rounded-lg text-xs font-bold cursor-pointer"
            >
              <span>
                {isSaving
                  ? 'Importando registros...'
                  : `Importar ${selectedRows.size} registro(s) ahora`}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
