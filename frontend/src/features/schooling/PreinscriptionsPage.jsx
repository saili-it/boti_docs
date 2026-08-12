import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  FilePlus, ChevronRight, CalendarClock, PhoneCall, Inbox, Phone,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Select } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogHeader, DialogFooter } from '@/components/ui/dialog';
import {
  preinscriptionsResource,
  levelsResource,
  academicYearsResource,
} from '@/lib/resources';
import { formatDate as fmt, selectableYears, cn } from '@/lib/utils';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * Les leads d'admission, un état à la fois.
 *
 * ------------------------------------------------------------------------
 * CET ÉCRAN EST UNE FILE D'APPELS, PAS UN TABLEAU.
 * ------------------------------------------------------------------------
 *
 * On l'ouvre pour savoir QUI RAPPELER MAINTENANT. Le téléphone du contact est
 * donc sur la ligne — pas au fond d'une fiche qu'il faudrait ouvrir pour lire
 * dix chiffres — et le rendez-vous s'affiche en aplat plein, parce qu'un RDV de
 * demain doit se repérer en faisant défiler.
 *
 * L'ÉTAT EST UN ONGLET, ET IL FILTRE CÔTÉ SERVEUR : chaque onglet est une
 * requête, donc aucun compteur n'est affiché à côté des autres onglets — les
 * annoncer voudrait dire charger sept listes pour en montrer une.
 */

const STATUS_TABS = [
  { value: 'pending', label: 'Nouveaux' },
  { value: 'scheduled', label: 'RDV planifiés' },
  { value: 'to_recontact', label: 'À rappeler' },
  { value: 'accepted', label: 'Acceptées' },
  { value: 'converted', label: 'Converties' },
  { value: 'lost', label: 'Perdues' },
  { value: 'rejected', label: 'Rejetées' },
];

/**
 * Les états d'un lead, en APLAT PLEIN — décision explicite du client : un état
 * se lit sans lire. `vide` dit POURQUOI la file est vide dans cet état-là ; une
 * liste vide sans explication se confond avec une panne.
 */
const STATUS_META = {
  pending: {
    label: 'Nouveau', ton: 'bg-sky-600',
    vide: "Aucune demande n'attend d'être appelée. Les nouvelles arrivent par le formulaire public ou se saisissent à la main.",
  },
  scheduled: {
    label: 'RDV planifié', ton: 'bg-amber-500',
    vide: "Aucun rendez-vous n'est posé. On en planifie un depuis la fiche d'un lead, après l'avoir appelé.",
  },
  to_recontact: {
    label: 'À rappeler', ton: 'bg-amber-500',
    vide: "Personne n'est en attente de rappel. On y met un parent injoignable ou qui demande à réfléchir.",
  },
  accepted: {
    label: 'Accepté', ton: 'bg-emerald-600',
    vide: "Aucun lead accepté. Accepter ouvre le formulaire prospect, prérempli avec les informations du lead.",
  },
  converted: {
    label: 'Converti', ton: 'bg-emerald-600',
    vide: "Aucun lead n'est encore devenu un dossier famille.",
  },
  lost: {
    label: 'Perdu', ton: 'bg-slate-500',
    vide: "Aucun lead perdu — personne n'a été marqué « plus intéressé ».",
  },
  rejected: {
    label: 'Rejeté', ton: 'bg-slate-500',
    vide: 'Aucune demande rejetée.',
  },
};

/** Les initiales du candidat — reconnaître une ligne sans la lire. */
const initiales = (p) =>
  `${(p?.lastName ?? '?')[0] ?? ''}${(p?.firstName ?? '')[0] ?? ''}`.toUpperCase();

export default function PreinscriptionsPage() {
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const [status, setStatus] = useState('pending');
  const [createOpen, setCreateOpen] = useState(false);

  const { data: preinscriptions, isLoading } = preinscriptionsResource.useList({ status });

  const total = preinscriptions?.length ?? 0;
  const meta = STATUS_META[status] ?? { label: status, ton: 'bg-slate-500', vide: '' };
  const onglet = STATUS_TABS.find((t) => t.value === status);

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-2xl">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <PhoneCall className="h-4 w-4" /> Préinscriptions
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {isLoading ? '…' : <span className="tabular-nums">{total}</span>}{' '}
                lead{total > 1 ? 's' : ''} — {onglet?.label.toLowerCase() ?? status}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                Appelez le parent, puis suivez le lead : planifiez un RDV, marquez à rappeler,
                acceptez (→ inscription) ou marquez perdu.
              </p>
            </div>
            {canWrite && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="flex items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm font-semibold transition hover:bg-white/25"
              >
                <FilePlus className="h-4 w-4" /> Nouvelle préinscription
              </button>
            )}
          </div>
        </div>

        {/* Les états en onglets : sept valeurs qui tiennent en une bande. Une
            liste déroulante cacherait celui qu'on regarde. */}
        <div className="flex flex-wrap gap-1 border-b bg-muted/30 px-3 py-2">
          {STATUS_TABS.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setStatus(t.value)}
              className={cn(
                'rounded-xl px-4 py-2 text-sm font-semibold transition',
                status === t.value
                  ? 'bg-card text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      </Card>

      {/* ============================================================ la file */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-[84px] animate-pulse rounded-2xl bg-muted/60" />
          ))}
        </div>
      ) : !total ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
            <Inbox className="h-10 w-10 opacity-40" />
            <p className="text-base font-semibold">Aucun lead « {onglet?.label} »</p>
            <p className="max-w-lg text-sm text-muted-foreground">{meta.vide}</p>
            {canWrite && (
              <Button variant="outline" className="mt-2" onClick={() => setCreateOpen(true)}>
                <FilePlus className="h-4 w-4" /> Nouvelle préinscription
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2.5">
          {preinscriptions.map((p) => (
            <LigneLead
              key={p.id}
              p={p}
              onOuvrir={() => navigate(`/preinscriptions/${p.id}`)}
            />
          ))}
        </div>
      )}

      {createOpen && (
        <CreateDialog open={createOpen} onClose={() => setCreateOpen(false)} />
      )}
    </div>
  );
}

