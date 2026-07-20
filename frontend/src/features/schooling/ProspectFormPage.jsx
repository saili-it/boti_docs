import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { Plus, Trash2, UserPlus, Baby } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { prospectsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import { selectableYears } from '@/lib/utils';
import { toast } from '@/stores/toast.store';

const SOURCES = [
  { v: 'reco', l: 'Recommandation' }, { v: 'fb', l: 'Facebook' }, { v: 'ig', l: 'Instagram' },
  { v: 'google', l: 'Google' }, { v: 'other', l: 'Autre' },
];

const blankStudent = () => ({ firstName: '', lastName: '', gender: 'M', dateOfBirth: '', academicYearId: '', levelId: '' });

/** Create a family file: the parent + one or more students. */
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

  // Existing-parent selection: pick a prior prospect (parent) to reuse. When set,
  // the parent fields are locked and copied server-side; students still attach to
  // the new file, which links to the same shared Parent client.
  const [parentMode, setParentMode] = useState('new'); // 'new' | 'existing'
  const [parentSearch, setParentSearch] = useState('');
  const [selectedParent, setSelectedParent] = useState(null); // a prospect row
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
    return <p className="text-sm text-muted-foreground">Chargement du lead…</p>;
  }

  const setP = (k, v) => setParent((p) => ({ ...p, [k]: v }));
  const setS = (i, k, v) => setStudents((arr) => arr.map((s, idx) => (idx === i ? { ...s, [k]: v } : s)));
  const addStudent = () =>
    setStudents((arr) => [...arr, { ...blankStudent(), lastName: selectedParent?.lastName || parent.lastName }]);
  const removeStudent = (i) => setStudents((arr) => arr.filter((_, idx) => idx !== i));

  const usingExisting = parentMode === 'existing';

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
      gender: s.gender || null,
      dateOfBirth: s.dateOfBirth || null,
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
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-bold">Nouveau prospect (famille)</h1>
        <Button variant="secondary" className="rounded-full" onClick={() => navigate('/prospects')}>Annuler</Button>
      </div>

      {/* Parent */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <UserPlus className="h-4 w-4 text-primary" /> Parent / Responsable
            </div>
            {/* Mode toggle: new vs existing parent */}
            <div className="flex overflow-hidden rounded-full border text-xs">
              <button
                type="button"
                className={`px-3 py-1.5 ${!usingExisting ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'}`}
                onClick={() => { setParentMode('new'); setSelectedParent(null); }}
              >
                Nouveau parent
              </button>
              <button
                type="button"
                className={`px-3 py-1.5 ${usingExisting ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-muted/40'}`}
                onClick={() => setParentMode('existing')}
              >
                Parent existant
              </button>
            </div>
          </div>

          {usingExisting ? (
            selectedParent ? (
              // Locked view of the chosen existing parent.
              <div className="flex items-start justify-between rounded-lg border bg-muted/30 p-4">
                <div className="space-y-0.5 text-sm">
                  <div className="font-semibold">{selectedParent.lastName} {selectedParent.firstName}</div>
                  {selectedParent.phone && <div className="text-muted-foreground">{selectedParent.phone}</div>}
                  {selectedParent.email && <div className="text-muted-foreground">{selectedParent.email}</div>}
                  <div className="text-xs text-muted-foreground">
                    {selectedParent._count?.students ?? 0} élève(s) · {selectedParent._count?.inscriptions ?? 0} inscription(s)
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => setSelectedParent(null)}>Changer</Button>
              </div>
            ) : (
              // Search box for an existing parent.
              <div className="space-y-2">
                <F label="Rechercher un parent (nom ou téléphone)" full>
                  <Input
                    autoFocus
                    value={parentSearch}
                    onChange={(e) => setParentSearch(e.target.value)}
                    placeholder="Ex. Fassi ou 0611…"
                  />
                </F>
                {parentSearch.trim().length < 2 ? (
                  <p className="text-xs text-muted-foreground">Tapez au moins 2 caractères.</p>
                ) : parentQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">Recherche…</p>
                ) : !parentQuery.data?.length ? (
                  <p className="text-xs text-muted-foreground">Aucun parent trouvé.</p>
                ) : (
                  <div className="max-h-56 overflow-y-auto rounded-lg border">
                    {parentQuery.data.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        className="flex w-full items-center justify-between border-b px-3 py-2 text-left text-sm last:border-0 hover:bg-muted/40"
                        onClick={() => setSelectedParent(p)}
                      >
                        <span>
                          <span className="font-medium">{p.lastName} {p.firstName}</span>
                          {p.phone && <span className="ml-2 text-muted-foreground">{p.phone}</span>}
                        </span>
                        <span className="text-xs text-muted-foreground">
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
              <F label="Nom"><Input value={parent.lastName} onChange={(e) => setP('lastName', e.target.value)} /></F>
              <F label="Prénom"><Input value={parent.firstName} onChange={(e) => setP('firstName', e.target.value)} /></F>
              <F label="Téléphone"><Input value={parent.phone} onChange={(e) => setP('phone', e.target.value)} /></F>
              <F label="Email"><Input type="email" value={parent.email} onChange={(e) => setP('email', e.target.value)} /></F>
              <F label="Adresse" full><Input value={parent.address} onChange={(e) => setP('address', e.target.value)} /></F>
              <F label="Comment nous a-t-il connu ?">
                <Select value={parent.source} onChange={(e) => setP('source', e.target.value)}>
                  {SOURCES.map((s) => <option key={s.v} value={s.v}>{s.l}</option>)}
                </Select>
              </F>
              {parent.source === 'other' && (
                <F label="Précisez"><Input value={parent.sourceDetail} onChange={(e) => setP('sourceDetail', e.target.value)} /></F>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Students */}
      <Card>
        <CardContent className="space-y-4 p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Baby className="h-4 w-4 text-primary" /> Élèves ({students.length})
            </div>
            <Button variant="outline" size="sm" onClick={addStudent}>
              <Plus className="h-4 w-4" /> Ajouter un élève
            </Button>
          </div>

          {students.map((s, i) => (
            <div key={i} className="rounded-lg border p-4">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-semibold">Élève {i + 1}</span>
                {students.length > 1 && (
                  <Button variant="ghost" size="icon" title="Retirer" onClick={() => removeStudent(i)}>
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <F label="Nom"><Input value={s.lastName} onChange={(e) => setS(i, 'lastName', e.target.value)} /></F>
                <F label="Prénom"><Input value={s.firstName} onChange={(e) => setS(i, 'firstName', e.target.value)} /></F>
                <F label="Sexe">
                  <Select value={s.gender} onChange={(e) => setS(i, 'gender', e.target.value)}>
                    <option value="M">Garçon</option><option value="F">Fille</option>
                  </Select>
                </F>
                <F label="Date de naissance"><Input type="date" value={s.dateOfBirth} onChange={(e) => setS(i, 'dateOfBirth', e.target.value)} /></F>
                <F label="Promotion (année)">
                  <Select value={s.academicYearId || defaultYearId} onChange={(e) => setS(i, 'academicYearId', e.target.value)}>
                    {writableYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
                  </Select>
                </F>
                <F label="Niveau">
                  <Select value={s.levelId} onChange={(e) => setS(i, 'levelId', e.target.value)}>
                    <option value="">— Choisir —</option>
                    {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
                  </Select>
                </F>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Note (finance-visible) */}
      <Card>
        <CardContent className="space-y-2 p-6">
          <Label className="text-sm font-semibold">Note du secrétaire <span className="font-normal text-muted-foreground">(visible par la finance)</span></Label>
          <textarea
            className="min-h-[70px] w-full rounded-lg border border-input bg-muted/40 px-3.5 py-2 text-sm focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
            placeholder="Ex. remise fratrie promise à confirmer…"
            value={note} onChange={(e) => setNote(e.target.value)}
          />
        </CardContent>
      </Card>

      <div className="flex justify-center">
        <Button className="rounded-full px-10" onClick={submit} disabled={create.isPending}>
          {create.isPending ? 'Enregistrement…' : 'Enregistrer le prospect'}
        </Button>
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

function F({ label, children, full }) {
  return (
    <div className={`space-y-1 ${full ? 'sm:col-span-2' : ''}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
