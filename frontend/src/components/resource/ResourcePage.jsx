import { useState, useMemo } from 'react';
import { Plus, Pencil, Trash2, Search, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { Card, CardContent } from '@/components/ui/card';
import ResourceForm from './ResourceForm';
import ConfirmDialog from '@/components/ui/confirm-dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Full CRUD page for a resource. Config-driven:
 *
 *   title, resource, schema, columns, fields, writePerm,
 *   toFormValues / toPayload / listParams / rowActions
 *   searchable: row => string  (optional; enables the search box)
 */
export default function ResourcePage({
  title,
  description,
  resource,
  schema,
  columns,
  fields,
  writePerm,
  emptyValues = {},
  toFormValues = (row) => row,
  toPayload = (v) => v,
  listParams,
  rowActions,
  // Optional: extra header buttons rendered next to "New" (page-level actions).
  actions,
  // Set false to hide the create ("New") buttons (e.g. auto-managed resources).
  allowCreate = true,
  // Set true to hide the built-in delete button (page provides its own via rowActions).
  hideDelete = false,
  // Set false to hide the built-in edit button (e.g. auto-managed resources).
  allowEdit = true,
  searchable,
  // Optional: override the delete flow. Receives the row; should perform the
  // delete itself and return true if the row was handled (skip default delete).
  onDelete,
  // Optional: called with the newly created item after a successful create.
  onCreated,
}) {
  const can = useAuthStore((s) => s.can);
  const canWrite = !writePerm || can(writePerm);
  const singular = title.replace(/s$/, '');

  const { data: rows, isLoading, isError, error } = resource.useList(listParams);
  const create = resource.useCreate();
  const update = resource.useUpdate();
  const remove = resource.useRemove();

  const [editing, setEditing] = useState(null);
  const [serverError, setServerError] = useState(null);
  const [query, setQuery] = useState('');
  const [confirming, setConfirming] = useState(null); // row pending delete

  const colCount = columns.length + (canWrite || rowActions ? 1 : 0);

  // Client-side search when `searchable` is provided.
  const filtered = useMemo(() => {
    if (!rows) return rows;
    if (!searchable || !query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((r) => String(searchable(r) || '').toLowerCase().includes(q));
  }, [rows, query, searchable]);

  const openNew = () => {
    setServerError(null);
    setEditing(emptyValues);
  };
  const openEdit = (row) => {
    setServerError(null);
    setEditing(toFormValues(row));
  };
  const close = () => setEditing(null);
  const isEdit = editing && editing.id != null;

  const onSubmit = async (values) => {
    setServerError(null);
    const payload = toPayload(values);
    try {
      if (isEdit) {
        await update.mutateAsync({ id: editing.id, ...payload });
        toast.success(`${singular} mis à jour`);
      } else {
        const created = await create.mutateAsync(payload);
        toast.success(`${singular} créé`);
        close();
        if (onCreated) onCreated(created);
        return;
      }
      close();
    } catch (e) {
      setServerError(e?.message || "Échec de l'enregistrement");
    }
  };

  const onConfirmDelete = async () => {
    const row = confirming;
    try {
      // If the page provides a custom delete flow, defer to it.
      if (onDelete) {
        await onDelete(row);
        setConfirming(null);
        return;
      }
      await remove.mutateAsync(row.id);
      toast.success(`${singular} supprimé`);
      setConfirming(null);
    } catch (e) {
      toast.error(e?.message || 'Échec de la suppression');
      setConfirming(null);
    }
  };

  const count = rows?.length ?? 0;
  const showCount = !isLoading && !isError;

  return (
    <div>
      {/* Page action row — the title itself lives in the global top header. */}
      <div className="flex items-start justify-between mb-6 gap-4">
        <div className="min-w-0">
          <p className="flex items-baseline gap-2 text-foreground">
            <span className="text-2xl font-bold tracking-tight">{showCount ? count : ''}</span>
            <span className="text-sm font-medium text-muted-foreground">{title.toLowerCase()}</span>
          </p>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {actions}
          {canWrite && allowCreate && (
            <Button onClick={openNew}>
              <Plus className="h-4 w-4" /> Nouveau {singular}
            </Button>
          )}
        </div>
      </div>

      {/* Search */}
      {searchable && (
        <div className="relative mb-3 max-w-xs">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Rechercher ${title.toLowerCase()}…`}
            className="pl-8"
          />
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                {columns.map((c) => (
                  <TableHead key={c.key}>{c.label}</TableHead>
                ))}
                {(canWrite || rowActions) && (
                  <TableHead className="w-32 text-right">Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>
            <TableBody>
              {/* Skeleton rows while loading */}
              {isLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <TableRow key={`sk-${i}`}>
                    {Array.from({ length: colCount }).map((__, j) => (
                      <TableCell key={j}>
                        <Skeleton className={j === 0 ? 'h-4 max-w-[160px]' : 'h-4 max-w-[110px]'} />
                      </TableCell>
                    ))}
                  </TableRow>
                ))}

              {isError && (
                <TableRow>
                  <TableCell colSpan={colCount} className="text-destructive py-8 text-center">
                    {error?.message || 'Échec du chargement'}
                  </TableCell>
                </TableRow>
              )}

              {/* Empty: no records at all */}
              {!isLoading && !isError && count === 0 && (
                <TableRow>
                  <TableCell colSpan={colCount} className="py-14">
                    <div className="flex animate-fade-up flex-col items-center text-center text-muted-foreground">
                      <span className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                        <Inbox className="h-7 w-7" />
                      </span>
                      <p className="text-sm font-medium text-foreground">Aucun {title.toLowerCase()} pour le moment.</p>
                      <p className="mt-0.5 text-xs">Commencez par en créer un.</p>
                      {canWrite && allowCreate && (
                        <Button variant="outline" size="sm" className="mt-4" onClick={openNew}>
                          <Plus className="h-4 w-4" /> Créer votre premier {singular.toLowerCase()}
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {/* Empty: search returned nothing */}
              {!isLoading && !isError && count > 0 && filtered?.length === 0 && (
                <TableRow>
                  <TableCell colSpan={colCount} className="py-10 text-center text-muted-foreground">
                    Aucun résultat pour « {query} ».
                  </TableCell>
                </TableRow>
              )}

              {!isLoading &&
                !isError &&
                filtered?.map((row) => (
                  <TableRow key={row.id} className="group">
                    {columns.map((c) => (
                      <TableCell key={c.key}>
                        {c.render ? c.render(row) : row[c.key]}
                      </TableCell>
                    ))}
                    {(canWrite || rowActions) && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1 opacity-70 transition-opacity group-hover:opacity-100">
                          {rowActions && rowActions(row)}
                          {canWrite && (
                            <>
                              {allowEdit && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Modifier"
                                  onClick={() => openEdit(row)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>
                              )}
                              {!hideDelete && (
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  title="Supprimer"
                                  onClick={() => setConfirming(row)}
                                >
                                  <Trash2 className="h-4 w-4 text-destructive" />
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {editing !== null && (
        <ResourceForm
          open
          onClose={close}
          title={isEdit ? `Modifier ${singular}` : `Nouveau ${singular}`}
          fields={fields}
          schema={schema}
          initialValues={editing}
          onSubmit={onSubmit}
          submitting={create.isPending || update.isPending}
          serverError={serverError}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirming)}
        title={`Supprimer ${singular.toLowerCase()} ?`}
        message="Cette action est irréversible."
        loading={remove.isPending}
        onConfirm={onConfirmDelete}
        onCancel={() => setConfirming(null)}
      />
    </div>
  );
}
