import { useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft, Phone, CalendarClock, PhoneCall, UserX, Check, User,
} from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { formatDate as fmt } from '@/lib/utils';
import { usePreinscriptionFollowup } from './schooling.api';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';

const STATUS = {
  pending: { label: 'Nouveau lead', variant: 'secondary' },
  scheduled: { label: 'RDV planifié', variant: 'warning' },
  to_recontact: { label: 'À rappeler', variant: 'warning' },
  accepted: { label: 'Accepté', variant: 'success' },
  converted: { label: 'Converti', variant: 'success' },
  lost: { label: 'Perdu', variant: 'muted' },
  rejected: { label: 'Rejeté', variant: 'muted' },
};

function usedatetimeLocal(d) {
  // Format an ISO date to a value usable by <input type="datetime-local">.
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
    <div className="flex justify-between gap-4 py-1 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value ?? '—'}</span>
    </div>
  );
}

/** The commercial follow-up controls (open leads only). */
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
      <CardContent className="space-y-4 pt-5">
        <div className="flex items-center gap-2">
          <PhoneCall className="h-4 w-4 text-primary" />
          <h3 className="font-semibold">Suivi commercial</h3>
        </div>

        {pre.lastContactedAt && (
          <p className="text-xs text-muted-foreground">Dernier contact : {fmt(pre.lastContactedAt)}</p>
        )}

        {/* Shared note used by schedule / recontact */}
        <div className="space-y-1">
          <Label className="text-xs">Note d'appel</Label>
          <Input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ex. rappeler après 18h…" />
        </div>

        {/* Schedule a RDV */}
        <div className="flex items-end gap-2 rounded-md border p-3">
          <div className="flex-1 space-y-1">
            <Label className="text-xs">Rendez-vous</Label>
            <Input type="datetime-local" value={appt} onChange={(e) => setAppt(e.target.value)} />
          </div>
          <Button size="sm" disabled={busy} onClick={doSchedule}>
            <CalendarClock className="mr-1 h-4 w-4" /> Planifier
          </Button>
        </div>

        {/* Recontact */}
        <Button variant="outline" size="sm" disabled={busy} onClick={doRecontact}>
          <PhoneCall className="mr-1 h-4 w-4" /> À rappeler
        </Button>

        {/* Lost */}
        <div className="flex items-end gap-2 border-t pt-3">
          <div className="flex-1 space-y-1">
            <Label className="text-xs">Motif (perdu)</Label>
            <Input value={lostReason} onChange={(e) => setLostReason(e.target.value)} placeholder="Ex. a choisi une autre école" />
          </div>
          <Button variant="outline" size="sm" className="text-red-600 hover:text-red-700" disabled={busy} onClick={doLost}>
            <UserX className="mr-1 h-4 w-4" /> Plus intéressé
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

/**
 * Accept → open the SAME 3-step inscription wizard, seeded from this lead. The
 * wizard creates the inscription (with prospect, obligatoire services, and the
 * auto-assigned admission test) and marks this lead converted on submit. We do
 * NOT create the inscription here, to avoid a double dossier.
 */
function AcceptPanel({ pre }) {
  const navigate = useNavigate();
  return (
    <Card>
      <CardContent className="space-y-3 pt-5">
        <div className="flex items-center gap-2">
          <Check className="h-4 w-4 text-primary" />
          <h3 className="font-semibold">Accepter → inscription</h3>
        </div>
        <p className="text-xs text-muted-foreground">
          Ouvre le formulaire d'inscription (Parent → Élève → Services), pré-rempli avec les
          informations du lead. L'inscription passe ensuite par la validation.
        </p>
        <Button onClick={() => navigate(`/inscriptions/new?fromPreinscription=${pre.id}`)}>
          <Check className="mr-1 h-4 w-4" /> Accepter & inscrire
        </Button>
      </CardContent>
    </Card>
  );
}

/** Fiche préinscription — the commercial hub for one lead. */
export default function PreinscriptionDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const canWrite = useAuthStore((s) => s.can('preinscription:write'));
  const { data: pre, isLoading } = usePreinscription(id);

  if (isLoading) return <p className="text-sm text-muted-foreground">Chargement…</p>;
  if (!pre) return <p className="text-sm text-muted-foreground">Préinscription introuvable.</p>;

  const st = STATUS[pre.status] ?? { label: pre.status, variant: 'secondary' };
  const isOpen = ['pending', 'scheduled', 'to_recontact'].includes(pre.status);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={() => navigate('/preinscriptions')} title="Retour">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-semibold">{pre.lastName} {pre.firstName}</h1>
            <Badge variant={st.variant}>{st.label}</Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {pre.level?.labelFr ?? 'Niveau à décider'} · {pre.academicYear?.label}
          </p>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Lead info */}
        <Card>
          <CardContent className="space-y-1 pt-5">
            <div className="mb-2 flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <h3 className="font-semibold">Candidat & contact</h3>
            </div>
            <Row label="Candidat" value={`${pre.lastName} ${pre.firstName}`} />
            <Row label="Niveau souhaité" value={pre.level?.labelFr} />
            <Row label="Contact" value={pre.contactName} />
            <Row label="Téléphone" value={pre.contactPhone} />
            <Row label="Email" value={pre.contactEmail} />
            <Row label="Créé le" value={fmt(pre.createdAt)} />
            {pre.status === 'scheduled' && (
              <Row label="Rendez-vous" value={<span className="text-amber-600">{fmt(pre.appointmentAt)}</span>} />
            )}
            {pre.followupNote && <Row label="Note d'appel" value={pre.followupNote} />}
            {pre.status === 'lost' && pre.lostReason && (
              <Row label="Motif (perdu)" value={pre.lostReason} />
            )}
          </CardContent>
        </Card>

        {/* Follow-up + accept — only while the lead is open */}
        {canWrite && isOpen ? (
          <div className="space-y-4">
            <AcceptPanel pre={pre} />
            <FollowupPanel pre={pre} />
          </div>
        ) : (
          <Card>
            <CardContent className="flex items-center gap-2 py-8 text-sm text-muted-foreground">
              <Phone className="h-4 w-4" />
              {pre.status === 'converted' || pre.status === 'accepted'
                ? 'Ce lead a été accepté (inscription créée).'
                : pre.status === 'lost' ? 'Lead perdu.' : 'Lead clôturé.'}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