/**
 * Une ligne de la file.
 *
 * Le TÉLÉPHONE est sur la ligne : c'est ce qu'on compose en la lisant. Le cacher
 * dans la fiche imposait un aller-retour par lead, six fois par matinée.
 */
function LigneLead({ p, onOuvrir }) {
  const meta = STATUS_META[p.status] ?? { label: p.status, ton: 'bg-slate-500' };

  return (
    <button
      type="button"
      onClick={onOuvrir}
      className="group flex w-full flex-wrap items-center gap-3 rounded-2xl border bg-card px-4 py-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-md"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-bold text-muted-foreground">
        {initiales(p)}
      </span>

      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-bold leading-tight">
          {p.lastName} {p.firstName}
        </span>
        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
          {p.level?.labelFr ?? 'Niveau à décider'}
        </span>
      </span>

      {/* Le contact : nom et numéro, tels quels — on ne présume rien de ce que
          l'API n'a pas renvoyé. */}
      <span className="min-w-0 flex-1 text-sm">
        {p.contactName && <span className="block truncate font-medium">{p.contactName}</span>}
        {p.contactPhone ? (
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <Phone className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate tabular-nums">{p.contactPhone}</span>
          </span>
        ) : (
          !p.contactName && <span className="text-xs text-muted-foreground">Aucun contact</span>
        )}
      </span>

      <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {p.appointmentAt && (
          <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-amber-500 px-2.5 py-0.5 text-[11px] font-bold tabular-nums text-white">
            <CalendarClock className="h-3 w-3" /> {fmt(p.appointmentAt)}
          </span>
        )}
        <span
          className={cn(
            'inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white',
            meta.ton
          )}
        >
          {meta.label}
        </span>
        <ChevronRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
      </span>
    </button>
  );
}

function CreateDialog({ open, onClose }) {
  const { data: levels } = levelsResource.useList();
  const { data: years } = academicYearsResource.useList();
  const create = preinscriptionsResource.useCreate();

  const [form, setForm] = useState({
    firstName: '',
    lastName: '',
    academicYearId: years?.find((y) => y.isCurrent)?.id ?? '',
    levelId: '',
    contactName: '',
    contactPhone: '',
  });
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  const submit = () => {
    if (!form.firstName || !form.lastName || !form.academicYearId) {
      toast.error("Le nom et l'année sont requis");
      return;
    }
    create.mutate(
      {
        firstName: form.firstName,
        lastName: form.lastName,
        academicYearId: form.academicYearId,
        levelId: form.levelId || null,
        contactName: form.contactName || null,
        contactPhone: form.contactPhone || null,
      },
      {
        onSuccess: () => {
          toast.success('Préinscription créée');
          onClose();
        },
        onError: (e) => toast.error(e.message || "Échec de l'enregistrement"),
      }
    );
  };

  return (
    <Dialog open={open} onClose={onClose}>
      <DialogHeader
        title="Nouvelle préinscription"
        description="Une demande légère. Le niveau souhaité est facultatif à ce stade."
      />
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Prénom</Label>
            <Input className="h-11" value={form.firstName} onChange={(e) => set('firstName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Nom</Label>
            <Input className="h-11" value={form.lastName} onChange={(e) => set('lastName', e.target.value)} />
          </div>
        </div>
        <div className="space-y-1">
          <Label>Année scolaire</Label>
          <Select className="h-11" value={form.academicYearId} onChange={(e) => set('academicYearId', e.target.value)}>
            <option value="">Sélectionner une année…</option>
            {selectableYears(years, form.academicYearId).map((y) => (
              <option key={y.id} value={y.id}>
                {y.label}
                {y.isCurrent ? ' (actuelle)' : ''}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1">
          <Label>Niveau souhaité (optionnel)</Label>
          <Select className="h-11" value={form.levelId} onChange={(e) => set('levelId', e.target.value)}>
            <option value="">Décider plus tard</option>
            {(levels || []).map((l) => (
              <option key={l.id} value={l.id}>
                {l.labelFr} ({l.cycle})
              </option>
            ))}
          </Select>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <Label>Nom du contact (optionnel)</Label>
            <Input className="h-11" value={form.contactName} onChange={(e) => set('contactName', e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label>Téléphone du contact (optionnel)</Label>
            <Input className="h-11" value={form.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} />
          </div>
        </div>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onClose} disabled={create.isPending}>
          Annuler
        </Button>
        <Button onClick={submit} disabled={create.isPending}>
          Créer
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
