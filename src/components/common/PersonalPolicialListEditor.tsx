import React from 'react';
import {
  ConfiguracionSistema,
  Personal,
  PersonalPolicialCausa,
} from '../../types/police';
import { Plus, ShieldAlert, Trash2, Users } from 'lucide-react';

interface PersonalPolicialListEditorProps {
  checked: boolean;
  onToggleChecked: (checked: boolean) => void;
  toggleLabel: string;
  efectivos: PersonalPolicialCausa[];
  onChange: (list: PersonalPolicialCausa[]) => void;
  config: ConfiguracionSistema;
  personalList?: Personal[];
  variant?: 'amber' | 'purple' | 'indigo';
  mode?: 'standard' | 'cibercrimen';
  showDni?: boolean;
  showObservaciones?: boolean;
  datalistId?: string;
}

const ROLES_DEFAULT = [
  'Imputado',
  'Damnificado',
  'Aprehendido / Demorado',
  'Conductor',
  'Denunciante',
  'Testigo',
  'Involucrado',
];

export const createEmptyEfectivo = (
  config: ConfiguracionSistema,
  mode: 'standard' | 'cibercrimen' = 'standard'
): PersonalPolicialCausa => ({
  jerarquia: config.jerarquias?.[0] || 'Oficial Principal',
  plaza: '',
  apellidoYNombre: '',
  dni: '',
  rol: 'Imputado',
  dependenciaRevista: '',
  destino:
    mode === 'cibercrimen'
      ? config.destinosPoliciales?.[0] || config.dependencia || ''
      : '',
  unidadRegional:
    mode === 'cibercrimen'
      ? config.unidadesRegionales?.[0] || config.unidadRegional || ''
      : '',
  observaciones: '',
});

