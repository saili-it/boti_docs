import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import {
  inscriptionsResource,
  levelsResource,
  academicYearsResource,
  prospectsResource,
} from '@/lib/resources';
import { formatDate as fmt, cn, selectableYears } from '@/lib/utils';
import { useGrilleServices, useNiveauCapacity } from './schooling.api';
import { toast } from '@/stores/toast.store';

const money = (n) => `${(Number(n) || 0).toLocaleString('fr-FR')} DH`;

// "Comment avez-vous connu Jean Cocteau ?" — mirrors PROSPECT_SOURCE on the backend.
const SOURCES = [
  { value: 'fb', label: 'Facebook' },
  { value: 'ig', label: 'Instagram' },
  { value: 'google', label: 'Google' },
  { value: 'reco', label: 'Recommandation' },
  { value: 'preinscription', label: 'Préinscription' },
  { value: 'other', label: 'Autre' },
];
const sourceLabel = (v) => SOURCES.find((s) => s.value === v)?.label ?? v;

// Type du tuteur principal — mirrors GUARDIAN_RELATIONSHIP on the backend.
const GUARDIAN_RELATIONSHIPS = [
  { value: 'pere', label: 'Père' },
  { value: 'mere', label: 'Mère' },
  { value: 'tuteur', label: 'Tuteur' },
];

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

const emptyStudent = (years) => ({
  firstName: '', lastName: '', firstNameAr: '', lastNameAr: '',
  levelId: '', academicYearId: years?.find((y) => y.isCurrent)?.id ?? '',
  gender: '', dateOfBirth: '', birthPlace: '',
  masarCode: '', matricule: '', previousSchool: '',
  frenchLanguage: false, address: '',
  inscriptionDate: '', entryDate: '', notes: '',
  guardianRelationship: 'pere',
});

