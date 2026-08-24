import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  UploadCloud, X, Search, UserPlus, Check, ArrowLeft, GraduationCap, IdCard,
  Contact, Camera, Users, AlertCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import ArabicField from '@/components/ui/arabic-field';
import { api } from '@/lib/api';
import { studentsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import { useUploadStudentPhoto } from './documents.api';
import { selectableYears, cn } from '@/lib/utils';
import { GENDERS } from './schooling.schemas';
import { toast } from '@/stores/toast.store';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const nowYear = new Date().getUTCFullYear();
const DOB_YEARS = Array.from({ length: 40 }, (_, i) => nowYear - 2 - i);

/**
 * « Nouvel élève » — un formulaire long, découpé en blocs qui ont un sens.
 *
 * ------------------------------------------------------------------------
 * UN FORMULAIRE LONG DOIT DIRE OÙ L'ON EN EST ET NE JAMAIS CACHER SON BOUTON.
 * ------------------------------------------------------------------------
 *
 * Vingt champs empilés en une seule colonne, avec « Enregistrer » tout en bas,
 * obligeaient à redescendre à l'aveugle pour savoir s'il manquait quelque chose.
 * D'où deux décisions :
 *
 *  - SIX BLOCS NUMÉROTÉS. Chacun répond à une question (« quelle scolarité ? »,
 *    « qui est-ce ? », « quel dossier ? »…). On sait à tout moment dans quel
 *    tiers du formulaire on se trouve, et un champ égaré se retrouve.
 *
 *  - UNE BARRE COLLÉE EN BAS qui compte les champs obligatoires encore vides et
 *    les NOMME. Les obligations (promotion, niveau, nom, prénom, leurs versions
 *    arabes, le sexe) sont dispersées dans deux blocs différents ; sans ce rappel
 *    permanent, on ne les découvrait qu'au moment du refus, une fois le
 *    formulaire déjà rempli.
 */
export default function StudentFormPage() {
  const navigate = useNavigate();
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = studentsResource.useCreate();
  const uploadPhoto = useUploadStudentPhoto();

  const writableYears = useMemo(() => selectableYears(years), [years]);
  const defaultYear = writableYears.find((y) => y.isCurrent) ?? writableYears[0];

  const [form, setForm] = useState({
    // Le sexe part VIDE, alors qu'il valait « M » par défaut.
    // Un défaut sur une donnée d'état civil ne se relit pas : personne ne
    // corrige un champ déjà rempli, et les fiches ressortaient garçons par
    // simple absence de choix.
    academicYearId: '', levelId: '', gender: '',
    firstName: '', lastName: '', firstNameAr: '', lastNameAr: '',
    dobDay: '', dobMonth: '', dobYear: '',
    birthPlace: '', inscriptionDate: '', entryDate: '',
    masarCode: '', previousSchool: '', matricule: '', cin: '',
    email: '', phone: '', quartier: '', address: '', note: '',
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  // Default the year + entry date once years load.
  const yearId = form.academicYearId || defaultYear?.id || '';
  const entryDefault = form.entryDate || (defaultYear ? String(defaultYear.startDate).slice(0, 10) : '');

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);

  const [parent, setParent] = useState(null); // { id, label } chosen existing parent
  const [newParent, setNewParent] = useState(null); // creating a new parent

  const onPhoto = (file) => {
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const dob = useMemo(() => {
    if (!form.dobYear || !form.dobMonth || !form.dobDay) return null;
    return `${form.dobYear}-${String(form.dobMonth).padStart(2, '0')}-${String(form.dobDay).padStart(2, '0')}`;
  }, [form.dobYear, form.dobMonth, form.dobDay]);

  /**
   * Ce qui manque encore, NOMMÉ.
   *
   * Exactement les quatre contrôles que `submit` applique, dans le même ordre :
   * les deux listes ne peuvent donc pas se contredire, et la barre du bas ne
   * promet jamais un enregistrement que la validation refusera.
   */
  const manquants = [
    !form.lastName.trim() && 'Nom',
    !form.firstName.trim() && 'Prénom',
    // Les noms en arabe sont exigés ICI, à la saisie, et nulle part ailleurs.
    // Le serveur continue de les accepter vides : les élèves déjà enregistrés
    // n'en ont pas, et l'inscription qui devient élève à la signature n'en
    // collecte pas encore. Une obligation posée en base rejetterait ces
    // dossiers-là bien après coup, pour une donnée que personne ne peut plus
    // saisir à ce moment.
    !form.lastNameAr.trim() && 'Nom en arabe',
    !form.firstNameAr.trim() && 'Prénom en arabe',
    !form.gender && 'Sexe',
    !yearId && 'Promotion',
    !form.levelId && 'Niveau',
  ].filter(Boolean);

  const submit = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) return toast.error('Nom et prénom requis');
    if (!form.firstNameAr.trim() || !form.lastNameAr.trim()) {
      return toast.error('Nom et prénom en arabe requis');
    }
    if (!form.gender) return toast.error('Sexe requis');
    if (!yearId) return toast.error('Promotion (année) requise');
    if (!form.levelId) return toast.error('Niveau requis');

    const payload = {
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      firstNameAr: form.firstNameAr.trim() || null,
      lastNameAr: form.lastNameAr.trim() || null,
      gender: form.gender || null,
      dateOfBirth: dob || null,
      birthPlace: form.birthPlace.trim() || null,
      inscriptionDate: form.inscriptionDate || null,
      entryDate: entryDefault || null,
      masarCode: form.masarCode.trim() || null,
      previousSchool: form.previousSchool.trim() || null,
      matricule: form.matricule.trim() || null, // auto-generated server-side if empty
      cin: form.cin.trim() || null,
      email: form.email.trim() || null,
      phone: form.phone.trim() || null,
      quartier: form.quartier.trim() || null,
      address: form.address.trim() || null,
      note: form.note.trim() || null,
      academicYearId: yearId,
      levelId: form.levelId,
      parentId: parent?.id ?? null,
      newParent: !parent && newParent ? newParent : null,
      relationship: 'tuteur',
    };

    try {
      const student = await create.mutateAsync(payload);
      if (photoFile && student?.id) {
        await uploadPhoto.mutateAsync({ studentId: student.id, file: photoFile }).catch(() => {});
      }
      toast.success('Élève créé');
      navigate('/students');
    } catch (e) {
      toast.error(e?.message || "Échec de l'enregistrement");
    }
  };

  const busy = create.isPending || uploadPhoto.isPending;

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/students')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour aux élèves
          </button>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <GraduationCap className="h-4 w-4" /> Inscription directe
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">Nouvel élève</h1>
          <p className="mt-1.5 text-sm opacity-90">
            L'état civil est exigé à la saisie — <strong>nom et prénom, en français et en arabe,
            sexe, niveau</strong> — le reste peut être complété plus tard depuis la fiche.
          </p>
        </div>
      </Card>

      {/* ============================================== 1. la scolarité */}
      <Bloc n={1} icone={GraduationCap} titre="Scolarité" sousTitre="Où l'élève entre">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Champ label="Promotion" requis manquant={!yearId}>
            <Select className="h-11" value={yearId} onChange={(e) => set('academicYearId', e.target.value)}>
              <option value="">— Choisir —</option>
              {writableYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </Champ>
          <Champ label="Niveau" requis manquant={!form.levelId}>
            <Select className="h-11" value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
              <option value="">— Choisir —</option>
              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </Champ>
        </div>
      </Bloc>

      {/* ============================================== 2. l'identité */}
      <Bloc n={2} icone={IdCard} titre="Identité" sousTitre="Qui est l'enfant">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Champ label="Nom" requis manquant={!form.lastName.trim()}>
              <Input className="h-11" placeholder="Nom" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
            </Champ>
            <Champ label="Prénom" requis manquant={!form.firstName.trim()}>
              <Input className="h-11" placeholder="Prénom" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
            </Champ>
          </div>

          {/* Le clavier arabe est DANS le champ. Le poste de la scolarité est un
              AZERTY sans étiquettes arabes : la disposition Windows existe mais
              se tape à l'aveugle, et ces deux cases repartaient vides — ou pire,
              en lettres latines, ce que rien ne distingue d'une vraie saisie. */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Champ label="الاسم العائلي — Nom en arabe" requis manquant={!form.lastNameAr.trim()}>
              <ArabicField
                placeholder="الاسم العائلي"
                value={form.lastNameAr}
                onChange={(v) => set('lastNameAr', v)}
              />
            </Champ>
            <Champ label="الاسم الشخصي — Prénom en arabe" requis manquant={!form.firstNameAr.trim()}>
              <ArabicField
                placeholder="الاسم الشخصي"
                value={form.firstNameAr}
                onChange={(v) => set('firstNameAr', v)}
              />
            </Champ>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Champ label="Sexe" requis manquant={!form.gender}>
              <Select className="h-11" value={form.gender} onChange={(e) => set('gender', e.target.value)}>
                <option value="">— Choisir —</option>
                {GENDERS.map((g) => <option key={g} value={g}>{g === 'M' ? 'Garçon' : 'Fille'}</option>)}
              </Select>
            </Champ>
            <Champ label="Lieu de naissance">
              <Input className="h-11" placeholder="Lieu de naissance" value={form.birthPlace} onChange={(e) => set('birthPlace', e.target.value)} />
            </Champ>
          </div>

          {/* Trois listes plutôt qu'un champ date : on saisit une date de
              naissance depuis un acte papier, jour puis mois puis année. */}
          <Champ label="Date de naissance">
            <div className="grid grid-cols-3 gap-3">
              <Select className="h-11" value={form.dobDay} onChange={(e) => set('dobDay', e.target.value)}>
                <option value="">Jour</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
              <Select className="h-11" value={form.dobMonth} onChange={(e) => set('dobMonth', e.target.value)}>
                <option value="">Mois</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </Select>
              <Select className="h-11" value={form.dobYear} onChange={(e) => set('dobYear', e.target.value)}>
                <option value="">Année</option>
                {DOB_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </div>
          </Champ>
        </div>
      </Bloc>

      {/* ============================================== 3. le dossier */}
      <Bloc n={3} icone={IdCard} titre="Dossier administratif" sousTitre="Dates, codes et provenance">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Champ label="Date d'inscription">
            <Input className="h-11" type="date" value={form.inscriptionDate} onChange={(e) => set('inscriptionDate', e.target.value)} />
          </Champ>
          <Champ
            label="Date d'entrée"
            aide="C'est la date de RÉFÉRENCE des services financiers : elle décide à partir de quel mois ils sont facturés."
            accent
          >
            <Input className="h-11" type="date" value={entryDefault} onChange={(e) => set('entryDate', e.target.value)} />
          </Champ>
          <Champ label="Code Massar">
            <Input className="h-11" placeholder="Code massar de l'élève" value={form.masarCode} onChange={(e) => set('masarCode', e.target.value)} />
          </Champ>
          <Champ label="Ancien établissement">
            <Input className="h-11" placeholder="Ancien établissement de l'élève" value={form.previousSchool} onChange={(e) => set('previousSchool', e.target.value)} />
          </Champ>
          <Champ label="Matricule" aide="Généré automatiquement s'il est laissé vide.">
            <Input className="h-11" placeholder="Auto-généré si vide" value={form.matricule} onChange={(e) => set('matricule', e.target.value)} />
          </Champ>
          <Champ label="CIN">
            <Input className="h-11" placeholder="CIN" value={form.cin} onChange={(e) => set('cin', e.target.value)} />
          </Champ>
        </div>
      </Bloc>

      {/* ============================================== 4. le contact */}
      <Bloc n={4} icone={Contact} titre="Coordonnées" sousTitre="Où joindre la famille">
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Champ label="Email">
              <Input className="h-11" type="email" placeholder="Email" value={form.email} onChange={(e) => set('email', e.target.value)} />
            </Champ>
            <Champ label="GSM">
              <Input className="h-11" placeholder="GSM" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
            </Champ>
            <Champ label="Quartier">
              <Input className="h-11" placeholder="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} />
            </Champ>
          </div>
          <Champ label="Adresse">
            <textarea
              className="min-h-[80px] w-full rounded-xl border border-input bg-muted/40 px-3.5 py-2 text-sm transition-colors focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={form.address} onChange={(e) => set('address', e.target.value)}
            />
          </Champ>

          {/* La note se range avec les coordonnées, pas dans le dossier
              administratif : ce qu'on y écrit — une allergie, une garde
              alternée, qui a le droit de venir chercher l'enfant — se lit au
              moment où l'on cherche à joindre la famille. */}
          <Champ
            label="Note"
            aide="Allergie, garde alternée, consigne de sortie… Visible sur la fiche de l'élève."
          >
            <textarea
              className="min-h-[80px] w-full rounded-xl border border-input bg-muted/40 px-3.5 py-2 text-sm transition-colors focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              placeholder="Une phrase que la scolarité doit avoir sous les yeux"
              value={form.note} onChange={(e) => set('note', e.target.value)}
            />
          </Champ>
        </div>
      </Bloc>

      {/* ============================================== 5. photo + parent */}
      <Bloc n={5} icone={Camera} titre="Photo" sousTitre="Facultative, ajoutable plus tard">
        <PhotoDrop preview={photoPreview} onFile={onPhoto} onClear={() => { setPhotoFile(null); setPhotoPreview(null); }} />
      </Bloc>

      <Bloc n={6} icone={Users} titre="Parent / Tuteur" sousTitre="Rattacher un compte existant, ou en créer un">
        <ParentPicker
          parent={parent}
          onPick={(p) => { setParent(p); setNewParent(null); }}
          onClear={() => setParent(null)}
          onNew={(np) => { setNewParent(np); setParent(null); }}
        />
      </Bloc>

      {/* ---------------------------------------------- la barre d'action
          Collée en bas : le formulaire fait deux écrans et demi, et le bouton
          d'enregistrement ne doit jamais être un endroit où il faut redescendre. */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-2 text-sm">
            {manquants.length ? (
              <>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                  <AlertCircle className="h-4 w-4" />
                </span>
                <span className="min-w-0 text-muted-foreground">
                  Il manque <strong className="text-foreground">{manquants.join(', ')}</strong>
                </span>
              </>
            ) : (
              <>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-4 w-4" strokeWidth={3} />
                </span>
                <span className="text-muted-foreground">Tout le nécessaire est renseigné</span>
              </>
            )}
          </span>

          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/students')} disabled={busy}>
              Annuler
            </Button>
            <Button size="lg" className="min-w-52" onClick={submit} disabled={busy}>
              {busy ? 'Enregistrement…' : "Enregistrer l'élève"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ pièces -- */

/** Un bloc numéroté : on sait toujours dans quel tiers du formulaire on est. */
function Bloc({ n, icone: Icone, titre, sousTitre, children }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="mb-4 flex items-center gap-3 border-b pb-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold text-primary-foreground tabular-nums">
            {n}
          </span>
          <div className="min-w-0">
            <h2 className="flex items-center gap-2 text-base font-bold leading-tight">
              <Icone className="h-4 w-4 text-muted-foreground" /> {titre}
            </h2>
            <p className="text-xs text-muted-foreground">{sousTitre}</p>
          </div>
        </div>
        {children}
      </CardContent>
    </Card>
  );
}

/**
 * Un champ.
 *
 * `manquant` marque en ambre une obligation encore vide — le même signal que la
 * barre du bas, pour qu'on retrouve du regard le champ qu'elle nomme.
 */
function Champ({ label, requis, manquant, aide, accent, children }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <label className="flex items-center gap-1.5 text-sm font-medium">
        {label}
        {requis && <span className="text-destructive">*</span>}
        {manquant && (
          <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
            à remplir
          </span>
        )}
      </label>
      {children}
      {aide && (
        <p className={cn('text-xs', accent ? 'font-medium text-amber-700' : 'text-muted-foreground')}>
          {aide}
        </p>
      )}
    </div>
  );
}

function PhotoDrop({ preview, onFile, onClear }) {
  return (
    <label className="relative flex min-h-[150px] cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-input bg-muted/20 p-6 text-center text-sm text-muted-foreground transition hover:border-primary/40 hover:bg-muted/40">
      {preview ? (
        <>
          <img src={preview} alt="" className="h-24 w-24 rounded-2xl object-cover" />
          <span className="text-xs">Cliquez pour remplacer</span>
          <button type="button" onClick={(e) => { e.preventDefault(); onClear(); }}
            className="absolute right-2 top-2 rounded-full bg-background/80 p-1.5 transition hover:bg-background">
            <X className="h-4 w-4" />
          </button>
        </>
      ) : (
        <>
          <UploadCloud className="h-8 w-8 text-muted-foreground/70" />
          <span>Glissez-déposez une image ici, ou cliquez</span>
        </>
      )}
      <input type="file" accept="image/*" className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
}

/** Choisir un parent existant (recherche) ou en saisir un nouveau. */
function ParentPicker({ parent, onPick, onClear, onNew }) {
  const [q, setQ] = useState('');
  const [mode, setMode] = useState('search'); // 'search' | 'new'
  const { data: results } = useQuery({
    queryKey: ['/students/parents/search', q],
    queryFn: async () => (await api.get(`/students/parents/search?q=${encodeURIComponent(q)}`)).parents,
    enabled: mode === 'search' && q.trim().length >= 1,
  });

  const [np, setNp] = useState({ firstName: '', lastName: '', phone: '', email: '', address: '' });
  const setField = (k, v) => {
    const next = { ...np, [k]: v };
    setNp(next);
    onNew(next);
  };

  if (parent) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3">
        <div className="flex min-w-0 items-center gap-2.5 text-sm">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
            <Check className="h-4 w-4" strokeWidth={3} />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold text-emerald-900">{parent.label}</span>
            <span className="text-xs text-emerald-800">Parent existant — sera rattaché à l'élève</span>
          </span>
        </div>
        <Button variant="outline" size="sm" onClick={onClear}>Changer</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant={mode === 'search' ? 'default' : 'outline'} onClick={() => setMode('search')}>
          <Search className="h-4 w-4" /> Parent existant
        </Button>
        <Button type="button" variant={mode === 'new' ? 'default' : 'outline'} onClick={() => { setMode('new'); onNew(np); }}>
          <UserPlus className="h-4 w-4" /> Nouveau parent
        </Button>
      </div>

      {mode === 'search' ? (
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="h-11 pl-10"
            placeholder="Rechercher un parent (nom, téléphone…)"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {results?.length > 0 && (
            <div className="mt-1.5 max-h-56 overflow-y-auto rounded-2xl border bg-card shadow-sm">
              {results.map((p) => (
                <button key={p.id} type="button"
                  onClick={() => onPick({ id: p.id, label: `${p.lastName ?? ''} ${p.firstName ?? ''}`.trim() || p.phone })}
                  className="flex w-full items-center justify-between gap-3 border-b px-3.5 py-2.5 text-left text-sm transition last:border-0 hover:bg-muted">
                  <span className="truncate font-semibold">{`${p.lastName ?? ''} ${p.firstName ?? ''}`.trim() || '—'}</span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{p.phone || p.email || ''}</span>
                </button>
              ))}
            </div>
          )}
          {q.trim().length >= 1 && results?.length === 0 && (
            <p className="mt-1.5 text-xs text-muted-foreground">
              Aucun parent ne porte ce nom ni ce numéro — passez à « Nouveau parent ».
            </p>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Champ label="Nom du parent">
            <Input className="h-11" placeholder="Nom" value={np.lastName} onChange={(e) => setField('lastName', e.target.value)} />
          </Champ>
          <Champ label="Prénom du parent">
            <Input className="h-11" placeholder="Prénom" value={np.firstName} onChange={(e) => setField('firstName', e.target.value)} />
          </Champ>
          <Champ label="GSM">
            <Input className="h-11" placeholder="GSM" value={np.phone} onChange={(e) => setField('phone', e.target.value)} />
          </Champ>
          <Champ label="Email">
            <Input className="h-11" type="email" placeholder="Email" value={np.email} onChange={(e) => setField('email', e.target.value)} />
          </Champ>
          <div className="sm:col-span-2">
            <Champ label="Adresse">
              <Input className="h-11" placeholder="Adresse" value={np.address} onChange={(e) => setField('address', e.target.value)} />
            </Champ>
          </div>
        </div>
      )}
    </div>
  );
}
