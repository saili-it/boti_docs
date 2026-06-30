import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { inscriptionsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import { formatDate as fmt, cn } from '@/lib/utils';
import { useGrilleServices, useNiveauCapacity } from './schooling.api';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * A labelled form field (module scope on purpose — defining it inside the parent
 * remounts inputs on each keystroke and drops focus).
 */
function F({ label, children, required }) {
  return (
    <div className="space-y-1">
      <Label>{label}{required && ' *'}</Label>
      {children}
    </div>
  );
}

const emptyForm = (years) => ({
  firstName: '', lastName: '', firstNameAr: '', lastNameAr: '',
  levelId: '', academicYearId: years?.find((y) => y.isCurrent)?.id ?? '',
  gender: '', dateOfBirth: '', birthPlace: '',
  masarCode: '', matricule: '', previousSchool: '',
  frenchLanguage: false, address: '',
  inscriptionDate: '', entryDate: '',
  contactName: '', contactPhone: '', contactEmail: '', notes: '',
});

/** Soft capacity warning vs the planification target for the chosen niveau/année. */
function CapacityBanner({ levelId, academicYearId }) {
  const { data: cap } = useNiveauCapacity(levelId, academicYearId);
  if (!cap || cap.status === 'no_target') return null;
  const styles = {
    open: 'border-green-300 bg-green-50 text-green-800',
    almost_full: 'border-amber-300 bg-amber-50 text-amber-800',
    full: 'border-red-300 bg-red-50 text-red-800',
  };
  const msg =
    cap.status === 'full'
      ? `Effectif cible atteint (${cap.taken}/${cap.target}) — l'élève ira en liste d'attente 🔴`
      : cap.status === 'almost_full'
        ? `${cap.remaining} place(s) restante(s) sur ${cap.target} ⚠️`
        : `${cap.remaining} place(s) restante(s) sur ${cap.target}`;
  return <div className={`rounded-md border px-3 py-2 text-sm ${styles[cap.status] ?? ''}`}>{msg}</div>;
}

/**
 * The inscription form (create or edit a pending dossier). Full infos personnelles
 * + service selection. `inscription` = the row to edit (null/undefined = create).
 * `onDone(savedInscription)` is called after a successful save; `onCancel` backs out.
 */
export default function InscriptionForm({ inscription, onDone, onCancel }) {
  const isEdit = Boolean(inscription);
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = inscriptionsResource.useCreate();
  const update = inscriptionsResource.useUpdate();

  const [form, setForm] = useState(() => {
    const base = emptyForm(years);
    if (!inscription) return base;
    return {
      ...base,
      firstName: inscription.firstName ?? '',
      lastName: inscription.lastName ?? '',
      firstNameAr: inscription.firstNameAr ?? '',
      lastNameAr: inscription.lastNameAr ?? '',
      levelId: inscription.level?.id ?? inscription.levelId ?? '',
      academicYearId: inscription.academicYear?.id ?? inscription.academicYearId ?? base.academicYearId,
      gender: inscription.gender ?? '',
      dateOfBirth: fmt(inscription.dateOfBirth),
      birthPlace: inscription.birthPlace ?? '',
      masarCode: inscription.masarCode ?? '',
      matricule: inscription.matricule ?? '',
      previousSchool: inscription.previousSchool ?? '',
      frenchLanguage: inscription.frenchLanguage ?? false,
      address: inscription.address ?? '',
      inscriptionDate: fmt(inscription.inscriptionDate),
      entryDate: fmt(inscription.entryDate),
      contactName: inscription.contactName ?? '',
      contactPhone: inscription.contactPhone ?? '',
      contactEmail: inscription.contactEmail ?? '',
      notes: inscription.notes ?? '',
    };
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const { data: services } = useGrilleServices(form.levelId);
  const [chosen, setChosen] = useState(() => new Set());
  useEffect(() => {
    if (isEdit && inscription?.services) {
      setChosen(new Set(inscription.services.filter((s) => !s.obligatoire).map((s) => s.serviceId)));
    }
  }, [isEdit, inscription]);

  const toggleService = (id) =>
    setChosen((s) => {
      const next = new Set(s);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const totalEstimate = useMemo(() => {
    if (!services) return 0;
    return services
      .filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .reduce((sum, s) => sum + (s.price || 0), 0);
  }, [services, chosen]);

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.levelId || !form.academicYearId || !form.gender) {
      return toast.error('Niveau, sexe, nom et prénom et année sont requis');
    }
    const payload = {
      ...form,
      dateOfBirth: form.dateOfBirth || null,
      inscriptionDate: form.inscriptionDate || null,
      entryDate: form.entryDate || null,
      contactEmail: form.contactEmail || null,
      serviceIds: [...chosen],
    };
    const opts = {
      onSuccess: (saved) => {
        toast.success(isEdit ? 'Inscription mise à jour' : 'Inscription créée (en attente)');
        onDone?.(saved);
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: inscription.id, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-5 pt-6">
          {/* Identity */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <F label="Niveau" required>
              <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
                <option value="">— Choisir —</option>
                {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>)}
              </Select>
            </F>
            <F label="Sexe" required>
              <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="">— Choisir —</option>
                <option value="M">Garçon</option>
                <option value="F">Fille</option>
              </Select>
            </F>
            <F label="Promotion (année)" required>
              <Select value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
                <option value="">— Choisir —</option>
                {(years || []).map((y) => <option key={y.id} value={y.id}>{y.label}{y.isCurrent ? ' (actuelle)' : ''}</option>)}
              </Select>
            </F>
            <F label="Nom" required><Input value={form.lastName} onChange={(e) => set('lastName', e.target.value)} /></F>
            <F label="Prénom" required><Input value={form.firstName} onChange={(e) => set('firstName', e.target.value)} /></F>
            <F label="Nom et Prénom (Arabe)">
              <Input dir="rtl" value={form.lastNameAr} onChange={(e) => set('lastNameAr', e.target.value)} />
            </F>
            <F label="Date de naissance"><Input type="date" value={form.dateOfBirth} onChange={(e) => set('dateOfBirth', e.target.value)} /></F>
            <F label="Lieu de naissance"><Input value={form.birthPlace} onChange={(e) => set('birthPlace', e.target.value)} /></F>
            <F label="Massar"><Input value={form.masarCode} onChange={(e) => set('masarCode', e.target.value)} /></F>
            <F label="Matricule"><Input value={form.matricule} onChange={(e) => set('matricule', e.target.value)} /></F>
            <F label="Ancien établissement"><Input value={form.previousSchool} onChange={(e) => set('previousSchool', e.target.value)} /></F>
            <F label="Date d'inscription"><Input type="date" value={form.inscriptionDate} onChange={(e) => set('inscriptionDate', e.target.value)} /></F>
            <F label="Date d'entrée"><Input type="date" value={form.entryDate} onChange={(e) => set('entryDate', e.target.value)} /></F>
            <F label="Adresse"><Input value={form.address} onChange={(e) => set('address', e.target.value)} /></F>
            <label className="flex items-center gap-2 pt-6 text-sm">
              <input type="checkbox" checked={form.frenchLanguage} onChange={(e) => set('frenchLanguage', e.target.checked)} />
              Langue Française
            </label>
          </div>

          <CapacityBanner levelId={form.levelId} academicYearId={form.academicYearId} />

          {/* Contact */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            <F label="Contact (nom)"><Input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} /></F>
            <F label="Contact (téléphone)"><Input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} /></F>
            <F label="Contact (email)"><Input value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} /></F>
          </div>
          <F label="Note"><Input value={form.notes} onChange={(e) => set('notes', e.target.value)} /></F>
        </CardContent>
      </Card>

      {/* Services */}
      <Card>
        <CardContent className="pt-6">
          <Label>Services</Label>
          <p className="mb-2 text-xs text-muted-foreground">
            Les services obligatoires sont déjà inclus. Cochez les services optionnels souhaités.
          </p>
          {!form.levelId ? (
            <p className="rounded-md border p-3 text-sm text-muted-foreground">Choisissez un niveau pour voir les services.</p>
          ) : !services?.length ? (
            <p className="rounded-md border p-3 text-sm text-muted-foreground">Aucun service tarifé pour ce niveau.</p>
          ) : (
            <div className="overflow-hidden rounded-md border">
              {services.map((s) => {
                const checked = s.obligatoire || chosen.has(s.serviceId);
                return (
                  <label
                    key={s.serviceId}
                    className={cn('flex items-center justify-between border-b px-3 py-2 last:border-0',
                      s.obligatoire ? 'bg-muted/30' : 'cursor-pointer hover:bg-muted/20')}
                  >
                    <span className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={checked} disabled={s.obligatoire} onChange={() => toggleService(s.serviceId)} />
                      {s.name}
                      {s.obligatoire ? <Badge variant="secondary">Obligatoire</Badge> : <Badge variant="warning">Optionnel</Badge>}
                    </span>
                    <span className="text-sm font-medium">{money(s.price)}</span>
                  </label>
                );
              })}
              <div className="flex justify-between bg-muted/40 px-3 py-2 text-sm font-semibold">
                <span>Total estimé</span>
                <span>{money(totalEstimate)}</span>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Footer actions */}
      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}>{isEdit ? 'Enregistrer' : 'Créer l’inscription'}</Button>
      </div>
    </div>
  );
}
