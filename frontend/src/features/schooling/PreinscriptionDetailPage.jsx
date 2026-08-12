import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, Phone, CalendarClock, PhoneCall, UserX, Check, User, TriangleAlert,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate as fmt, cn } from '@/lib/utils';
import { usePreinscriptionFollowup } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

/**
 * La fiche d'un lead : le centre de son suivi commercial.
 *
 * ------------------------------------------------------------------------
 * ON OUVRE CETTE FICHE LE TÉLÉPHONE À LA MAIN.
 * ------------------------------------------------------------------------
 *
 * Le numéro est donc le plus gros caractère après le nom, et il est cliquable —
 * la moitié des appels se passent depuis un portable. Les trois suites possibles
 * d'un appel (planifier, rappeler, perdre) tiennent dans une seule carte, dans
 * l'ordre où on les envisage, parce qu'on les décide pendant qu'on parle.
 *
 * Les états FERMÉS (converti, perdu, rejeté) ne montrent aucun bouton : rien à
 * faire n'est un état légitime, et griser des actions inutiles laisse croire à
 * un manque de droits.
 */

/** Les états d'un lead, en APLAT PLEIN — décision explicite du client. */
const STATUS = {
  pending: { label: 'Nouveau lead', ton: 'bg-sky-600' },
  scheduled: { label: 'RDV planifié', ton: 'bg-amber-500' },
  to_recontact: { label: 'À rappeler', ton: 'bg-amber-500' },
  accepted: { label: 'Accepté', ton: 'bg-emerald-600' },
  converted: { label: 'Converti', ton: 'bg-emerald-600' },
  lost: { label: 'Perdu', ton: 'bg-slate-500' },
  rejected: { label: 'Rejeté', ton: 'bg-slate-500' },
};

