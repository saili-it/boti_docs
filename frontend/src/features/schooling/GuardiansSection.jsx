import { useState } from 'react';
import { UserPlus, Pencil, Trash2, Star, Phone, Mail, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { toast } from '@/stores/toast.store';
import {
  useGuardians,
  useAddGuardian,
  useUpdateGuardian,
  useRemoveGuardian,
} from './guardians.api';

const RELATIONSHIP_LABEL = { pere: 'Père', mere: 'Mère', tuteur: 'Tuteur' };
const RELATIONSHIPS = Object.keys(RELATIONSHIP_LABEL);
const MAX = 2;

const EMPTY = { relationship: 'pere', firstName: '', lastName: '', phone: '', email: '', address: '', isPrimary: false };

/**
 * Tuteurs (guardians) panel on the student fiche. Up to 2 guardians, each with a
 * type (Père/Mère/Tuteur) and a "principal" flag. Add/edit via an inline form.
 */
export default function GuardiansSection({ studentId, canWrite }) {
  const { data: guardians, isLoading } = useGuardians(studentId);
  const add = useAddGuardian(studentId);
  const update = useUpdateGuardian(studentId);
  const remove = useRemoveGuardian(studentId);

  const [editing, setEditing] = useState(null); // form values or null

  const list = guardians ?? [];
  const atMax = list.length >= MAX;

  const openNew = () => setEditing({ ...EMPTY });
  const openEdit = (g) =>
    setEditing({
      id: g.id,
      relationship: g.relationship,
      firstName: g.firstName ?? '',
      lastName: g.lastName ?? '',
      phone: g.phone ?? '',
      email: g.email ?? '',
      address: g.address ?? '',
      isPrimary: g.isPrimary,
    });

  const submit = async (values) => {
    const payload = {
      relationship: values.relationship,
      firstName: values.firstName.trim(),
      lastName: values.lastName.trim(),
      phone: values.phone?.trim() || null,
      email: values.email?.trim() || null,
      address: values.address?.trim() || null,
      isPrimary: Boolean(values.isPrimary),
    };
    try {
      if (values.id) {
        await update.mutateAsync({ linkId: values.id, ...payload });
        toast.success('Tuteur mis à jour');
      } else {
        await add.mutateAsync(payload);
        toast.success('Tuteur ajouté');
      }
      setEditing(null);
    } catch (e) {
      toast.error(e?.message || "Échec de l'enregistrement");
    }
  };

  const setPrimary = (g) =>
    update.mutate(
      { linkId: g.id, isPrimary: true },
      {
        onSuccess: () => toast.success('Tuteur principal mis à jour'),
        onError: (e) => toast.error(e?.message || 'Échec'),
      }
    );

  const onRemove = (g) => {
    if (!window.confirm('Supprimer ce tuteur ?')) return;
    remove.mutate(g.id, {
      onSuccess: () => toast.success('Tuteur supprimé'),
      onError: (e) => toast.error(e?.message || 'Échec'),
    });
  };

  if (isLoading) return <p className="py-2 text-sm text-muted-foreground">Chargement des tuteurs…</p>;

  return (
    <div className="space-y-3">
      {!list.length && !editing && (
        <p className="text-sm text-muted-foreground">Aucun tuteur enregistré.</p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        {list.map((g) => (
          <div key={g.id} className="rounded-lg border p-3">
            <div className="mb-1 flex items-center gap-2">
              <Badge variant="secondary">{RELATIONSHIP_LABEL[g.relationship] ?? g.relationship}</Badge>
              {g.isPrimary && (
                <Badge variant="success" className="gap-1">
                  <Star className="h-3 w-3" /> Principal
                </Badge>
              )}
            </div>
            <p className="font-medium">{[g.firstName, g.lastName].filter(Boolean).join(' ') || '—'}</p>
            <div className="mt-1 space-y-0.5 text-sm text-muted-foreground">
              {g.phone && <p className="flex items-center gap-1.5"><Phone className="h-3.5 w-3.5" /> {g.phone}</p>}
              {g.email && <p className="flex items-center gap-1.5"><Mail className="h-3.5 w-3.5" /> {g.email}</p>}
              {g.address && <p className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" /> {g.address}</p>}
            </div>
            {canWrite && (
              <div className="mt-2 flex flex-wrap gap-1">
                <Button variant="ghost" size="sm" onClick={() => openEdit(g)}>
                  <Pencil className="h-3.5 w-3.5" /> Modifier
                </Button>
                {!g.isPrimary && (
                  <Button variant="ghost" size="sm" onClick={() => setPrimary(g)}>
                    <Star className="h-3.5 w-3.5" /> Principal
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => onRemove(g)}>
                  <Trash2 className="h-3.5 w-3.5 text-destructive" /> Supprimer
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>

      {editing && (
        <GuardianForm
          values={editing}
          isFirst={list.length === 0 && !editing.id}
          submitting={add.isPending || update.isPending}
          onChange={setEditing}
          onSubmit={() => submit(editing)}
          onCancel={() => setEditing(null)}
        />
      )}

      {canWrite && !editing && !atMax && (
        <Button variant="outline" size="sm" onClick={openNew}>
          <UserPlus className="h-4 w-4" /> Ajouter un tuteur
        </Button>
      )}
      {atMax && !editing && (
        <p className="text-xs text-muted-foreground">Maximum de 2 tuteurs atteint.</p>
      )}
    </div>
  );
}

function GuardianForm({ values, isFirst, submitting, onChange, onSubmit, onCancel }) {
  const set = (patch) => onChange({ ...values, ...patch });
  const isEdit = Boolean(values.id);

  const submit = (e) => {
    e.preventDefault();
    if (!values.firstName?.trim() || !values.lastName?.trim()) {
      return toast.error('Nom et prénom requis');
    }
    onSubmit();
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border bg-muted/30 p-3">
      <p className="text-sm font-medium">{isEdit ? 'Modifier le tuteur' : 'Nouveau tuteur'}</p>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Type</Label>
          <Select value={values.relationship} onChange={(e) => set({ relationship: e.target.value })}>
            {RELATIONSHIPS.map((r) => <option key={r} value={r}>{RELATIONSHIP_LABEL[r]}</option>)}
          </Select>
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={isFirst ? true : Boolean(values.isPrimary)}
              disabled={isFirst}
              onChange={(e) => set({ isPrimary: e.target.checked })}
            />
            Tuteur principal{isFirst ? ' (1er, automatique)' : ''}
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Prénom</Label>
          <Input value={values.firstName} onChange={(e) => set({ firstName: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Nom</Label>
          <Input value={values.lastName} onChange={(e) => set({ lastName: e.target.value })} />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1">
          <Label className="text-xs">Téléphone</Label>
          <Input value={values.phone} onChange={(e) => set({ phone: e.target.value })} />
        </div>
        <div className="space-y-1">
          <Label className="text-xs">Email</Label>
          <Input type="email" value={values.email} onChange={(e) => set({ email: e.target.value })} />
        </div>
      </div>
      <div className="space-y-1">
        <Label className="text-xs">Adresse</Label>
        <Input value={values.address} onChange={(e) => set({ address: e.target.value })} />
      </div>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>Annuler</Button>
        <Button type="submit" size="sm" disabled={submitting}>
          {submitting ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </div>
    </form>
  );
}
