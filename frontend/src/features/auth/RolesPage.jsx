import { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, Check, Save, Crown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import {
  usePermissionCatalog,
  useRoles,
  useSetRolePermissions,
} from './roles.api';

export default function RolesPage() {
  const can = useAuthStore((s) => s.can);
  const canWrite = can('role:write');
  const memberships = useAuthStore((s) => s.memberships);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const activeSchool = memberships.find((m) => m.schoolId === activeSchoolId)?.school?.name;

  const { data: perms, isLoading: loadingCatalog } = usePermissionCatalog();
  const catalog = perms?.catalog;
  // Le sens de chaque colonne, servi par l'API plutôt que codé en dur ici :
  // ajouter une permission au catalogue ne doit pas obliger à retoucher l'écran.
  const actionMeta = perms?.actions ?? {};
  const { data: roles, isLoading: loadingRoles } = useRoles();
  const save = useSetRolePermissions();

  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(new Set());

  const selected = roles?.find((r) => r.id === selectedId) || null;
  const isWildcard = selected?.permissions?.includes('*');

  useEffect(() => {
    if (!selectedId && roles?.length) setSelectedId(roles[0].id);
  }, [roles, selectedId]);

  useEffect(() => {
    if (selected) setDraft(new Set(selected.permissions));
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Columns = the union of all actions across the catalog, in a stable order.
  const actionColumns = useMemo(() => {
    const order = ['read', 'write', 'switch'];
    const set = new Set();
    (catalog || []).forEach((g) => g.actions.forEach((a) => set.add(a)));
    return [...set].sort((a, b) => {
      const ia = order.indexOf(a), ib = order.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
    });
  }, [catalog]);

  const totalPerms = useMemo(
    () => (catalog || []).reduce((n, g) => n + g.actions.length, 0),
    [catalog]
  );

  if (loadingCatalog || loadingRoles) {
    return (
      <div className="space-y-3">
        <div className="h-7 w-48 animate-pulse rounded bg-muted" />
        <div className="h-64 animate-pulse rounded-lg bg-muted" />
      </div>
    );
  }

  const toggle = (perm) => {
    if (!canWrite || isWildcard) return;
    setDraft((prev) => {
      const next = new Set(prev);
      next.has(perm) ? next.delete(perm) : next.add(perm);
      return next;
    });
  };

  const toggleResource = (group, on) => {
    if (!canWrite || isWildcard) return;
    setDraft((prev) => {
      const next = new Set(prev);
      group.actions.forEach((a) => {
        const p = `${group.resource}:${a}`;
        on ? next.add(p) : next.delete(p);
      });
      return next;
    });
  };

  const toggleColumn = (action, on) => {
    if (!canWrite || isWildcard) return;
    setDraft((prev) => {
      const next = new Set(prev);
      catalog.forEach((g) => {
        if (g.actions.includes(action)) {
          const p = `${g.resource}:${action}`;
          on ? next.add(p) : next.delete(p);
        }
      });
      return next;
    });
  };

  const onSave = () => {
    save.mutate(
      { id: selectedId, permissions: [...draft] },
      {
        onSuccess: () => toast.success(`Permissions enregistrées pour ${selected.label}`),
        onError: (e) => toast.error(e?.message || 'Échec de l’enregistrement'),
      }
    );
  };

  const reset = () => selected && setDraft(new Set(selected.permissions));

  const dirty =
    selected &&
    (draft.size !== selected.permissions.length ||
      [...draft].some((p) => !selected.permissions.includes(p)));

  const grantedCount = (r) =>
    r.permissions.includes('*') ? totalPerms : r.permissions.length;

  // column-level state for header toggles
  const columnState = (action) => {
    const perms = catalog
      .filter((g) => g.actions.includes(action))
      .map((g) => `${g.resource}:${action}`);
    const on = perms.filter((p) => draft.has(p)).length;
    return { total: perms.length, on, all: on === perms.length && perms.length > 0 };
  };

  return (
    <div>
      {/* Header */}
      <div className="mb-6">
        <p className="text-sm text-muted-foreground">
          Les permissions s'appliquent à{' '}
          <span className="font-medium text-brand-dark">{activeSchool || 'l’établissement actuel'}</span>.
          Changez d'établissement pour en gérer un autre.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[260px_1fr] gap-6 items-start">
        {/* Roles list */}
        <div className="space-y-1.5">
          {roles.map((r) => {
            const active = r.id === selectedId;
            const wild = r.permissions.includes('*');
            return (
              <button
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                className={cn(
                  'w-full text-left rounded-lg border px-3 py-2.5 transition-colors flex items-center gap-3',
                  active
                    ? 'border-brand bg-brand/5 ring-1 ring-brand/30'
                    : 'border-transparent hover:bg-gray-50'
                )}
              >
                <div
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-md',
                    active ? 'bg-brand text-white' : 'bg-gray-100 text-gray-500'
                  )}
                >
                  {wild ? <Crown className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-gray-900 truncate">{r.label}</div>
                  <div className="text-xs text-muted-foreground">
                    {wild ? 'Toutes les permissions' : `${grantedCount(r)} / ${totalPerms} permissions`}
                  </div>
                </div>
                <ChevronRight className={cn('h-4 w-4 shrink-0', active ? 'text-brand' : 'text-gray-300')} />
              </button>
            );
          })}
        </div>

        {/* Permission matrix */}
        <div>
          {!selected ? (
            <Card>
              <CardContent className="py-16 text-center text-sm text-muted-foreground">
                Sélectionnez un rôle pour modifier ses permissions.
              </CardContent>
            </Card>
          ) : (
            <Card>
              {/* Editor header */}
              <div className="flex items-center justify-between border-b px-5 py-4">
                <div className="flex items-center gap-3">
                  <div
                    className={cn(
                      'flex h-9 w-9 items-center justify-center rounded-md',
                      isWildcard ? 'bg-brand-yellow/20 text-yellow-700' : 'bg-brand/10 text-brand'
                    )}
                  >
                    {isWildcard ? <Crown className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                  </div>
                  <div>
                    <div className="font-semibold text-gray-900 leading-tight">{selected.label}</div>
                    <div className="text-xs text-muted-foreground">
                      <code>{selected.name}</code>
                      {selected.isSystem && <Badge variant="muted" className="ml-2">système</Badge>}
                    </div>
                  </div>
                </div>
                {!isWildcard && (
                  <Badge variant="secondary">
                    {draft.size} / {totalPerms} sélectionnées
                  </Badge>
                )}
              </div>

              {isWildcard ? (
                <CardContent className="p-5">
                  <div className="flex items-start gap-3 rounded-md bg-brand-yellow/10 p-4">
                    <Crown className="mt-0.5 h-5 w-5 text-yellow-600 shrink-0" />
                    <div className="text-sm text-gray-700">
                      <span className="font-medium">Accès complet.</span> Ce rôle détient toutes les
                      permissions (super admin) et ne peut pas être restreint ici.
                    </div>
                  </div>
                </CardContent>
              ) : (
                <CardContent className="p-0">
                  {/* Matrix: resources (rows) × actions (columns) */}
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b bg-muted/40">
                          <th className="py-2.5 pl-5 pr-3 text-left font-medium text-muted-foreground">
                            Module
                          </th>
                          {actionColumns.map((action) => {
                            const cs = columnState(action);
                            return (
                              <th key={action} className="px-3 py-2.5 text-center font-medium">
                                <div className="flex flex-col items-center gap-0.5">
                                  <span className="capitalize text-gray-700">{action}</span>
                                  {canWrite && (
                                    <button
                                      onClick={() => toggleColumn(action, !cs.all)}
                                      className="text-[10px] font-normal text-brand hover:text-brand-dark"
                                    >
                                      {cs.all ? 'aucune' : 'toutes'}
                                    </button>
                                  )}
                                </div>
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {catalog.map((group) => {
                          const perms = group.actions.map((a) => `${group.resource}:${a}`);
                          const onCount = perms.filter((p) => draft.has(p)).length;
                          const allOn = onCount === perms.length;
                          return (
                            <tr key={group.resource} className="border-b last:border-0 hover:bg-gray-50">
                              <td className="py-2.5 pl-5 pr-3">
                                <button
                                  onClick={() => toggleResource(group, !allOn)}
                                  disabled={!canWrite}
                                  className="group flex items-center gap-2 text-left disabled:cursor-default"
                                  title={canWrite ? 'Tout activer/désactiver pour ce module' : undefined}
                                >
                                  <span className="font-medium text-gray-800">{group.label}</span>
                                  {/* Le module n'existe pas encore : cocher ces
                                      cases n'ouvre aucun écran. Le dire évite
                                      d'accorder un accès qu'on croit donner. */}
                                  {group.reserved && (
                                    <span className="rounded bg-muted px-1.5 py-0.5 text-[0.65rem] font-medium text-muted-foreground">
                                      module à venir
                                    </span>
                                  )}
                                  <span className="text-xs text-muted-foreground">
                                    {onCount}/{perms.length}
                                  </span>
                                </button>
                              </td>
                              {actionColumns.map((action) => {
                                const has = group.actions.includes(action);
                                const perm = `${group.resource}:${action}`;
                                const on = draft.has(perm);
                                return (
                                  <td key={action} className="px-3 py-2.5 text-center">
                                    {has ? (
                                      <button
                                        type="button"
                                        disabled={!canWrite}
                                        onClick={() => toggle(perm)}
                                        aria-pressed={on}
                                        title={
                                          actionMeta[action]
                                            ? `${group.label} — ${actionMeta[action].label}
${actionMeta[action].hint}`
                                            : perm
                                        }
                                        className={cn(
                                          'inline-flex h-6 w-6 items-center justify-center rounded-md border transition-colors',
                                          on
                                            ? 'border-brand bg-brand text-white'
                                            : 'border-gray-300 bg-white text-transparent hover:border-brand/60',
                                          !canWrite && 'cursor-not-allowed opacity-60'
                                        )}
                                      >
                                        <Check className="h-4 w-4" />
                                      </button>
                                    ) : (
                                      <span className="text-gray-300">—</span>
                                    )}
                                  </td>
                                );
                              })}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              )}

              {/* Sticky save bar */}
              {canWrite && !isWildcard && (
                <div className="flex items-center justify-end gap-2 border-t px-5 py-3">
                  {dirty && (
                    <span className="mr-auto text-xs text-muted-foreground">Modifications non enregistrées</span>
                  )}
                  <Button variant="outline" size="sm" onClick={reset} disabled={!dirty || save.isPending}>
                    Réinitialiser
                  </Button>
                  <Button size="sm" onClick={onSave} disabled={!dirty || save.isPending}>
                    <Save className="h-4 w-4" />
                    {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
                  </Button>
                </div>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