const emptyProspect = () => ({
  firstName: '', lastName: '', phone: '', email: '', address: '',
  source: '', sourceDetail: '',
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

/** The stepper header (Prospect → Élève → Services). */
function Stepper({ step, steps }) {
  return (
    <div className="flex items-center gap-2">
      {steps.map((label, i) => {
        const n = i + 1;
        const done = n < step;
        const active = n === step;
        return (
          <div key={label} className="flex items-center gap-2">
            <div
              className={cn(
                'flex h-7 w-7 items-center justify-center rounded-full text-xs font-semibold',
                done && 'bg-primary text-primary-foreground',
                active && 'bg-primary/15 text-primary ring-2 ring-primary/40',
                !done && !active && 'bg-muted text-muted-foreground'
              )}
            >
              {done ? <Check className="h-4 w-4" /> : n}
            </div>
            <span className={cn('text-sm', active ? 'font-medium text-foreground' : 'text-muted-foreground')}>
              {label}
            </span>
            {n < steps.length && <span className="mx-1 h-px w-6 bg-border" />}
          </div>
        );
      })}
    </div>
  );
}

/** Step 1 — the prospect (parent) + source. Or reuse an existing prospect. */
function ProspectStep({ prospects, existingId, setExistingId, prospect, setP, guardianRelationship, onRelationship, onNext, onCancel, busy }) {
  const reuse = Boolean(existingId);
  const validNew =
    prospect.firstName && prospect.lastName && prospect.source &&
    (prospect.source !== 'other' || prospect.sourceDetail.trim());

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-4 pt-6">
          <F label="Parent existant (frère/sœur déjà inscrit)">
            <Select value={existingId} onChange={(e) => setExistingId(e.target.value)}>
              <option value="">— Nouveau parent —</option>
              {(prospects || []).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.lastName} {p.firstName}
                  {p.phone ? ` · ${p.phone}` : ''}
                  {p._count?.inscriptions ? ` · ${p._count.inscriptions} inscription(s)` : ''}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Choisissez un parent déjà enregistré pour inscrire un autre enfant, ou laissez «&nbsp;Nouveau parent&nbsp;».
            </p>
          </F>

          <F label="Lien de parenté" required>
            <Select value={guardianRelationship} onChange={(e) => onRelationship(e.target.value)}>
              {GUARDIAN_RELATIONSHIPS.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Type de tuteur principal créé automatiquement pour l'élève à la signature du dossier.
            </p>
          </F>

          {!reuse && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <F label="Nom du parent" required>
                  <Input value={prospect.lastName} onChange={(e) => setP('lastName', e.target.value)} />
                </F>
                <F label="Prénom du parent" required>
                  <Input value={prospect.firstName} onChange={(e) => setP('firstName', e.target.value)} />
                </F>
                <F label="Téléphone">
                  <Input value={prospect.phone} onChange={(e) => setP('phone', e.target.value)} />
                </F>
                <F label="Email">
                  <Input value={prospect.email} onChange={(e) => setP('email', e.target.value)} />
                </F>
                <F label="Adresse">
                  <Input value={prospect.address} onChange={(e) => setP('address', e.target.value)} />
                </F>
              </div>

              <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
                <F label="Comment avez-vous connu Jean Cocteau ?" required>
                  <Select value={prospect.source} onChange={(e) => setP('source', e.target.value)}>
                    <option value="">— Choisir —</option>
                    {SOURCES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                  </Select>
                </F>
                {prospect.source === 'other' && (
                  <F label="Précisez" required>
                    <Input value={prospect.sourceDetail} onChange={(e) => setP('sourceDetail', e.target.value)} />
                  </F>
                )}
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onCancel} disabled={busy}>Annuler</Button>
        <Button onClick={onNext} disabled={busy || (!reuse && !validNew)}>
          {busy ? 'Enregistrement…' : 'Suivant'}
        </Button>
      </div>
    </div>
  );
}

/** Step 2 — the élève (student) infos personnelles. `hideNav` hides the wizard
 *  footer so the same fields can be reused inside the flat edit form. */
function StudentStep({ form, set, levels, years, onBack, onNext, hideNav }) {
  const valid = form.firstName && form.lastName && form.levelId && form.academicYearId && form.gender;
  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="space-y-5 pt-6">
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
                {selectableYears(years, form.academicYearId).map((y) => <option key={y.id} value={y.id}>{y.label}{y.isCurrent ? ' (actuelle)' : ''}</option>)}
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
            <F label="Matricule">
              <Input
                value={form.matricule}
                readOnly
                disabled
                placeholder="Généré automatiquement à la validation"
              />
            </F>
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
          <F label="Note"><Input value={form.notes} onChange={(e) => set('notes', e.target.value)} /></F>
        </CardContent>
      </Card>

      {!hideNav && (
        <div className="flex justify-between gap-2">
          <Button variant="outline" onClick={onBack}>Précédent</Button>
          <Button
            onClick={() =>
              valid ? onNext() : toast.error('Niveau, sexe, nom et prénom et année sont requis')
            }
          >
            Suivant
          </Button>
        </div>
      )}
    </div>
  );
}

/** Step 3 — services + submit. `hideNav` hides the wizard footer (edit form). */
function ServicesStep({ levelId, chosen, toggleService, onBack, onSubmit, busy, submitLabel, hideNav }) {
  const { data: services } = useGrilleServices(levelId);
  const totalEstimate = useMemo(() => {
    if (!services) return 0;
    return services
      .filter((s) => s.obligatoire || chosen.has(s.serviceId))
      .reduce((sum, s) => sum + (s.price || 0), 0);
  }, [services, chosen]);

  return (
    <div className="space-y-5">
      <Card>
        <CardContent className="pt-6">
          <Label>Services</Label>
          <p className="mb-2 text-xs text-muted-foreground">
            Les services obligatoires sont déjà inclus. Cochez les services optionnels souhaités.
          </p>
          {!levelId ? (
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

      {!hideNav && (
        <div className="flex justify-between gap-2">
          <Button variant="outline" onClick={onBack} disabled={busy}>Précédent</Button>
          <Button onClick={onSubmit} disabled={busy}>{busy ? 'Enregistrement…' : submitLabel}</Button>
        </div>
      )}
    </div>
  );
}

/**
 * Inscription form. CREATE mode is a 3-step wizard:
 *   1. Prospect (parent + "comment avez-vous connu") — or reuse an existing one,
 *   2. Élève (infos personnelles + niveau/année),
 *   3. Services (basket the facture is built from).
 * EDIT mode keeps a single flat form (no prospect step — the dossier already exists).
 * `onDone(saved)` runs after a successful save; `onCancel` backs out.
 */
export default function InscriptionForm({ inscription, seed, onDone, onCancel }) {
  const isEdit = Boolean(inscription);
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const { data: prospects } = prospectsResource.useList();
  const create = inscriptionsResource.useCreate();
  const update = inscriptionsResource.useUpdate();
  const createProspect = prospectsResource.useCreate();

  const [step, setStep] = useState(1);

  // Prospect state (create mode step 1). Seeded from a préinscription lead when
  // present — contact prefilled, source defaulted to "preinscription".
  const [prospect, setProspect] = useState(() => {
    const base = emptyProspect();
    if (!seed?.prospect) return base;
    return {
      ...base,
      firstName: seed.prospect.firstName ?? '',
      lastName: seed.prospect.lastName ?? '',
      phone: seed.prospect.phone ?? '',
      email: seed.prospect.email ?? '',
      source: 'preinscription',
    };
  });
  const [existingProspectId, setExistingProspectId] = useState('');
  const [prospectId, setProspectId] = useState(null); // resolved id used at submit
  const setP = (k, v) => setProspect((p) => ({ ...p, [k]: v }));

  // Student/dossier state.
  const [form, setForm] = useState(() => {
    const base = emptyStudent(years);
    if (seed?.student) {
      return {
        ...base,
        firstName: seed.student.firstName ?? '',
        lastName: seed.student.lastName ?? '',
        levelId: seed.student.levelId ?? '',
        academicYearId: seed.student.academicYearId ?? base.academicYearId,
      };
    }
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
      notes: inscription.notes ?? '',
      guardianRelationship: inscription.guardianRelationship ?? 'pere',
    };
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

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

  const busy = create.isPending || update.isPending || createProspect.isPending;

  // Step 1 → 2: persist the prospect now (lead is kept even if abandoned), or
  // reuse the selected existing prospect.
  const goFromProspect = () => {
    if (existingProspectId) {
      setProspectId(existingProspectId);
      setStep(2);
      return;
    }
    createProspect.mutate(prospect, {
      onSuccess: (saved) => {
        setProspectId(saved.id);
        setStep(2);
      },
      onError: (e) => toast.error(e.message || 'Échec de l’enregistrement du parent'),
    });
  };

  const buildPayload = () => {
    // matricule is auto-generated on validation, never submitted from the form.
    const { matricule, ...rest } = form;
    return {
      ...rest,
      dateOfBirth: form.dateOfBirth || null,
      inscriptionDate: form.inscriptionDate || null,
      entryDate: form.entryDate || null,
      serviceIds: [...chosen],
      ...(prospectId ? { prospectId } : {}),
      ...(seed?.preinscriptionId ? { preinscriptionId: seed.preinscriptionId } : {}),
    };
  };

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.levelId || !form.academicYearId || !form.gender) {
      return toast.error('Niveau, sexe, nom et prénom et année sont requis');
    }
    const opts = {
      onSuccess: (saved) => {
        toast.success(isEdit ? 'Inscription mise à jour' : 'Inscription créée (en attente)');
        onDone?.(saved);
      },
      onError: (e) => toast.error(e.message || 'Échec'),
    };
    if (isEdit) update.mutate({ id: inscription.id, ...buildPayload() }, opts);
    else create.mutate(buildPayload(), opts);
  };

  // EDIT mode: single flat form (student fields + services, no prospect step).
  if (isEdit) {
    return (
      <div className="space-y-5">
        <StudentStep form={form} set={set} levels={levels} years={years} hideNav />
        <ServicesStep levelId={form.levelId} chosen={chosen} toggleService={toggleService} hideNav />
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel} disabled={busy}>Annuler</Button>
          <Button onClick={submit} disabled={busy}>{busy ? 'Enregistrement…' : 'Enregistrer'}</Button>
        </div>
      </div>
    );
  }

  // CREATE mode: the 3-step wizard.
  return (
    <div className="space-y-5">
      <Stepper step={step} steps={['Parent', 'Élève', 'Services']} />

      {step === 1 && (
        <ProspectStep
          prospects={prospects}
          existingId={existingProspectId}
          setExistingId={setExistingProspectId}
          prospect={prospect}
          setP={setP}
          guardianRelationship={form.guardianRelationship}
          onRelationship={(v) => set('guardianRelationship', v)}
          onNext={goFromProspect}
          onCancel={onCancel}
          busy={busy}
        />
      )}

      {step === 2 && (
        <StudentStep
          form={form}
          set={set}
          levels={levels}
          years={years}
          onBack={() => setStep(1)}
          onNext={() => setStep(3)}
        />
      )}

      {step === 3 && (
        <ServicesStep
          levelId={form.levelId}
          chosen={chosen}
          toggleService={toggleService}
          onBack={() => setStep(2)}
          onSubmit={submit}
          busy={busy}
          submitLabel="Créer l’inscription"
        />
      )}
    </div>
  );
}
