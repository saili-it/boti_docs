import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  Plus, Trash2, UserPlus, Baby, ArrowLeft, Search, Check, FileText, AlertCircle, Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import ArabicField from '@/components/ui/arabic-field';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { prospectsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import { selectableYears, cn } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

const SOURCES = [
  { v: 'reco', l: 'Recommandation' }, { v: 'fb', l: 'Facebook' }, { v: 'ig', l: 'Instagram' },
  { v: 'google', l: 'Google' }, { v: 'other', l: 'Autre' },
];

const blankStudent = () => ({
  firstName: '', lastName: '', firstNameAr: '', lastNameAr: '',
  gender: 'M', dateOfBirth: '', previousSchool: '', academicYearId: '', levelId: '',
});

/**
 * Créer un dossier famille : le parent, puis ses enfants.
 *
 * ------------------------------------------------------------------------
 * LA LONGUEUR DE CE FORMULAIRE DÉPEND DU NOMBRE D'ENFANTS.
 * ------------------------------------------------------------------------
 *
 * Une famille de quatre, c'est vingt-huit champs : le bouton d'enregistrement
 * était alors deux écrans plus bas que le dernier élève saisi. D'où la barre
 * collée en bas — elle compte les enfants et NOMME ce qui manque encore, au lieu
 * de laisser la découvrir au refus.
 *
 * CHAQUE ENFANT EST UNE CARTE NUMÉROTÉE, avec son nom en titre dès qu'il est
 * saisi : sur une fratrie, « Élève 3 » ne dit rien, « Élève 3 — Fassi Sara » dit
 * tout, et c'est ce qui permet de retrouver celui qu'on était en train de remplir.
 */
export default function ProspectFormPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preId = params.get('fromPreinscription');
  const create = prospectsResource.useCreate();
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const { data: pre, isLoading: preLoading } = useQuery({
    queryKey: ['/preinscriptions', preId],
    enabled: Boolean(preId),
    queryFn: async () => (await api.get(`/preinscriptions/${preId}`)).preinscription,
  });
  const writableYears = useMemo(() => selectableYears(years), [years]);
  const defaultYearId = (writableYears.find((y) => y.isCurrent) ?? writableYears[0])?.id ?? '';

  const [parent, setParent] = useState(() => {
    if (!pre) return { firstName: '', lastName: '', phone: '', email: '', address: '', source: 'reco', sourceDetail: '' };
    const contact = splitContact(pre.contactName, pre.contactPhone, pre.contactEmail);
    return { ...contact, address: '', source: 'preinscription', sourceDetail: '' };
  });
  const [note, setNote] = useState('');

  // Sélection d'un parent EXISTANT : on reprend un prospect (parent) antérieur.
  // Quand il est choisi, les champs parent sont verrouillés et recopiés côté
  // serveur ; les élèves se rattachent quand même au nouveau dossier, qui pointe
  // vers le même client Parent partagé.
  const [parentMode, setParentMode] = useState('new'); // 'new' | 'existing'
  const [parentSearch, setParentSearch] = useState('');
  const [selectedParent, setSelectedParent] = useState(null); // une ligne prospect
  const parentQuery = useQuery({
    queryKey: ['/prospects', 'parent-search', parentSearch],
    enabled: parentMode === 'existing' && parentSearch.trim().length >= 2,
    queryFn: async () =>
      (await api.get(`/prospects?q=${encodeURIComponent(parentSearch.trim())}`)).prospects,
  });
  const [students, setStudents] = useState(() => [
    {
      ...blankStudent(),
      firstName: pre?.firstName ?? '',
      lastName: pre?.lastName ?? '',
      academicYearId: pre?.academicYear?.id ?? pre?.academicYearId ?? '',
      levelId: pre?.level?.id ?? pre?.levelId ?? '',
    },
  ]);

  useEffect(() => {
    if (!pre) return;
    const contact = splitContact(pre.contactName, pre.contactPhone, pre.contactEmail);
    setParent((current) => (current.source === 'reco' && !current.firstName && !current.lastName ? { ...contact, address: '', source: 'preinscription', sourceDetail: '' } : current));
    setStudents((current) => {
      if (current.length !== 1) return current;
      const student = current[0];
      if (student.firstName || student.lastName || student.levelId || student.academicYearId) return current;
      return [
        {
          ...student,
          firstName: pre.firstName ?? '',
          lastName: pre.lastName ?? '',
          academicYearId: pre.academicYear?.id ?? pre.academicYearId ?? '',
          levelId: pre.level?.id ?? pre.levelId ?? '',
        },
      ];
    });
  }, [pre]);

  if (preId && preLoading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5">
        <div className="h-32 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
        <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
      </div>
    );
  }

  const setP = (k, v) => setParent((p) => ({ ...p, [k]: v }));
  const setS = (i, k, v) => setStudents((arr) => arr.map((s, idx) => (idx === i ? { ...s, [k]: v } : s)));
  const addStudent = () =>
    setStudents((arr) => [...arr, { ...blankStudent(), lastName: selectedParent?.lastName || parent.lastName }]);
  const removeStudent = (i) => setStudents((arr) => arr.filter((_, idx) => idx !== i));

  const usingExisting = parentMode === 'existing';

  /**
   * Ce qui manque, NOMMÉ — exactement les contrôles que `submit` applique et
   * dans le même ordre, pour que la barre du bas ne promette jamais un
   * enregistrement que la validation refusera.
   */
  const manquants = [
    usingExisting
      ? !selectedParent && 'un parent existant à choisir'
      : (!parent.lastName.trim() || !parent.firstName.trim()) && 'le nom du parent',
    !usingExisting && parent.source === 'other' && !parent.sourceDetail.trim() && 'la précision de la source',
    !students.length && 'au moins un élève',
    students.some((s) => !s.lastName.trim() || !s.firstName.trim()) && "le nom d'un élève",
    students.some((s) => !(s.academicYearId || defaultYearId)) && "l'année d'un élève",
    students.some((s) => !s.levelId) && "le niveau d'un élève",
  ].filter(Boolean);

  const submit = async () => {
    if (usingExisting) {
      if (!selectedParent) return toast.error('Choisissez un parent existant');
    } else {
      if (!parent.firstName.trim() || !parent.lastName.trim()) return toast.error('Nom et prénom du parent requis');
      if (parent.source === 'other' && !parent.sourceDetail.trim()) return toast.error('Précisez la source « Autre »');
    }
    if (!students.length) return toast.error('Au moins un élève');
    for (const s of students) {
      if (!s.firstName.trim() || !s.lastName.trim()) return toast.error('Nom et prénom de chaque élève requis');
      const year = s.academicYearId || defaultYearId;
      if (!year) return toast.error('Année requise pour chaque élève');
      if (!s.levelId) return toast.error('Niveau requis pour chaque élève');
    }

    const studentsPayload = students.map((s) => ({
      firstName: s.firstName.trim(),
      lastName: s.lastName.trim(),
      firstNameAr: s.firstNameAr.trim() || null,
      lastNameAr: s.lastNameAr.trim() || null,
      gender: s.gender || null,
      dateOfBirth: s.dateOfBirth || null,
      previousSchool: s.previousSchool.trim() || null,
      academicYearId: s.academicYearId || defaultYearId,
      levelId: s.levelId,
    }));

    const payload = usingExisting
      ? { parentProspectId: selectedParent.id, note: note.trim() || null, students: studentsPayload }
      : {
          firstName: parent.firstName.trim(),
          lastName: parent.lastName.trim(),
          phone: parent.phone.trim() || null,
          email: parent.email.trim() || null,
          address: parent.address.trim() || null,
          source: parent.source,
          sourceDetail: parent.source === 'other' ? parent.sourceDetail.trim() : null,
          note: note.trim() || null,
          students: studentsPayload,
        };

    try {
      const prospect = await create.mutateAsync(payload);
      toast.success('Prospect créé');
      navigate(`/prospects/${prospect.id}`);
    } catch (e) {
      toast.error(e?.message || "Échec de l'enregistrement");
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5 pb-24">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/prospects')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour aux prospects
          </button>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <Users className="h-4 w-4" /> Dossier famille
          </p>
          <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">Nouveau prospect</h1>
          <p className="mt-1.5 text-sm opacity-90">
            {pre
              ? 'Prérempli depuis le lead — vérifiez, complétez, ajoutez la fratrie.'
              : <>Un parent et <strong>{students.length}</strong> élève{students.length > 1 ? 's' : ''} : la fratrie se saisit ici, en une fois.</>}
          </p>
        </div>
      </Card>

      {/* ============================================== 1. le parent */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div className="flex items-center gap-3">
              <Numero>1</Numero>
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold leading-tight">
                  <UserPlus className="h-4 w-4 text-muted-foreground" /> Parent / Responsable
                </h2>
                <p className="text-xs text-muted-foreground">Le titulaire du dossier famille</p>
              </div>
            </div>

            {/* Nouveau vs existant : un choix, deux formulaires très différents. */}
            <div className="flex overflow-hidden rounded-xl border text-sm">
              <button
                type="button"
                className={cn(
                  'px-3.5 py-2 font-semibold transition',
                  !usingExisting ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/60'
                )}
                onClick={() => { setParentMode('new'); setSelectedParent(null); }}
              >
                Nouveau parent
              </button>
              <button
                type="button"
                className={cn(
                  'px-3.5 py-2 font-semibold transition',
                  usingExisting ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/60'
                )}
                onClick={() => setParentMode('existing')}
              >
                Parent existant
              </button>
            </div>
          </div>

          {usingExisting ? (
            selectedParent ? (
              // Le parent choisi, en lecture seule.
              <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                <div className="flex min-w-0 items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                  <div className="min-w-0 space-y-0.5 text-sm">
                    <div className="truncate font-bold text-emerald-900">
                      {selectedParent.lastName} {selectedParent.firstName}
                    </div>
                    {selectedParent.phone && (
                      <div className="tabular-nums text-emerald-800">{selectedParent.phone}</div>
                    )}
                    {selectedParent.email && <div className="truncate text-emerald-800">{selectedParent.email}</div>}
                    <div className="text-xs tabular-nums text-emerald-800/80">
                      {selectedParent._count?.students ?? 0} élève(s) ·{' '}
                      {selectedParent._count?.inscriptions ?? 0} inscription(s)
                    </div>
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setSelectedParent(null)}>Changer</Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="relative">
                  <Search className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    autoFocus
                    className="h-11 pl-10"
                    value={parentSearch}
                    onChange={(e) => setParentSearch(e.target.value)}
                    placeholder="Rechercher un parent — nom ou téléphone (ex. Fassi, 0611…)"
                  />
                </div>
                {parentSearch.trim().length < 2 ? (
                  <p className="text-xs text-muted-foreground">
                    Tapez au moins 2 caractères — la recherche part à partir de là.
                  </p>
                ) : parentQuery.isLoading ? (
                  <div className="space-y-1.5">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-11 animate-pulse rounded-xl bg-muted/60" />
                    ))}
                  </div>
                ) : !parentQuery.data?.length ? (
                  <p className="text-xs text-muted-foreground">
                    Aucun parent ne porte ce nom ni ce numéro — repassez sur « Nouveau parent ».
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto rounded-2xl border">
                    {parentQuery.data.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="flex w-full items-center justify-between gap-3 border-b px-3.5 py-2.5 text-left text-sm transition last:border-0 hover:bg-muted/60"
                        onClick={() => setSelectedParent(p)}
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-semibold">{p.lastName} {p.firstName}</span>
                          {p.phone && <span className="ml-2 tabular-nums text-muted-foreground">{p.phone}</span>}
                        </span>
                        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                          {p._count?.students ?? 0} élève(s)
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <F label="Nom" requis manquant={!parent.lastName.trim()}>
                <Input className="h-11" value={parent.lastName} onChange={(e) => setP('lastName', e.target.value)} />
              </F>
              <F label="Prénom" requis manquant={!parent.firstName.trim()}>
                <Input className="h-11" value={parent.firstName} onChange={(e) => setP('firstName', e.target.value)} />
              </F>
              <F label="Téléphone">
                <Input className="h-11" value={parent.phone} onChange={(e) => setP('phone', e.target.value)} />
              </F>
              <F label="Email">
                <Input className="h-11" type="email" value={parent.email} onChange={(e) => setP('email', e.target.value)} />
              </F>
              <F label="Adresse" full>
                <Input className="h-11" value={parent.address} onChange={(e) => setP('address', e.target.value)} />
              </F>
              <F label="Comment nous a-t-il connu ?">
                <Select className="h-11" value={parent.source} onChange={(e) => setP('source', e.target.value)}>
                  {SOURCES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </Select>
              </F>
              {parent.source === 'other' && (
                <F label="Précisez" requis manquant={!parent.sourceDetail.trim()}>
                  <Input className="h-11" value={parent.sourceDetail} onChange={(e) => setP('sourceDetail', e.target.value)} />
                </F>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* ============================================== 2. les élèves */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b pb-3">
            <div className="flex items-center gap-3">
              <Numero>2</Numero>
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold leading-tight">
                  <Baby className="h-4 w-4 text-muted-foreground" /> Élèves
                  <span className="tabular-nums">({students.length})</span>
                </h2>
                <p className="text-xs text-muted-foreground">Toute la fratrie, en une seule saisie</p>
              </div>
            </div>
            <Button variant="outline" onClick={addStudent}>
              <Plus className="h-4 w-4" /> Ajouter un élève
            </Button>
          </div>

          <div className="space-y-3">
            {students.map((s, i) => {
              const nom = `${s.lastName} ${s.firstName}`.trim();
              return (
                <div key={i} className="rounded-2xl border bg-card p-4 shadow-sm">
                  <div className="mb-3 flex items-center justify-between gap-2">
                    {/* Le nom en titre dès qu'il est saisi : « Élève 3 » ne dit
                        rien sur une fratrie de quatre. */}
                    <span className="min-w-0 truncate text-sm font-bold">
                      Élève {i + 1}
                      {nom && <span className="text-muted-foreground"> — {nom}</span>}
                    </span>
                    {students.length > 1 && (
                      <Button variant="ghost" size="icon" title="Retirer cet élève" onClick={() => removeStudent(i)}>
                        <Trash2 className="h-4 w-4 text-destructive" />
                      </Button>
                    )}
                  </div>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <F label="Nom" requis manquant={!s.lastName.trim()}>
                      <Input className="h-11" value={s.lastName} onChange={(e) => setS(i, 'lastName', e.target.value)} />
                    </F>
                    <F label="Prénom" requis manquant={!s.firstName.trim()}>
                      <Input className="h-11" value={s.firstName} onChange={(e) => setS(i, 'firstName', e.target.value)} />
                    </F>
                    <F label="الاسم العائلي — Nom en arabe">
                      <ArabicField
                        placeholder="الاسم العائلي"
                        value={s.lastNameAr}
                        onChange={(v) => setS(i, 'lastNameAr', v)}
                      />
                    </F>
                    <F label="الاسم الشخصي — Prénom en arabe">
                      <ArabicField
                        placeholder="الاسم الشخصي"
                        value={s.firstNameAr}
                        onChange={(v) => setS(i, 'firstNameAr', v)}
                      />
                    </F>
                    <F label="Sexe">
                      <Select className="h-11" value={s.gender} onChange={(e) => setS(i, 'gender', e.target.value)}>
                        <option value="M">Garçon</option><option value="F">Fille</option>
                      </Select>
                    </F>
                    <F label="Date de naissance">
                      <Input className="h-11" type="date" value={s.dateOfBirth} onChange={(e) => setS(i, 'dateOfBirth', e.target.value)} />
                    </F>
                    {/* Se demande ICI, à l'ouverture du dossier, et pas plus tard :
                        c'est cette réponse qui décide si le certificat de radiation
                        entrera dans la liste des pièces à réclamer. Posée après, elle
                        arriverait après la liste qu'elle gouverne. */}
                    <F label="Ancien établissement" full>
                      <Input
                        className="h-11"
                        placeholder="Laisser vide si l'enfant n'a jamais été scolarisé ailleurs"
                        value={s.previousSchool}
                        onChange={(e) => setS(i, 'previousSchool', e.target.value)}
                      />
                      {s.previousSchool.trim() && (
                        <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                          <FileText className="h-3 w-3" />
                          Le certificat de radiation sera réclamé dans les pièces du dossier
                        </p>
                      )}
                    </F>
                    <F label="Promotion (année)" requis>
                      <Select className="h-11" value={s.academicYearId || defaultYearId} onChange={(e) => setS(i, 'academicYearId', e.target.value)}>
                        {writableYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                      </Select>
                    </F>
                    <F label="Niveau" requis manquant={!s.levelId}>
                      <Select className="h-11" value={s.levelId} onChange={(e) => setS(i, 'levelId', e.target.value)}>
                        <option value="">— Choisir —</option>
                        {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
                      </Select>
                    </F>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* ============================================== 3. la note */}
      <Card>
        <CardContent className="p-5">
          <div className="mb-4 flex items-center gap-3 border-b pb-3">
            <Numero>3</Numero>
            <div>
              <h2 className="flex flex-wrap items-center gap-2 text-base font-bold leading-tight">
                <FileText className="h-4 w-4 text-muted-foreground" /> Note du secrétaire
                <span className="rounded-full bg-amber-500 px-2 py-0.5 text-[10px] font-bold text-white">
                  visible finance
                </span>
              </h2>
              <p className="text-xs text-muted-foreground">
                Ce qui a été promis au comptoir et que la facture devra respecter
              </p>
            </div>
          </div>
          <textarea
            className="min-h-[80px] w-full rounded-xl border border-input bg-muted/40 px-3.5 py-2 text-sm focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            placeholder="Ex. remise fratrie promise à confirmer…"
            value={note} onChange={(e) => setNote(e.target.value)}
          />
        </CardContent>
      </Card>

      {/* ---------------------------------------------- la barre d'action
          Collée en bas : une famille de quatre repousse « Enregistrer » deux
          écrans plus bas que le dernier champ rempli. */}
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
                <span className="text-muted-foreground tabular-nums">
                  1 parent · {students.length} élève{students.length > 1 ? 's' : ''} — prêt
                </span>
              </>
            )}
          </span>

          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/prospects')} disabled={create.isPending}>
              Annuler
            </Button>
            <Button size="lg" className="min-w-52" onClick={submit} disabled={create.isPending}>
              {create.isPending ? 'Enregistrement…' : 'Enregistrer le prospect'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function splitContact(contactName, phone, email) {
  const parts = (contactName || '').trim().split(/\s+/).filter(Boolean);
  const lastName = parts[0] ?? '';
  const firstName = parts.slice(1).join(' ');
  return { firstName, lastName, phone: phone ?? '', email: email ?? '' };
}

/** Le numéro d'un bloc — on sait toujours où l'on en est dans le formulaire. */
function Numero({ children }) {
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-sm font-bold tabular-nums text-primary-foreground">
      {children}
    </span>
  );
}

/**
 * Un champ. `manquant` marque en ambre une obligation encore vide — le même
 * signal que la barre du bas, pour retrouver du regard le champ qu'elle nomme.
 */
function F({ label, children, full, requis, manquant }) {
  return (
    <div className={cn('min-w-0 space-y-1.5', full && 'sm:col-span-2')}>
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
    </div>
  );
}