export const PersonalPolicialListEditor: React.FC<PersonalPolicialListEditorProps> = ({
  checked,
  onToggleChecked,
  toggleLabel,
  efectivos,
  onChange,
  config,
  personalList = [],
  variant = 'amber',
  mode = 'standard',
  showDni = true,
  showObservaciones = false,
  datalistId = 'roles-policiales-shared-list',
}) => {
  const palette =
    variant === 'purple'
      ? {
          wrapper: 'border-purple-300 bg-purple-50/70',
          checkText: 'text-purple-950',
          checkAccent: 'accent-purple-700 text-purple-700',
          icon: 'text-purple-700',
          cardBorder: 'border-purple-200',
          badgeMulti: 'bg-purple-100 text-purple-950 border-purple-300',
          btnAdd: 'bg-purple-700 hover:bg-purple-800 text-white',
          subTitle: 'text-purple-900',
        }
      : variant === 'indigo'
      ? {
          wrapper: 'border-indigo-300 bg-indigo-50/70',
          checkText: 'text-indigo-950',
          checkAccent: 'accent-indigo-700 text-indigo-700',
          icon: 'text-indigo-700',
          cardBorder: 'border-indigo-200',
          badgeMulti: 'bg-indigo-100 text-indigo-950 border-indigo-300',
          btnAdd: 'bg-indigo-700 hover:bg-indigo-800 text-white',
          subTitle: 'text-indigo-900',
        }
      : {
          wrapper: 'border-amber-300 bg-amber-50/70',
          checkText: 'text-amber-950',
          checkAccent: 'accent-amber-600 text-amber-600',
          icon: 'text-amber-700',
          cardBorder: 'border-amber-200',
          badgeMulti: 'bg-amber-200/80 text-amber-950 border-amber-400',
          btnAdd: 'bg-amber-700 hover:bg-amber-800 text-white',
          subTitle: 'text-amber-900',
        };

  const handleToggle = (isChecked: boolean) => {
    onToggleChecked(isChecked);
    if (isChecked && efectivos.length === 0) {
      onChange([createEmptyEfectivo(config, mode)]);
    } else if (!isChecked) {
      onChange([]);
    }
  };

  const handleUpdateItem = (
    idx: number,
    patch: Partial<PersonalPolicialCausa>
  ) => {
    const next = efectivos.map((item, i) =>
      i === idx ? { ...item, ...patch } : item
    );
    onChange(next);
  };

  const handleAddEfectivo = () => {
    onChange([...efectivos, createEmptyEfectivo(config, mode)]);
  };

  const handleRemoveEfectivo = (idx: number) => {
    if (efectivos.length <= 1) {
      onToggleChecked(false);
      onChange([]);
      return;
    }
    onChange(efectivos.filter((_, i) => i !== idx));
  };

  const jerarquiasOpts =
    config.jerarquias && config.jerarquias.length > 0
      ? config.jerarquias
      : ['Oficial Principal', 'Oficial Subinspector', 'Sargento', 'Cabo', 'Agente'];

  const rolesOpts: string[] = Array.from(
    new Set([...(config.condicionesInvolucrado || []), ...ROLES_DEFAULT])
  );

  const unidadesRegionales =
    config.unidadesRegionales && config.unidadesRegionales.length > 0
      ? config.unidadesRegionales
      : [
          'Unidad Regional Uno (Formosa Capital)',
          'Unidad Regional Dos (Pirané)',
          'Unidad Regional Tres (Clorinda)',
          'Unidad Regional Cuatro (Laguna Blanca)',
          'Unidad Regional Cinco (Las Lomitas)',
          'Unidad Regional Seis (Ingeniero Juárez)',
          'Unidad Regional Siete (General Güemes)',
        ];

  const destinosPoliciales =
    config.destinosPoliciales && config.destinosPoliciales.length > 0
      ? config.destinosPoliciales
      : [
          'División Policía Científica Laguna Blanca',
          'División Investigación Cibercrimen',
          'Comisaría Laguna Blanca',
          'Comisaría Clorinda',
          'Destacamento Riacho He-Hé',
          'Comisaría El Espinillo',
          'Comisaría Misión Tacaaglé',
          'División Comando Radioeléctrico Policial',
          'División Tránsito Policial',
        ];

  return (
    <div className={`p-3.5 rounded-xl border ${palette.wrapper} space-y-2.5 shadow-2xs`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className={`flex items-center gap-2 cursor-pointer font-bold ${palette.checkText}`}>
          <input
            type="checkbox"
            checked={checked}
            onChange={(e) => handleToggle(e.target.checked)}
            className={`w-4 h-4 rounded ${palette.checkAccent}`}
          />
          <span className="flex items-center gap-1.5 text-xs">
            <ShieldAlert className={`w-4 h-4 ${palette.icon}`} />
            <span>{toggleLabel}</span>
          </span>
        </label>

        {checked && (
          <button
            type="button"
            onClick={handleAddEfectivo}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 shadow-2xs transition-colors cursor-pointer ${palette.btnAdd}`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar otro efectivo</span>
          </button>
        )}
      </div>

      {checked && efectivos.length > 1 && (
        <div
          className={`px-3 py-2 rounded-lg border text-[11px] font-bold flex items-center gap-2 ${palette.badgeMulti}`}
        >
          <Users className="w-4 h-4 shrink-0" />
          <span>
            Causa con múltiples efectivos policiales involucrados ({efectivos.length}{' '}
            efectivos) — Se especificará automáticamente en todos los reportes.
          </span>
        </div>
      )}

      {checked && (
        <div className="space-y-2.5">
          {efectivos.map((item, idx) => (
            <div
              key={`efectivo-${idx}`}
              className={`p-3 bg-white rounded-lg border ${palette.cardBorder} space-y-2.5`}
            >
              <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                <span className={`text-[11px] font-extrabold uppercase tracking-wide ${palette.subTitle}`}>
                  Efectivo Policial #{idx + 1}
                </span>

                <div className="flex items-center gap-2">
                  {personalList.length > 0 && (
                    <select
                      value=""
                      onChange={(e) => {
                        const p = personalList.find(
                          (pers) => pers.id === e.target.value
                        );
                        if (p) {
                          handleUpdateItem(idx, {
                            jerarquia: p.jerarquia,
                            plaza: p.plaza || item.plaza || '',
                            apellidoYNombre: p.apellidoYNombre,
                            dni: p.dni,
                            dependenciaRevista:
                              p.seccionGrupo || item.dependenciaRevista || '',
                            destino: p.seccionGrupo || item.destino || '',
                          });
                        }
                      }}
                      className="text-[11px] px-2 py-1 rounded border border-slate-300 bg-slate-50 text-slate-800 max-w-[240px]"
                    >
                      <option value="">-- Autocompletar desde Nómina --</option>
                      {personalList.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.jerarquia} {p.apellidoYNombre} (Plaza: {p.plaza || 's/p'})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={() => handleRemoveEfectivo(idx)}
                    className="p-1 text-red-500 hover:text-red-700 hover:bg-red-50 rounded transition-colors cursor-pointer"
                    title={
                      efectivos.length > 1
                        ? `Quitar efectivo #${idx + 1}`
                        : 'Quitar personal policial involucrado'
                    }
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Jerarquía *
                  </label>
                  <select
                    required={checked}
                    value={item.jerarquia || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, { jerarquia: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white font-semibold"
                  >
                    {jerarquiasOpts.map((j) => (
                      <option key={j} value={j}>
                        {j}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Plaza N° *
                  </label>
                  <input
                    type="text"
                    required={checked}
                    placeholder="Ej. 1420"
                    value={item.plaza || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, { plaza: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Apellido y Nombre *
                  </label>
                  <input
                    type="text"
                    required={checked}
                    placeholder="Ej. GÓMEZ, Ramón"
                    value={item.apellidoYNombre || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, { apellidoYNombre: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                {showDni && (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      DNI
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. 30.123.456"
                      value={item.dni || ''}
                      onChange={(e) =>
                        handleUpdateItem(idx, { dni: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 font-mono"
                    />
                  </div>
                )}

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Condición / Rol en el Hecho
                  </label>
                  <input
                    type="text"
                    list={datalistId}
                    placeholder="Imputado, Damnificado, etc."
                    value={item.rol || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, { rol: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>

                {mode === 'standard' ? (
                  <div className={showDni ? '' : 'sm:col-span-2'}>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Dependencia de Revista
                    </label>
                    <input
                      type="text"
                      placeholder="Ej. Comisaría Seccional 1ra"
                      value={item.dependenciaRevista || ''}
                      onChange={(e) =>
                        handleUpdateItem(idx, {
                          dependenciaRevista: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Unidad Regional
                    </label>
                    <select
                      value={item.unidadRegional || ''}
                      onChange={(e) =>
                        handleUpdateItem(idx, { unidadRegional: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                    >
                      {unidadesRegionales.map((ur) => (
                        <option key={ur} value={ur}>
                          {ur}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {mode === 'cibercrimen' && (
                <div className="text-xs">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Destino Policial
                  </label>
                  <select
                    value={item.destino || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, {
                        destino: e.target.value,
                        dependenciaRevista: e.target.value,
                      })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300 bg-white"
                  >
                    {destinosPoliciales.map((dest) => (
                      <option key={dest} value={dest}>
                        {dest}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {showObservaciones && (
                <div className="text-xs">
                  <label className="block font-semibold text-slate-700 mb-1">
                    Observaciones del Efectivo (opcional)
                  </label>
                  <input
                    type="text"
                    placeholder="Detalles adicionales de situación, revista o actuación..."
                    value={item.observaciones || ''}
                    onChange={(e) =>
                      handleUpdateItem(idx, { observaciones: e.target.value })
                    }
                    className="w-full px-2.5 py-1.5 rounded border border-slate-300"
                  />
                </div>
              )}
            </div>
          ))}

          <datalist id={datalistId}>
            {rolesOpts.map((rol) => (
              <option key={rol} value={rol} />
            ))}
          </datalist>
        </div>
      )}
    </div>
  );
};
