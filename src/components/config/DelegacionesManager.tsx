import React, { useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Search,
  MapPin,
  Phone,
  Mail,
  CheckCircle2,
  XCircle,
  Users,
  FileText,
  Power,
  AlertCircle,
  X,
  Star,
} from 'lucide-react';
import { DelegacionPolicial, UsuarioSistema } from '../../types/police';
import { ConfirmModal } from '../common/ConfirmModal';
import { DelegacionModal } from './DelegacionModal';
import {
  resolvePrincipalDelegacion,
  sortDelegacionesConPrincipal,
} from '../../utils/delegacionesUtils';

const BASE_DELEGATION_IDS = new Set([
  'del-laguna-blanca',
  'del-clorinda',
  'del-formosa-central',
  'del-las-lomitas',
  'del-el-colorado',
  'del-pirane',
]);

interface DelegacionesManagerProps {
  delegacionesList: DelegacionPolicial[];
  usuariosList?: UsuarioSistema[];
  currentUser?: UsuarioSistema;
  activeDelegacionId?: string;
  onSaveDelegacion: (d: DelegacionPolicial) => Promise<void> | void;
  onDeleteDelegacion?: (id: string) => Promise<void> | void;
  onEditMembrete?: (delegacionId: string) => void;
  compactHeader?: boolean;
}

