import { useState } from 'react';
import { X, Save } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import { toast } from '@/stores/toast.store';
import { useCreateHoliday } from './calendrier.api';

/**
 * Créer une fermeture — un jour férié, des vacances, une journée exceptionnelle.
 *
 * Partagé par les deux écrans qui en posent : le calendrier, où l'on clique sur
 * une case, et le paramétrage, où l'on saisit la liste de l'année. Deux copies
 * auraient fini par ne plus valider la même chose.
 */

export const HOLIDAY_KINDS = [
  { code: 'ferie', label: 'Jour férié' },
  { code: 'vacances', label: 'Vacances' },
  { code: 'fermeture', label: 'Fermeture exceptionnelle' },
];

export const CYCLES = ['Préscolaire', 'Primaire', 'Collège', 'Lycée'];

export default function HolidayDialog({ academicYearId, defaultDate, onClose }) {
  const create = useCreateHoliday();
  const [form, setForm] = useState({
    title: '',
    kind: 'ferie',
    startDate: defaultDate ?? '',
    endDate: '',
    cycle: '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Une fermeture dure un jour par défaut : la fin suit le début tant qu'on n'y
  // a pas touché. C'est le cas le plus fréquent — un férié — et faire saisir
  // deux fois la même date serait du travail pour rien.
  const [endTouched, setEndTouched] = useState(false);
  const endDate = endTouched && form.endDate ? form.endDate : form.startDate;
  const valid = form.title.trim().length >= 2 && form.startDate && endDate >= form.startDate;

  const jours = valid
    ? Math.round((Date.parse(endDate) - Date.parse(form.startDate)) / 86400000) + 1
    : 0;

  const submit = () =>
    create.mutate(
      {
        academicYearId,
        title: form.title.trim(),
        kind: form.kind,
        startDate: form.startDate,
        endDate,
        cycle: form.cycle || null,
      },
      {
        onSuccess: () => { toast.success('Fermeture enregistrée'); onClose?.(); },
        onError: (e) => toast.error(e.message || 'Échec'),
      }
    );

  return (
    <Dialog open onClose={onClose} className="max-w-lg">
      <DialogHeader
        title="Nouveau jour férié"
        description="Un férié, des vacances, ou une fermeture exceptionnelle."
      />

      <div className="space-y-3">
        <div className="space-y-1">
          <Label className="text-xs">Titre</Label>
          <Input autoFocus value={form.title} onChange={set('title')} placeholder="Fête du Trône" />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Type</Label>
            <Select value={form.kind} onChange={set('kind')}>
              {HOLIDAY_KINDS.map((k) => <option key={k.code} value={k.code}>{k.label}</option>)}
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cycle concerné</Label>
            <Select value={form.cycle} onChange={set('cycle')}>
              <option value="">Toute l'école</option>
              {CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-1">
            <Label className="text-xs">Date de début</Label>
            <Input type="date" value={form.startDate} onChange={set('startDate')} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Date de fin</Label>
            <Input
              type="date"
              value={endDate}
              min={form.startDate || undefined}
              onChange={(e) => { setEndTouched(true); setForm((f) => ({ ...f, endDate: e.target.value })); }}
            />
          </div>
        </div>

        {/* Le nombre de jours, écrit noir sur blanc : les deux bornes sont
            incluses, et c'est la seule façon de le rendre évident avant de
            valider plutôt qu'après. */}
        {valid && (
          <p className="rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
            {jours === 1
              ? 'Fermeture d\'un seul jour.'
              : `${jours} jours fermés, du premier au dernier inclus.`}
          </p>
        )}
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          <X className="h-4 w-4" /> Annuler
        </Button>
        <Button onClick={submit} disabled={!valid || create.isPending}>
          <Save className="h-4 w-4" /> {create.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
