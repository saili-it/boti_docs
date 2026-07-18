import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { UploadCloud, X, Search, UserPlus, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { api } from '@/lib/api';
import { studentsResource, levelsResource, academicYearsResource } from '@/lib/resources';
import { useUploadStudentPhoto } from './documents.api';
import { selectableYears } from '@/lib/utils';
import { GENDERS } from './schooling.schemas';
import { toast } from '@/stores/toast.store';

const MONTHS = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
const nowYear = new Date().getUTCFullYear();
const DOB_YEARS = Array.from({ length: 40 }, (_, i) => nowYear - 2 - i);

/** Full-page "Nouvel élève" form: student profile + enrollment + parent. */
export default function StudentFormPage() {
  const navigate = useNavigate();
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = studentsResource.useCreate();
  const uploadPhoto = useUploadStudentPhoto();

  const writableYears = useMemo(() => selectableYears(years), [years]);
  const defaultYear = writableYears.find((y) => y.isCurrent) ?? writableYears[0];

  const [form, setForm] = useState({
    academicYearId: '', levelId: '', gender: 'M',
    firstName: '', lastName: '', firstNameAr: '', lastNameAr: '',
    dobDay: '', dobMonth: '', dobYear: '',
    birthPlace: '', inscriptionDate: '', entryDate: '',
    masarCode: '', previousSchool: '', matricule: '', cin: '',
    email: '', phone: '', quartier: '', address: '',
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

  const submit = async () => {
    if (!form.firstName.trim() || !form.lastName.trim()) return toast.error('Nom et prénom requis');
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
    <div className="mx-auto max-w-4xl">
      <div className="rounded-2xl border bg-card p-6 shadow-sm md:p-8">
        <div className="mb-6 flex items-start justify-between">
          <div>
            <h1 className="text-xl font-bold text-foreground">Nouvel élève :</h1>
          </div>
          <Button variant="secondary" className="rounded-full" onClick={() => navigate('/students')}>
            Annuler
          </Button>
        </div>

        <div className="space-y-5">
          <Row label="Promotion" required>
            <Select value={yearId} onChange={(e) => set('academicYearId', e.target.value)}>
              <option value="">— Choisir —</option>
              {writableYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}
            </Select>
          </Row>

          <Row label="Niveau" required>
            <Select value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
              <option value="">— Choisir —</option>
              {(levels || []).map((l) => <option key={l.id} value={l.id}>{l.labelFr}</option>)}
            </Select>
          </Row>

          <Row label="Sexe" required>
            <Select value={form.gender} onChange={(e) => set('gender', e.target.value)}>
              {GENDERS.map((g) => <option key={g} value={g}>{g === 'M' ? 'Garçon' : 'Fille'}</option>)}
            </Select>
          </Row>

          <Row label="Nom et Prénom" required>
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Nom" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
              <Input placeholder="Prénom" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
            </div>
          </Row>

          <Row label="Nom et Prénom en Arabe">
            <div className="grid grid-cols-2 gap-3">
              <Input dir="rtl" placeholder="الاسم العائلي" value={form.lastNameAr} onChange={(e) => set('lastNameAr', e.target.value)} />
              <Input dir="rtl" placeholder="الاسم الشخصي" value={form.firstNameAr} onChange={(e) => set('firstNameAr', e.target.value)} />
            </div>
          </Row>

          <Row label="Date de naissance">
            <div className="grid grid-cols-3 gap-3">
              <Select value={form.dobDay} onChange={(e) => set('dobDay', e.target.value)}>
                <option value="">Jour</option>
                {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
              <Select value={form.dobMonth} onChange={(e) => set('dobMonth', e.target.value)}>
                <option value="">Mois</option>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </Select>
              <Select value={form.dobYear} onChange={(e) => set('dobYear', e.target.value)}>
                <option value="">Année</option>
                {DOB_YEARS.map((y) => <option key={y} value={y}>{y}</option>)}
              </Select>
            </div>
          </Row>

          <Row label="Lieu de naissance">
            <Input placeholder="Lieu de naissance" value={form.birthPlace} onChange={(e) => set('birthPlace', e.target.value)} />
          </Row>

          <Row label="Date d'inscription">
            <Input type="date" value={form.inscriptionDate} onChange={(e) => set('inscriptionDate', e.target.value)} />
          </Row>

          <Row label="Date d'entrée">
            <Input type="date" value={entryDefault} onChange={(e) => set('entryDate', e.target.value)} />
            <p className="mt-1 text-xs font-semibold text-destructive">Date référence pour appliquer les services financier</p>
          </Row>

          <Row label="Massar">
            <Input placeholder="Code massar de l'élève" value={form.masarCode} onChange={(e) => set('masarCode', e.target.value)} />
          </Row>

          <Row label="Ancien établissement">
            <Input placeholder="ancien établissement de l'étudiant" value={form.previousSchool} onChange={(e) => set('previousSchool', e.target.value)} />
          </Row>

          <Row label="Matricule">
            <Input placeholder="Auto-généré si vide" value={form.matricule} onChange={(e) => set('matricule', e.target.value)} />
          </Row>

          <Row label="CIN">
            <Input placeholder="CIN" value={form.cin} onChange={(e) => set('cin', e.target.value)} />
          </Row>

          <Row label="Email">
            <Input type="email" placeholder="Email" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </Row>

          <Row label="GSM">
            <Input placeholder="GSM" value={form.phone} onChange={(e) => set('phone', e.target.value)} />
          </Row>

          <Row label="Quartier">
            <Input placeholder="Quartier" value={form.quartier} onChange={(e) => set('quartier', e.target.value)} />
          </Row>

          <Row label="Adresse">
            <textarea
              className="min-h-[80px] w-full rounded-lg border border-input bg-muted/40 px-3.5 py-2 text-sm transition-colors focus-visible:border-primary/40 focus-visible:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30"
              value={form.address} onChange={(e) => set('address', e.target.value)}
            />
          </Row>

          <Row label="Photo">
            <PhotoDrop preview={photoPreview} onFile={onPhoto} onClear={() => { setPhotoFile(null); setPhotoPreview(null); }} />
          </Row>

          {/* Parent — select an existing one or create a new one */}
          <div className="border-t pt-5">
            <h2 className="mb-4 text-base font-semibold text-foreground">Parent / Tuteur</h2>
            <ParentPicker
              parent={parent}
              newParent={newParent}
              onPick={(p) => { setParent(p); setNewParent(null); }}
              onClear={() => setParent(null)}
              onNew={(np) => { setNewParent(np); setParent(null); }}
            />
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <Button className="rounded-full px-10" onClick={submit} disabled={busy}>
            {busy ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </div>
      </div>
    </div>
  );
}

/** Label (left) + field (right) row. */
function Row({ label, required, children }) {
  return (
    <div className="grid grid-cols-1 gap-1.5 md:grid-cols-[190px_1fr] md:items-start md:gap-4">
      <label className="pt-2 text-sm font-medium text-muted-foreground md:text-right">
        {label} {required && <span className="text-destructive">*</span>}
      </label>
      <div>{children}</div>
    </div>
  );
}

function PhotoDrop({ preview, onFile, onClear }) {
  return (
    <label className="relative flex min-h-[140px] cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-input bg-muted/20 p-6 text-center text-sm text-muted-foreground transition hover:border-primary/40">
      {preview ? (
        <>
          <img src={preview} alt="" className="h-24 w-24 rounded-lg object-cover" />
          <button type="button" onClick={(e) => { e.preventDefault(); onClear(); }}
            className="absolute right-2 top-2 rounded-full bg-background/80 p-1 hover:bg-background">
            <X className="h-4 w-4" />
          </button>
        </>
      ) : (
        <>
          <UploadCloud className="h-8 w-8 text-muted-foreground/70" />
          <span>Glissez-déposez une image ici ou cliquez</span>
        </>
      )}
      <input type="file" accept="image/*" className="hidden"
        onChange={(e) => onFile(e.target.files?.[0])} />
    </label>
  );
}

/** Pick an existing parent (search) or fill in a new one. */
function ParentPicker({ parent, newParent, onPick, onClear, onNew }) {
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
      <div className="flex items-center justify-between rounded-lg border bg-primary/5 px-4 py-3">
        <div className="flex items-center gap-2 text-sm">
          <Check className="h-4 w-4 text-primary" />
          <span className="font-medium">{parent.label}</span>
          <span className="text-muted-foreground">(parent existant)</span>
        </div>
        <Button variant="ghost" size="sm" onClick={onClear}>Changer</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <Button type="button" variant={mode === 'search' ? 'default' : 'outline'} size="sm" onClick={() => setMode('search')}>
          <Search className="h-4 w-4" /> Parent existant
        </Button>
        <Button type="button" variant={mode === 'new' ? 'default' : 'outline'} size="sm" onClick={() => { setMode('new'); onNew(np); }}>
          <UserPlus className="h-4 w-4" /> Nouveau parent
        </Button>
      </div>

      {mode === 'search' ? (
        <div className="md:grid md:grid-cols-[190px_1fr] md:gap-4">
          <div />
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input className="pl-8" placeholder="Rechercher un parent (nom, téléphone…)"
              value={q} onChange={(e) => setQ(e.target.value)} />
            {results?.length > 0 && (
              <div className="mt-1 max-h-56 overflow-y-auto rounded-lg border bg-card shadow-sm">
                {results.map((p) => (
                  <button key={p.id} type="button"
                    onClick={() => onPick({ id: p.id, label: `${p.lastName ?? ''} ${p.firstName ?? ''}`.trim() || p.phone })}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-muted">
                    <span className="font-medium">{`${p.lastName ?? ''} ${p.firstName ?? ''}`.trim() || '—'}</span>
                    <span className="text-xs text-muted-foreground">{p.phone || p.email || ''}</span>
                  </button>
                ))}
              </div>
            )}
            {q.trim().length >= 1 && results?.length === 0 && (
              <p className="mt-1 text-xs text-muted-foreground">Aucun parent trouvé — créez-en un nouveau.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <Row label="Nom du parent">
            <div className="grid grid-cols-2 gap-3">
              <Input placeholder="Nom" value={np.lastName} onChange={(e) => setField('lastName', e.target.value)} />
              <Input placeholder="Prénom" value={np.firstName} onChange={(e) => setField('firstName', e.target.value)} />
            </div>
          </Row>
          <Row label="GSM"><Input placeholder="GSM" value={np.phone} onChange={(e) => setField('phone', e.target.value)} /></Row>
          <Row label="Email"><Input type="email" placeholder="Email" value={np.email} onChange={(e) => setField('email', e.target.value)} /></Row>
          <Row label="Adresse"><Input placeholder="Adresse" value={np.address} onChange={(e) => setField('address', e.target.value)} /></Row>
        </div>
      )}
    </div>
  );
}