export const DelegacionesManager: React.FC<DelegacionesManagerProps> = ({
  delegacionesList,
  usuariosList = [],
  currentUser,
  activeDelegacionId,
  onSaveDelegacion,
  onDeleteDelegacion,
  onEditMembrete,
  compactHeader = false,
}) => {
  const isSuperUser = currentUser?.rol === 'superusuario';
  const [searchTerm, setSearchTerm] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState<'todas' | 'activas' | 'inactivas'>('todas');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDelegacion, setEditingDelegacion] = useState<DelegacionPolicial | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<DelegacionPolicial | null>(null);
  const [statusNotice, setStatusNotice] = useState<{ text: string; isError?: boolean } | null>(null);

  const principalDelegacion = useMemo(
    () => resolvePrincipalDelegacion(delegacionesList),
    [delegacionesList]
  );

  const filteredDelegaciones = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const filtered = (delegacionesList || []).filter((d) => {
      const isActive = d.activo !== false;
      if (estadoFiltro === 'activas' && !isActive) return false;
      if (estadoFiltro === 'inactivas' && isActive) return false;
      if (!q) return true;
      return (
        (d.nombre || '').toLowerCase().includes(q) ||
        (d.siglas || '').toLowerCase().includes(q) ||
        (d.ciudad || '').toLowerCase().includes(q) ||
        (d.unidadRegional || '').toLowerCase().includes(q)
      );
    });
    return sortDelegacionesConPrincipal(filtered);
  }, [delegacionesList, searchTerm, estadoFiltro]);

  const handleSetPrincipal = async (del: DelegacionPolicial) => {
    if (!isSuperUser) return;
    try {
      await onSaveDelegacion({
        ...del,
        esPrincipal: true,
        activo: true,
      });
      setStatusNotice({
        text: `"${del.nombre}" (${del.siglas}) fue designada como Delegación Principal del sistema.`,
      });
    } catch (err: any) {
      setStatusNotice({
        text: err?.message || 'No se pudo designar la Delegación Principal.',
        isError: true,
      });
    }
  };

  const handleToggleActivo = async (del: DelegacionPolicial) => {
    if (!isSuperUser) return;
    const isPrincipal = principalDelegacion?.id === del.id;
    if (del.activo !== false && isPrincipal) {
      setStatusNotice({
        text: 'No puede desactivar la Delegación Principal. Designe primero otra delegación como Principal.',
        isError: true,
      });
      return;
    }
    if (del.activo !== false && del.id === activeDelegacionId) {
      setStatusNotice({
        text: 'No puede desactivar la delegación que tiene seleccionada actualmente en sesión. Cambie primero a otra delegación.',
        isError: true,
      });
      return;
    }
    try {
      await onSaveDelegacion({
        ...del,
        activo: del.activo === false,
      });
      setStatusNotice({
        text: `Delegación "${del.nombre}" ${del.activo === false ? 'activada' : 'desactivada'} correctamente.`,
      });
    } catch (err: any) {
      setStatusNotice({
        text: err?.message || 'No se pudo actualizar el estado de la delegación.',
        isError: true,
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete || !onDeleteDelegacion) return;
    const target = confirmDelete;
    setConfirmDelete(null);
    try {
      await onDeleteDelegacion(target.id);
      setStatusNotice({
        text: `Delegación "${target.nombre}" eliminada correctamente.`,
      });
    } catch (err: any) {
      setStatusNotice({
        text: err?.message || 'No se pudo eliminar la delegación.',
        isError: true,
      });
    }
  };

  return (
    <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 bg-blue-900 text-white rounded-lg shadow-2xs">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className={`${compactHeader ? 'text-sm' : 'text-base'} font-bold text-slate-900`}>
                Administración de Delegaciones Policiales
              </h2>
              <span className="bg-blue-100 text-blue-900 text-[11px] px-2 py-0.5 rounded-full font-bold">
                {delegacionesList.length} registradas
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Registre nuevas delegaciones, edite sus datos institucionales o active/desactive sedes operativas.
            </p>
          </div>
        </div>

        {isSuperUser && (
          <button
            type="button"
            onClick={() => {
              setEditingDelegacion(null);
              setIsModalOpen(true);
            }}
            className="flex items-center gap-1.5 bg-blue-900 hover:bg-blue-950 text-white text-xs font-bold px-4 py-2 rounded-lg shadow-xs cursor-pointer self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>Nueva Delegación</span>
          </button>
        )}
      </div>

      {statusNotice && (
        <div
          className={`p-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 ${
            statusNotice.isError
              ? 'bg-red-50 text-red-800 border border-red-200'
              : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
          }`}
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{statusNotice.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusNotice(null)}
            className="p-1 hover:bg-black/5 rounded cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {delegacionesList.length > 1 && principalDelegacion && (
        <div className="p-3 rounded-xl bg-amber-50/80 border border-amber-200 text-xs text-amber-950 flex items-center gap-2.5">
          <Star className="w-4 h-4 text-amber-600 fill-amber-400 shrink-0" />
          <span>
            Delegación Principal vigente:{' '}
            <strong>
              {principalDelegacion.nombre} ({principalDelegacion.siglas})
            </strong>
            . Se utiliza como sede inicial por defecto y como referencia predeterminada para importaciones.
          </span>
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2.5 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar delegación por nombre, siglas, ciudad o unidad regional..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:bg-white focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <select
          value={estadoFiltro}
          onChange={(e) => setEstadoFiltro(e.target.value as any)}
          className="px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-800 font-semibold"
        >
          <option value="todas">Todas ({delegacionesList.length})</option>
          <option value="activas">
            Activas ({delegacionesList.filter((d) => d.activo !== false).length})
          </option>
          <option value="inactivas">
            Inactivas ({delegacionesList.filter((d) => d.activo === false).length})
          </option>
        </select>
      </div>

      {filteredDelegaciones.length === 0 ? (
        <div className="p-6 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-300">
          No se encontraron delegaciones que coincidan con el filtro aplicado.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filteredDelegaciones.map((del) => {
            const isBase = BASE_DELEGATION_IDS.has(del.id);
            const isActive = del.activo !== false;
            const userCount = usuariosList.filter((u) => u.delegacionId === del.id).length;
            const isCurrentlySelected = del.id === activeDelegacionId;
            const isPrincipal = principalDelegacion?.id === del.id;

            return (
              <div
                key={del.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 transition-shadow hover:shadow-sm ${
                  isPrincipal
                    ? 'bg-amber-50/30 border-amber-300 ring-1 ring-amber-200'
                    : isActive
                    ? 'bg-white border-slate-200'
                    : 'bg-slate-50 border-slate-200 opacity-80'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-blue-900 text-white font-mono text-[11px] font-bold">
                        {del.siglas}
                      </span>
                      {isPrincipal && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-bold">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                          <span>Principal</span>
                        </span>
                      )}
                      {isBase ? (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-bold">
                          Base Sistema
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-800 border border-indigo-200 text-[10px] font-bold">
                          Personalizada
                        </span>
                      )}
                      {isCurrentlySelected && (
                        <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 border border-sky-300 text-[10px] font-bold">
                          En Sesión
                        </span>
                      )}
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {isActive ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Activa</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-3 h-3" />
                          <span>Inactiva</span>
                        </>
                      )}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-xs font-bold text-slate-900 leading-snug">
                      {del.nombre}
                    </h3>
                    {del.unidadRegional && (
                      <p className="text-[11px] text-blue-900 font-semibold mt-0.5">
                        {del.unidadRegional}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1 text-[11px] text-slate-600">
                    <div className="flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">
                        {del.ciudad}
                        {del.direccion ? ` • ${del.direccion}` : ''}
                      </span>
                    </div>
                    {del.telefono && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{del.telefono}</span>
                      </div>
                    )}
                    {del.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{del.email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                  <span
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500"
                    title="Usuarios asignados a esta delegación"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{userCount} usuario(s)</span>
                  </span>

                  <div className="flex items-center gap-1">
                    {onEditMembrete && (
                      <button
                        type="button"
                        onClick={() => onEditMembrete(del.id)}
                        className="px-2 py-1 rounded border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-900 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                        title="Configurar membrete oficial y logos de esta delegación"
                      >
                        <FileText className="w-3 h-3" />
                        <span>Membrete</span>
                      </button>
                    )}

                    {isSuperUser && (
                      <>
                        {!isPrincipal && delegacionesList.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleSetPrincipal(del)}
                            className="px-2 py-1 rounded border border-amber-300 bg-amber-50 hover:bg-amber-100 text-amber-900 text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                            title="Establecer esta delegación como Principal del sistema"
                          >
                            <Star className="w-3 h-3 text-amber-600" />
                            <span>Principal</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => {
                            setEditingDelegacion(del);
                            setIsModalOpen(true);
                          }}
                          className="p-1.5 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 cursor-pointer"
                          title="Editar datos de la delegación"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>

                        <button
                          type="button"
                          disabled={isPrincipal && isActive}
                          onClick={() => handleToggleActivo(del)}
                          className={`p-1.5 rounded border disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer ${
                            isActive
                              ? 'border-amber-200 bg-amber-50 hover:bg-amber-100 text-amber-800'
                              : 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                          }`}
                          title={
                            isPrincipal && isActive
                              ? 'No se puede desactivar la Delegación Principal'
                              : isActive
                              ? 'Desactivar delegación'
                              : 'Reactivar delegación'
                          }
                        >
                          <Power className="w-3.5 h-3.5" />
                        </button>

                        {onDeleteDelegacion && !isBase && (
                          <button
                            type="button"
                            disabled={userCount > 0 || isCurrentlySelected || isPrincipal}
                            onClick={() => setConfirmDelete(del)}
                            className="p-1.5 rounded border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                            title={
                              isPrincipal
                                ? 'No puede eliminar la Delegación Principal'
                                : userCount > 0
                                ? 'Reasigne primero los usuarios asignados'
                                : isCurrentlySelected
                                ? 'No puede eliminar la delegación activa en sesión'
                                : 'Eliminar delegación personalizada'
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DelegacionModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDelegacion(null);
        }}
        delegacionToEdit={editingDelegacion}
        existingDelegaciones={delegacionesList}
        onSaveDelegacion={onSaveDelegacion}
      />

      <ConfirmModal
        isOpen={Boolean(confirmDelete)}
        title="Eliminar Delegación"
        message={
          confirmDelete
            ? `¿Está seguro de eliminar permanentemente "${confirmDelete.nombre}" (${confirmDelete.siglas})? Solo se permite eliminar delegaciones personalizadas sin registros ni usuarios vinculados.`
            : ''
        }
        confirmText="Eliminar Delegación"
        cancelText="Cancelar"
        isDestructive={true}
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDelete(null)}
      />
    </div>
  );
};
