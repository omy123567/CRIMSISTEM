import React, { useState, useRef, useEffect, useMemo, useId } from 'react';
import { Search, ChevronDown, Check, X, Plus, BookmarkPlus } from 'lucide-react';

export interface SearchableOption {
  value: string;
  label: string;
  sublabel?: string;
  badge?: string;
  group?: string;
}

const SEARCHABLE_OPEN_EVENT = 'sispol:searchable-select-open';

interface SearchableSelectProps {
  label?: string;
  value: string;
  onChange: (value: string) => void;
  options: Array<SearchableOption | string>;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  allowCustom?: boolean;
  onAddOption?: (newValue: string) => Promise<void> | void;
  addOptionLabel?: string;
  size?: 'sm' | 'md';
  className?: string;
  helperText?: string;
  id?: string;
  icon?: React.ReactNode;
}

const normalizeSearch = (val?: string): string =>
  String(val || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

export const SearchableSelect: React.FC<SearchableSelectProps> = ({
  label,
  value,
  onChange,
  options,
  placeholder = 'Seleccione o escriba para buscar...',
  disabled = false,
  required = false,
  allowCustom = true,
  onAddOption,
  addOptionLabel = 'Guardar en catálogo',
  size = 'md',
  className = '',
  helperText,
  id,
  icon,
}) => {
  const instanceId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [isFiltering, setIsFiltering] = useState(false);
  const [savingNew, setSavingNew] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const openPopover = () => {
    setIsOpen(true);
    window.dispatchEvent(new CustomEvent(SEARCHABLE_OPEN_EVENT, { detail: instanceId }));
  };

  const closePopover = (restoreSelected = true) => {
    setIsOpen(false);
    setIsFiltering(false);
    if (restoreSelected) {
      if (!allowCustom) {
        const match = normalizedOptions.find(
          (o) =>
            normalizeSearch(o.label) === normalizeSearch(query) ||
            o.value === value
        );
        if (match && normalizeSearch(match.label) === normalizeSearch(query)) {
          onChange(match.value);
          setQuery(match.label);
        } else {
          setQuery(selectedLabel);
        }
      } else if (query !== selectedLabel) {
        onChange(query);
      }
    }
  };

  // Normalizar opciones y evitar duplicados por value
  const normalizedOptions: SearchableOption[] = useMemo(() => {
    const seen = new Set<string>();
    const list: SearchableOption[] = [];
    for (const opt of options || []) {
      const normalized = typeof opt === 'string' ? { value: opt, label: opt } : opt;
      if (!normalized || normalized.value === undefined) continue;
      if (seen.has(normalized.value)) continue;
      seen.add(normalized.value);
      list.push(normalized);
    }
    return list;
  }, [options]);

  const selectedLabel = useMemo(() => {
    if (!value) return '';
    const match = normalizedOptions.find((o) => o.value === value || o.label === value);
    return match ? match.label : value;
  }, [normalizedOptions, value]);

  const [query, setQuery] = useState(selectedLabel);

  // Mantener query sincronizado con prop value mientras no se esté escribiendo
  useEffect(() => {
    if (!isFiltering) {
      setQuery(selectedLabel);
    }
  }, [selectedLabel, isFiltering]);

  // Filtrado reactivo insensible a tildes
  const filteredOptions = useMemo(() => {
    if (!isFiltering) return normalizedOptions;
    const q = normalizeSearch(query);
    if (!q) return normalizedOptions;
    return normalizedOptions.filter(
      (opt) =>
        normalizeSearch(opt.label).includes(q) ||
        normalizeSearch(opt.sublabel).includes(q) ||
        normalizeSearch(opt.badge).includes(q) ||
        normalizeSearch(opt.group).includes(q)
    );
  }, [normalizedOptions, query, isFiltering]);

  const hasGroups = useMemo(
    () => filteredOptions.some((opt) => Boolean(opt.group)),
    [filteredOptions]
  );

  const groupedSections = useMemo(() => {
    if (!hasGroups) {
      return [{ groupName: '', items: filteredOptions }];
    }
    const order: string[] = [];
    const map = new Map<string, SearchableOption[]>();
    for (const opt of filteredOptions) {
      const g = opt.group || 'Otros';
      if (!map.has(g)) {
        map.set(g, []);
        order.push(g);
      }
      map.get(g)!.push(opt);
    }
    return order.map((g) => ({ groupName: g, items: map.get(g)! }));
  }, [filteredOptions, hasGroups]);

  const exactOptionExists = useMemo(() => {
    const q = normalizeSearch(query);
    if (!q) return true;
    return normalizedOptions.some(
      (opt) => normalizeSearch(opt.label) === q || normalizeSearch(opt.value) === q
    );
  }, [normalizedOptions, query]);

  // Cerrar si se abre otro SearchableSelect en la pantalla
  useEffect(() => {
    const handleOtherOpen = (e: Event) => {
      const ce = e as CustomEvent<string>;
      if (ce.detail !== instanceId && isOpen) {
        setIsOpen(false);
        setIsFiltering(false);
        if (!allowCustom) {
          setQuery(selectedLabel);
        }
      }
    };
    window.addEventListener(SEARCHABLE_OPEN_EVENT, handleOtherOpen);
    return () => window.removeEventListener(SEARCHABLE_OPEN_EVENT, handleOtherOpen);
  }, [instanceId, isOpen, allowCustom, selectedLabel]);

  // Click/pointer outside listener
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        if (!isOpen) return;
        closePopover(true);
      }
    };

    document.addEventListener('pointerdown', handleClickOutside);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('pointerdown', handleClickOutside);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, query, value, selectedLabel, allowCustom, normalizedOptions, onChange]);

  const handleSelect = (optionValue: string, optionLabel: string) => {
    onChange(optionValue);
    setQuery(optionLabel);
    setIsFiltering(false);
    setIsOpen(false);
  };

  const handleSaveToCatalog = async () => {
    const clean = query.trim();
    if (!clean || !onAddOption || savingNew) return;
    try {
      setSavingNew(true);
      await onAddOption(clean);
      onChange(clean);
      setQuery(clean);
      setIsFiltering(false);
      setIsOpen(false);
    } finally {
      setSavingNew(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    setIsFiltering(true);
    openPopover();
    if (allowCustom) {
      onChange(val);
    }
  };

  const handleFocus = () => {
    openPopover();
    // Permitir ver todas las opciones si el usuario abre el selector
    setIsFiltering(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      setIsOpen(false);
      setIsFiltering(false);
      setQuery(selectedLabel);
      inputRef.current?.blur();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filteredOptions.length > 0) {
        handleSelect(filteredOptions[0].value, filteredOptions[0].label);
      } else if (allowCustom && query.trim()) {
        onChange(query.trim());
        setIsFiltering(false);
        setIsOpen(false);
      }
    } else if (e.key === 'ArrowDown' && !isOpen) {
      openPopover();
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange('');
    setQuery('');
    setIsFiltering(false);
    openPopover();
    inputRef.current?.focus();
  };

  const paddingY = size === 'sm' ? 'py-1.5' : 'py-2';
  const leftIconNode = icon ?? <Search className="w-3.5 h-3.5" />;

  return (
    <div className={`relative ${className}`} ref={containerRef}>
      {label && (
        <label
          htmlFor={id}
          className="block font-semibold text-slate-700 text-xs mb-1"
        >
          {label} {required && <span className="text-red-500">*</span>}
        </label>
      )}

      <div className="relative flex items-center">
        <div className="absolute left-2.5 pointer-events-none text-slate-400">
          {leftIconNode}
        </div>

        <input
          id={id}
          ref={inputRef}
          type="text"
          value={query}
          disabled={disabled}
          required={required && !value}
          onChange={handleInputChange}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          autoComplete="off"
          className={`w-full ${paddingY} pl-8 pr-14 text-xs bg-white rounded-lg border transition-all ${
            isOpen
              ? 'border-blue-600 ring-2 ring-blue-100'
              : 'border-slate-300 hover:border-slate-400'
          } ${
            disabled
              ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
              : 'text-slate-800 font-medium'
          }`}
        />

        <div className="absolute right-1.5 flex items-center gap-0.5">
          {query && !disabled && (
            <button
              type="button"
              onClick={handleClear}
              className="p-1 text-slate-400 hover:text-slate-600 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
              title="Limpiar y buscar otro"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              if (isOpen) {
                setIsOpen(false);
                setIsFiltering(false);
              } else {
                openPopover();
                setIsFiltering(false);
                inputRef.current?.focus();
              }
            }}
            className="p-1 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
            title={isOpen ? 'Cerrar opciones' : 'Abrir opciones'}
            tabIndex={-1}
          >
            <ChevronDown
              className={`w-3.5 h-3.5 transition-transform duration-150 ${
                isOpen ? 'rotate-180 text-blue-600' : ''
              }`}
            />
          </button>
        </div>
      </div>

      {helperText && (
        <p className="text-[11px] text-slate-500 mt-1">{helperText}</p>
      )}

      {/* Popover con Opciones Filtradas */}
      {isOpen && !disabled && (
        <div className="absolute z-50 mt-1 w-full min-w-[240px] bg-white rounded-xl shadow-xl border border-slate-200 max-h-72 overflow-y-auto animate-in fade-in duration-100">
          <div className="sticky top-0 z-10 bg-white px-2.5 py-1.5 text-[10px] font-bold text-slate-500 uppercase tracking-wider flex items-center justify-between gap-2 border-b border-slate-200">
            <span>
              {isFiltering ? `Coincidencias (${filteredOptions.length})` : `Opciones (${filteredOptions.length})`}
            </span>
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                setIsFiltering(false);
                inputRef.current?.blur();
              }}
              className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-[10px] normal-case cursor-pointer transition-colors"
              title="Cerrar lista de opciones"
            >
              <X className="w-3 h-3" />
              <span>Cerrar</span>
            </button>
          </div>

          {onAddOption && query.trim() && !exactOptionExists && (
            <div className="px-1.5 pb-1.5 mb-1 border-b border-slate-100">
              <button
                type="button"
                disabled={savingNew}
                onClick={handleSaveToCatalog}
                className="w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 rounded-lg font-bold text-xs transition-colors cursor-pointer"
              >
                <BookmarkPlus className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                <span className="truncate">
                  {savingNew ? 'Guardando...' : `+ ${addOptionLabel}: "${query.trim()}"`}
                </span>
              </button>
            </div>
          )}

          {filteredOptions.length === 0 ? (
            <div className="p-3 text-center text-xs text-slate-500">
              <p>No se encontraron coincidencias.</p>
              {allowCustom && query.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    onChange(query.trim());
                    setIsFiltering(false);
                    setIsOpen(false);
                  }}
                  className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-900 rounded-lg font-bold text-xs transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Usar "{query.trim()}"</span>
                </button>
              )}
            </div>
          ) : (
            <div className="py-1 space-y-1">
              {groupedSections.map((section) => (
                <div key={section.groupName || '__default__'} className="px-1">
                  {hasGroups && section.groupName && (
                    <div className="px-2 py-1 mb-0.5 rounded bg-slate-100 text-[10px] font-extrabold text-blue-950 uppercase tracking-wide flex items-center justify-between">
                      <span className="truncate">{section.groupName}</span>
                      <span className="text-[9px] font-semibold text-slate-500 normal-case ml-2 shrink-0">
                        {section.items.length} {section.items.length === 1 ? 'efectivo' : 'efectivos'}
                      </span>
                    </div>
                  )}
                  <div className="space-y-0.5">
                    {section.items.map((opt) => {
                      const isSelected = opt.value === value || opt.label === value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => handleSelect(opt.value, opt.label)}
                          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors cursor-pointer ${
                            isSelected
                              ? 'bg-blue-900 text-white font-bold'
                              : 'text-slate-700 hover:bg-blue-50/70 hover:text-blue-900'
                          }`}
                        >
                          <div className="flex flex-col min-w-0 pr-2">
                            <span className="truncate">{opt.label}</span>
                            {opt.sublabel && (
                              <span
                                className={`text-[10px] truncate ${
                                  isSelected ? 'text-blue-200' : 'text-slate-400'
                                }`}
                              >
                                {opt.sublabel}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            {opt.badge && (
                              <span
                                className={`text-[9px] px-1.5 py-0.5 rounded font-semibold ${
                                  isSelected
                                    ? 'bg-white/20 text-white'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {opt.badge}
                              </span>
                            )}
                            {isSelected && <Check className="w-3.5 h-3.5" />}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