function usedatetimeLocal(d) {
  // Formate une date ISO en valeur acceptée par <input type="datetime-local">.
  if (!d) return '';
  const dt = new Date(d);
  const pad = (n) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function usePreinscription(id) {
  return useQuery({
    queryKey: ['/preinscriptions', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/preinscriptions/${id}`)).preinscription,
  });
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between gap-4 border-b border-border/50 py-2 text-sm last:border-0">
      <span className="shrink-0 text-muted-foreground">{label}</span>
      <span className="min-w-0 text-right font-medium">{value ?? '—'}</span>
    </div>
  );
}

/** Les commandes de suivi commercial (leads ouverts uniquement). */
function FollowupPanel({ pre }) {
  const { schedule, recontact, lost } = usePreinscriptionFollowup();
  const [appt, setAppt] = useState(usedatetimeLocal(pre.appointmentAt));
  const [note, setNote] = useState(pre.followupNote ?? '');
  const [lostReason, setLostReason] = useState('');

  const busy = schedule.isPending || recontact.isPending || lost.isPending;

  const doSchedule = () => {
    if (!appt) return toast.error('Choisissez une date de rendez-vous');
    schedule.mutate(
      { id: pre.id, appointmentAt: new Date(appt).toISOString(), followupNote: note || null },
      { onSuccess: () => toast.success('Rendez-vous planifié'), onError: (e) => toast.error(e.message || 'Échec') }
    );
  };
  const doRecontact = () =>
    recontact.mutate(
      { id: pre.id, followupNote: note || null },
      { onSuccess: () => toast.success('Marqué à rappeler'), onError: (e) => toast.error(e.message || 'Échec') }
    );
  const doLost = () =>
    lost.mutate(
      { id: pre.id, lostReason: lostReason || null },
      { onSuccess: () => toast.success('Lead marqué perdu'), onError: (e) => toast.error(e.message || 'Échec') }
    );

  return (
    <Card>
      <CardContent className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            <PhoneCall className="h-4 w-4" /> Suivi commercial
          </h3>
          {pre.lastContactedAt && (
            <span className="text-xs text-muted-foreground">
              Dernier contact : {fmt(pre.lastContactedAt)}
            </span>
          )}
        </div>

        {/* La note est PARTAGÉE par « planifier » et « à rappeler » : c'est la
            même phrase qu'on écrit en raccrochant, quelle que soit la suite. */}
        <div className="space-y-1">
          <Label className="text-xs">Note d'appel</Label>
          <Input
            className="h-11"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ex. rappeler après 18h…"
          />
        </div>

        <div className="space-y-1.5 rounded-2xl border p-3">
          <Label className="text-xs">Rendez-vous</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              type="datetime-local"
              className="h-11 min-w-48 flex-1"
              value={appt}
              onChange={(e) => setAppt(e.target.value)}
            />
            <Button className="h-11" disabled={busy} onClick={doSchedule}>
              <CalendarClock className="h-4 w-4" /> Planifier
            </Button>
          </div>
        </div>

        <Button variant="outline" className="h-11 w-full" disabled={busy} onClick={doRecontact}>
          <PhoneCall className="h-4 w-4" /> Marquer « à rappeler »
        </Button>

        {/* Perdre un lead ferme la fiche : c'est séparé du reste par un trait,
            et le motif est demandé AVANT le bouton, jamais après. */}
        <div className="space-y-1.5 border-t pt-3">
          <Label className="text-xs">Motif (perdu)</Label>
          <div className="flex flex-wrap items-center gap-2">
            <Input
              className="h-11 min-w-48 flex-1"
              value={lostReason}
              onChange={(e) => setLostReason(e.target.value)}
              placeholder="Ex. a choisi une autre école"
            />
            <Button
              variant="outline"
              className="h-11 text-red-600 hover:text-red-700"
              disabled={busy}
              onClick={doLost}
            >
              <UserX className="h-4 w-4" /> Plus intéressé
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Accepter → ouvre le formulaire prospect, prérempli depuis ce lead. Le prospect
 * est créé avec l'élève et son test d'admission déjà lié ; le lead se suit
 * ensuite depuis la fiche prospect.
 */
function AcceptPanel({ pre }) {
  const navigate = useNavigate();
  return (
    <Card className="border-emerald-300 bg-emerald-50">
      <CardContent className="space-y-3 p-5">
        <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-900">
          <Check className="h-4 w-4" /> Accepter → inscription
        </h3>
        <p className="text-sm text-emerald-900/80">
          Ouvre le formulaire prospect (Parent → Élève), prérempli avec les informations du lead.
          Le test d'admission sera lié automatiquement au(x) élève(s).
        </p>
        <Button
          className="h-11 w-full bg-emerald-600 text-white hover:bg-emerald-700"
          onClick={() => navigate(`/prospects/new?fromPreinscription=${pre.id}`)}
        >
          <Check className="h-4 w-4" /> Accepter &amp; créer le prospect
        </Button>
      </CardContent>
    </Card>
  );
}

export default function PreinscriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const { data: pre, isLoading } = usePreinscription(id);

  if (isLoading) {
    return (
      <div className="space-y-5">
        <div className="h-36 animate-pulse rounded-2xl bg-muted/60" />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
          <div className="h-64 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      </div>
    );
  }

  if (!pre) {
    return (
      <Card className="border-amber-300 bg-amber-50">
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <TriangleAlert className="h-10 w-10 text-amber-700 opacity-70" />
          <p className="text-base font-semibold text-amber-900">Préinscription introuvable</p>
          <p className="max-w-lg text-sm text-amber-900/80">
            Le lead a été supprimé, ou l'adresse pointe vers un identifiant qui n'a jamais existé.
          </p>
          <Button variant="outline" onClick={() => navigate('/preinscriptions')}>
            <ArrowLeft className="h-4 w-4" /> Retour aux préinscriptions
          </Button>
        </CardContent>
      </Card>
    );
  }

  const st = STATUS[pre.status] ?? { label: pre.status, ton: 'bg-slate-500' };
  const isOpen = ['pending', 'scheduled', 'to_recontact'].includes(pre.status);

  return (
    <div className="space-y-5">
      {/* ==================================================== l'en-tête */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <button
            type="button"
            onClick={() => navigate('/preinscriptions')}
            className="mb-3 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1.5 text-xs font-semibold transition hover:bg-white/25"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Retour aux préinscriptions
          </button>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                  {pre.lastName} {pre.firstName}
                </h1>
                <span
                  className={cn(
                    'inline-flex rounded-full px-2.5 py-0.5 text-xs font-bold text-white',
                    st.ton
                  )}
                >
                  {st.label}
                </span>
              </div>
              <p className="mt-1 text-sm opacity-90">
                {pre.level?.labelFr ?? 'Niveau à décider'}
                {pre.academicYear?.label ? ` · ${pre.academicYear.label}` : ''}
              </p>
            </div>

            {/* Le numéro, en gros et composable : c'est le geste de l'écran. */}
            {pre.contactPhone && (
              <a
                href={`tel:${pre.contactPhone}`}
                className="flex items-center gap-2.5 rounded-2xl bg-white/15 px-4 py-2.5 transition hover:bg-white/25"
              >
                <Phone className="h-5 w-5" />
                <span className="text-lg font-bold tabular-nums">{pre.contactPhone}</span>
              </a>
            )}
          </div>
        </div>
      </Card>

      {/* Le rendez-vous à venir : une bande, pas une ligne perdue dans un tableau. */}
      {pre.status === 'scheduled' && pre.appointmentAt && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-wrap items-center gap-3 p-4 text-sm text-amber-900">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
              <CalendarClock className="h-5 w-5" />
            </span>
            <span>
              <strong>Rendez-vous le {fmt(pre.appointmentAt)}.</strong> Tant qu'il n'a pas eu lieu,
              ce lead reste ouvert et n'apparaît dans aucun dossier d'inscription.
            </span>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
              <User className="h-4 w-4" /> Candidat &amp; contact
            </h3>
            <Row label="Candidat" value={`${pre.lastName} ${pre.firstName}`} />
            <Row label="Niveau souhaité" value={pre.level?.labelFr} />
            <Row label="Contact" value={pre.contactName} />
            <Row
              label="Téléphone"
              value={pre.contactPhone && <span className="tabular-nums">{pre.contactPhone}</span>}
            />
            <Row label="Email" value={pre.contactEmail} />
            <Row label="Créé le" value={fmt(pre.createdAt)} />
            {pre.followupNote && <Row label="Note d'appel" value={pre.followupNote} />}
            {pre.status === 'lost' && pre.lostReason && (
              <Row label="Motif (perdu)" value={pre.lostReason} />
            )}
          </CardContent>
        </Card>

        {/* Suivi + acceptation — seulement tant que le lead est ouvert. */}
        {canWrite && isOpen ? (
          <div className="space-y-4">
            <AcceptPanel pre={pre} />
            <FollowupPanel pre={pre} />
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
              <Phone className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">
                {pre.status === 'converted' || pre.status === 'accepted'
                  ? 'Ce lead a été accepté'
                  : pre.status === 'lost' ? 'Lead perdu' : 'Lead clôturé'}
              </p>
              <p className="max-w-sm text-sm text-muted-foreground">
                {pre.status === 'converted' || pre.status === 'accepted'
                  ? "L'inscription a été créée : la suite se joue sur la fiche prospect, puis à la finance."
                  : canWrite
                    ? "Un lead fermé ne se rappelle plus — c'est pourquoi aucune action n'est proposée ici."
                    : "Le suivi commercial demande le droit « Préinscriptions : modifier »."}
              </p>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
