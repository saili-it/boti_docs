import { useEffect, useMemo, useState } from 'react';
import { UserPlus, Check, X, Pencil, Wallet, FileText, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  Table, TableHeader, TableHead, TableBody, TableRow, TableCell,
} from '@/components/ui/table';
import {
  inscriptionsResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { formatDate as fmt, cn } from '@/lib/utils';
import {
  useValidateInscription,
  useRejectInscription,
  useDeleteInscription,
  useNiveauCapacity,
  useGrilleServices,
  useFacture,
  useAddPayment,
  useRemovePayment,
  useSignFacture,
} from './schooling.api';
import { DeleteDialog } from '@/components/resource/ArchiveDeleteDialogs';
import DocumentsSection from './DocumentsSection';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS_TABS = [
  { value: 'all', label: 'Tous' },
  { value: 'pending_validation', label: 'En attente' },
  { value: 'validated', label: 'À payer' },
  { value: 'completed', label: 'Complétées' },
  { value: 'rejected', label: 'Rejetées' },
];

const STATUS_LABEL = {
  pending_validation: 'en attente',
  validated: 'à payer',
  completed: 'complétée',
  rejected: 'rejetée',
};
const statusVariant = (s) =>
  s === 'completed' ? 'success' : s === 'validated' ? 'warning' : s === 'rejected' ? 'muted' : 'secondary';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

/**
 * A labelled form field (label + control). Defined at MODULE scope on purpose:
 * a component defined inside a parent's render is recreated on every keystroke,
 * which remounts the input and drops focus. Keeping it stable fixes that.
 */
function F({ label, children, required }) {
  return (
    <div className="space-y-1">
      <Label>{label}{required && ' *'}</Label>
      {children}
    </div>
  );
}

export default function InscriptionsPage() {
  const canWrite = useAuthStore((s) => s.can('enrollment:write'));
  const canDelete = useAuthStore((s) => s.can('enrollment:delete'));
  const [status, setStatus] = useState('all');
  const [formFor, setFormFor] = useState(null); // null | 'new' | inscription (edit)
  const [dossierFor, setDossierFor] = useState(null); // inscription whose facture to manage
  const [deleting, setDeleting] = useState(null); // inscription to delete
  const del = useDeleteInscription();

  const { data: inscriptions, isLoading } = inscriptionsResource.useList({
    type: 'new',
    ...(status === 'all' ? {} : { status }),
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Inscriptions
            {!isLoading && (
              <span className="ml-2 text-base font-normal text-muted-foreground">
                ({inscriptions?.length ?? 0})
              </span>
            )}
          </h1>
          <p className="text-sm text-muted-foreground">
            Le dossier reste <em>en attente de validation</em>. À la validation, une facture
            est générée ; une fois payée et signée, le reçu est émis et l’élève est créé.
          </p>
        </div>
        {canWrite && (
          <Button onClick={() => setFormFor('new')}>
            <UserPlus className="h-4 w-4" /> Nouvelle inscription
          </Button>
        )}
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <Button
            key={t.value}
            variant={status === t.value ? 'default' : 'outline'}
            size="sm"
            onClick={() => setStatus(t.value)}
          >
            {t.label}
          </Button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !inscriptions?.length ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            {status === 'all' ? 'Aucune inscription.' : 'Aucune inscription avec ce statut.'}
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="pt-6">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Candidat</TableHead>
                  <TableHead>Niveau</TableHead>
                  <TableHead>Année</TableHead>
                  <TableHead>Facture</TableHead>
                  <TableHead>Statut</TableHead>
                  {canWrite && <TableHead className="text-right">Actions</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {inscriptions.map((ins) => (
                  <TableRow key={ins.id}>
                    <TableCell className="font-medium">{ins.lastName} {ins.firstName}</TableCell>
                    <TableCell>{ins.level?.labelFr ?? '—'}</TableCell>
                    <TableCell>{ins.academicYear?.label ?? '—'}</TableCell>
                    <TableCell>
                      {ins.facture ? (
                        <span className="text-sm">
                          {ins.facture.number} · {money(ins.facture.paidAmount)}/{money(ins.facture.totalAmount)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={statusVariant(ins.status)}>{STATUS_LABEL[ins.status] ?? ins.status}</Badge>
                    </TableCell>
                    {(canWrite || canDelete) && (
                      <TableCell className="text-right">
                        <RowActions
                          inscription={ins}
                          canWrite={canWrite}
                          canDelete={canDelete}
                          onEdit={() => setFormFor(ins)}
                          onDossier={() => setDossierFor(ins)}
                          onDelete={() => setDeleting(ins)}
                        />
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      {formFor && (
        <InscriptionDialog
          inscription={formFor === 'new' ? null : formFor}
          onClose={() => setFormFor(null)}
        />
      )}

      {dossierFor && (
        <DossierDialog inscription={dossierFor} canWrite={canWrite} onClose={() => setDossierFor(null)} />
      )}

      {deleting && (
        <DeleteDialog
          title={`Supprimer le dossier — ${deleting.lastName} ${deleting.firstName}`}
          description="Suppression DÉFINITIVE de l’inscription et de sa facture/paiements. Irréversible."
          busy={del.isPending}
          onDelete={(reason) => del.mutateAsync({ id: deleting.id, reason })}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

function RowActions({ inscription, canWrite, canDelete, onEdit, onDossier, onDelete }) {
  const validate = useValidateInscription();
  const reject = useRejectInscription();
  const busy = validate.isPending || reject.isPending;
  const s = inscription.status;

  // Delete is allowed for any non-completed dossier (completed has a student).
  const deleteBtn = canDelete && s !== 'completed' && (
    <Button variant="ghost" size="icon" title="Supprimer le dossier" onClick={onDelete}>
      <Trash2 className="h-4 w-4 text-destructive" />
    </Button>
  );

  if (s === 'pending_validation') {
    return (
      <div className="flex justify-end gap-1">
        {canWrite && (
          <Button variant="ghost" size="icon" title="Modifier" disabled={busy} onClick={onEdit}>
            <Pencil className="h-4 w-4" />
          </Button>
        )}
        {canWrite && (
          <Button
            variant="ghost" size="icon" title="Rejeter" disabled={busy}
            onClick={() =>
              reject.mutate(inscription.id, {
                onSuccess: () => toast.success('Inscription rejetée'),
                onError: (e) => toast.error(e.message || 'Échec'),
              })
            }
          >
            <X className="h-4 w-4 text-red-600" />
          </Button>
        )}
        {canWrite && (
          <Button
            size="sm" disabled={busy}
            onClick={() =>
              validate.mutate(inscription.id, {
                onSuccess: () => toast.success('Validée — facture générée'),
                onError: (e) => toast.error(e.message || 'Échec de la validation'),
              })
            }
          >
            <Check className="h-4 w-4" /> Valider
          </Button>
        )}
        {deleteBtn}
      </div>
    );
  }

  if (s === 'validated') {
    return (
      <div className="flex justify-end gap-1">
        {canWrite && (
          <Button size="sm" variant="outline" onClick={onDossier}>
            <Wallet className="h-4 w-4" /> Dossier / Paiement
          </Button>
        )}
        {deleteBtn}
      </div>
    );
  }

  if (s === 'completed') {
    return (
      <Button size="sm" variant="ghost" onClick={onDossier}>
        <FileText className="h-4 w-4" /> Reçu
      </Button>
    );
  }

  // rejected (or other): allow delete only.
  return <div className="flex justify-end gap-1">{deleteBtn || <span className="text-muted-foreground text-xs">—</span>}</div>;
}

/* ----------------------------------------------------- Inscription form ----- */

/**
 * Soft capacity warning vs the planification target for the chosen niveau/année.
 * Shows places restantes / almost-full / complet (liste d'attente). Never blocks.
 */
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

  return (
    <div className={`rounded-md border px-3 py-2 text-sm ${styles[cap.status] ?? ''}`}>
      {msg}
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

/** Create or edit a pending inscription: full perso info + service selection. */
function InscriptionDialog({ inscription, onClose }) {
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

  // Services for the chosen niveau (obligatoires pre-checked + disabled).
  const { data: services } = useGrilleServices(form.levelId);
  const [chosen, setChosen] = useState(() => new Set()); // optionnel serviceIds ticked

  // Seed chosen from the inscription's existing optional services on first load.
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
      serviceIds: [...chosen], // obligatoires are added server-side
    };
    const opts = {
      onSuccess: () => {
        toast.success(isEdit ? 'Inscription mise à jour' : 'Inscription créée (en attente)');
        onClose();
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: inscription.id, ...payload }, opts);
    else create.mutate(payload, opts);
  };

  const busy = create.isPending || update.isPending;

  return (
    <Dialog open onClose={onClose} className="max-w-3xl">
      <DialogHeader
        title={isEdit ? 'Modifier l’inscription' : 'Nouvelle inscription'}
        description="Informations personnelles + services. Aucun élève n’est créé avant paiement et signature."
      />

      <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
        {/* Identity */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <F label="Niveau" required>
            <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
              <option value="">— Choisir —</option>
              {(levels || []).map((l) => (
                <option key={l.id} value={l.id}>{l.labelFr} ({l.cycle})</option>
              ))}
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
              {(years || []).map((y) => (
                <option key={y.id} value={y.id}>{y.label}{y.isCurrent ? ' (actuelle)' : ''}</option>
              ))}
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

        {/* Capacity vs planification target */}
        <CapacityBanner levelId={form.levelId} academicYearId={form.academicYearId} />

        {/* Contact */}
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
          <F label="Contact (nom)"><Input value={form.contactName} onChange={(e) => set('contactName', e.target.value)} /></F>
          <F label="Contact (téléphone)"><Input value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} /></F>
          <F label="Contact (email)"><Input value={form.contactEmail} onChange={(e) => set('contactEmail', e.target.value)} /></F>
        </div>
        <F label="Note"><Input value={form.notes} onChange={(e) => set('notes', e.target.value)} /></F>

        {/* Services */}
        <div>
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
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={s.obligatoire}
                        onChange={() => toggleService(s.serviceId)}
                      />
                      {s.name}
                      {s.obligatoire
                        ? <Badge variant="secondary">Obligatoire</Badge>
                        : <Badge variant="warning">Optionnel</Badge>}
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
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={busy}>Annuler</Button>
        <Button onClick={submit} disabled={busy}>{isEdit ? 'Enregistrer' : 'Créer'}</Button>
      </DialogFooter>
    </Dialog>
  );
}

/* --------------------------------------------------------- Dossier view ----- */

/** Manage a validated inscription's facture: installments + signature → reçu. */
function DossierDialog({ inscription, canWrite, onClose }) {
  const { data: facture, isLoading } = useFacture(inscription.id);
  const addPayment = useAddPayment();
  const removePayment = useRemovePayment();
  const sign = useSignFacture();

  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('cash');
  const [reference, setReference] = useState('');

  const balance = facture ? Math.max(0, facture.totalAmount - facture.paidAmount) : 0;
  const fullyPaid = facture && balance <= 0.001;
  const signed = facture?.status === 'signed';

  const pay = () => {
    const a = Number(amount);
    if (!a || a <= 0) return toast.error('Montant invalide');
    addPayment.mutate(
      { factureId: facture.id, amount: a, method, reference: reference || null },
      {
        onSuccess: () => { toast.success('Paiement enregistré'); setAmount(''); setReference(''); },
        onError: (e) => toast.error(e.message || 'Échec du paiement'),
      }
    );
  };

  const doSign = () =>
    sign.mutate(facture.id, {
      onSuccess: () => toast.success('Facture signée — reçu émis & élève créé'),
      onError: (e) => toast.error(e.message || 'Échec de la signature'),
    });

  return (
    <Dialog open onClose={onClose} className="max-w-2xl">
      <DialogHeader
        title={`Dossier — ${inscription.lastName} ${inscription.firstName}`}
        description="Facture (commande), paiements échelonnés, puis signature → reçu."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Chargement…</p>
      ) : !facture ? (
        <p className="text-sm text-muted-foreground">Aucune facture. Validez l’inscription d’abord.</p>
      ) : (
        <div className="space-y-4">
          {/* Facture header */}
          <div className="flex items-center justify-between rounded-md border p-3">
            <div>
              <div className="font-medium">{facture.number}</div>
              <Badge variant={signed ? 'success' : fullyPaid ? 'secondary' : 'warning'}>
                {facture.status}
              </Badge>
              {facture.receipt && (
                <span className="ml-2 text-sm text-green-700">Reçu : {facture.receipt.number}</span>
              )}
            </div>
            <div className="text-right text-sm">
              <div>Total : <span className="font-semibold">{money(facture.totalAmount)}</span></div>
              <div>Payé : {money(facture.paidAmount)}</div>
              <div className={balance > 0 ? 'text-amber-600' : 'text-green-700'}>
                Reste : {money(balance)}
              </div>
            </div>
          </div>

          {/* Lines */}
          <div className="overflow-hidden rounded-md border">
            <Table>
              <TableHeader>
                <TableRow><TableHead>Service</TableHead><TableHead>Type</TableHead><TableHead className="text-right">Montant</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {facture.lines.map((l) => (
                  <TableRow key={l.id}>
                    <TableCell>{l.label}</TableCell>
                    <TableCell>{l.obligatoire ? <Badge variant="secondary">Oblig.</Badge> : <Badge variant="warning">Option.</Badge>}</TableCell>
                    <TableCell className="text-right">{money(l.amount)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          {/* Documents */}
          <DocumentsSection inscriptionId={inscription.id} canWrite={canWrite} />

          {/* Payments */}
          <div>
            <div className="mb-1 text-sm font-medium">Paiements ({facture.payments.length})</div>
            {facture.payments.length === 0 ? (
              <p className="text-sm text-muted-foreground">Aucun paiement encore.</p>
            ) : (
              <div className="overflow-hidden rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow><TableHead>Date</TableHead><TableHead>Méthode</TableHead><TableHead>Réf.</TableHead><TableHead className="text-right">Montant</TableHead>{canWrite && !signed && <TableHead />}</TableRow>
                  </TableHeader>
                  <TableBody>
                    {facture.payments.map((p) => (
                      <TableRow key={p.id}>
                        <TableCell>{fmt(p.paidAt)}</TableCell>
                        <TableCell>{p.method}</TableCell>
                        <TableCell>{p.reference || '—'}</TableCell>
                        <TableCell className="text-right">{money(p.amount)}</TableCell>
                        {canWrite && !signed && (
                          <TableCell className="text-right">
                            <Button variant="ghost" size="icon" title="Supprimer"
                              onClick={() => removePayment.mutate(p.id, {
                                onSuccess: () => toast.success('Paiement supprimé'),
                                onError: (e) => toast.error(e.message || 'Échec'),
                              })}>
                              <X className="h-3.5 w-3.5 text-destructive" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>

          {/* Add payment */}
          {canWrite && !signed && (
            <div className="flex flex-wrap items-end gap-2 rounded-md border p-3">
              <div className="space-y-1">
                <Label className="text-xs">Montant (reste {money(balance)})</Label>
                <Input type="number" min={0} className="w-32" value={amount}
                  onChange={(e) => setAmount(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Méthode</Label>
                <Select className="w-32" value={method} onChange={(e) => setMethod(e.target.value)}>
                  <option value="cash">Espèces</option>
                  <option value="cheque">Chèque</option>
                  <option value="virement">Virement</option>
                  <option value="carte">Carte</option>
                </Select>
              </div>
              <div className="space-y-1">
                <Label className="text-xs">Référence</Label>
                <Input className="w-36" value={reference} onChange={(e) => setReference(e.target.value)} />
              </div>
              <Button disabled={addPayment.isPending || balance <= 0} onClick={pay}>
                <Wallet className="h-4 w-4" /> Encaisser
              </Button>
            </div>
          )}

          {/* Sign */}
          {!signed && (
            <div className="flex items-center justify-between rounded-md border border-primary/30 bg-primary/5 p-3">
              <span className="text-sm">
                {fullyPaid
                  ? 'Facture entièrement payée — signez pour émettre le reçu et créer l’élève.'
                  : 'Réglez le solde pour pouvoir signer.'}
              </span>
              {canWrite && (
                <Button disabled={!fullyPaid || sign.isPending} onClick={doSign}>
                  <Check className="h-4 w-4" /> Signer & créer l’élève
                </Button>
              )}
            </div>
          )}
          {signed && (
            <div className="rounded-md border border-green-300 bg-green-50 p-3 text-sm text-green-800">
              Dossier complété — reçu {facture.receipt?.number} émis, élève créé et inscrit.
            </div>
          )}
        </div>
      )}

      <DialogFooter>
        <Button variant="outline" onClick={onClose}>Fermer</Button>
      </DialogFooter>
    </Dialog>
  );
}
