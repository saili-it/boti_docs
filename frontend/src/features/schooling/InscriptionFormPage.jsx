import { useParams, useNavigate, useSearchParams } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useQuery } from '@tanstack/react-query';
import InscriptionForm from './InscriptionForm';

/** Fetch one inscription (for the edit page). */
function useInscription(id) {
  return useQuery({
    queryKey: ['/inscriptions', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/inscriptions/${id}`)).inscription,
  });
}

/** Fetch a préinscription lead (to seed the wizard when accepting it). */
function usePreinscription(id) {
  return useQuery({
    queryKey: ['/preinscriptions', id],
    enabled: Boolean(id),
    queryFn: async () => (await api.get(`/preinscriptions/${id}`)).preinscription,
  });
}

/**
 * Standalone page for creating (/inscriptions/new) or editing
 * (/inscriptions/:id/edit) an inscription. When opened as
 * /inscriptions/new?fromPreinscription=<id>, the 3-step wizard is SEEDED from the
 * lead (parent contact → step 1, candidate name + niveau → step 2) so accepting a
 * préinscription runs the exact same inscription workflow.
 */
export default function InscriptionFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const preId = params.get('fromPreinscription');
  const isEdit = Boolean(id);

  const { data: inscription, isLoading } = useInscription(id);
  const { data: pre, isLoading: preLoading } = usePreinscription(preId);

  const back = () => navigate('/inscriptions');

  if (isEdit && isLoading) {
    return <p className="text-sm text-muted-foreground">Chargement…</p>;
  }
  if (preId && preLoading) {
    return <p className="text-sm text-muted-foreground">Chargement du lead…</p>;
  }

  // Build the wizard seed from the lead. The préinscription's contactName is a
  // single "Nom Prénom" string — best-effort split into first/last for the parent.
  const seed = pre
    ? {
        preinscriptionId: pre.id,
        prospect: splitContact(pre.contactName, pre.contactPhone, pre.contactEmail),
        student: {
          firstName: pre.firstName ?? '',
          lastName: pre.lastName ?? '',
          levelId: pre.level?.id ?? pre.levelId ?? '',
          academicYearId: pre.academicYear?.id ?? pre.academicYearId ?? '',
        },
      }
    : null;

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Button variant="outline" size="icon" onClick={back} title="Retour">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          {isEdit && (
            <p className="text-sm font-medium text-foreground">
              Modifier la demande d’inscription
            </p>
          )}
          {seed && (
            <p className="text-sm font-medium text-foreground">
              Inscription depuis la préinscription — {pre.lastName} {pre.firstName}
            </p>
          )}
          <p className="text-sm text-muted-foreground">
            {isEdit
              ? 'Informations personnelles + services. Aucun élève n’est créé avant paiement et signature.'
              : 'Parent → Élève → Services. Aucun élève n’est créé avant paiement et signature.'}
          </p>
        </div>
      </div>

      <InscriptionForm
        inscription={isEdit ? inscription : null}
        seed={seed}
        onDone={back}
        onCancel={back}
      />
    </div>
  );
}

/** Best-effort split of a "Nom Prénom" contact string into a prospect shape. */
function splitContact(contactName, phone, email) {
  const parts = (contactName || '').trim().split(/\s+/).filter(Boolean);
  const lastName = parts[0] ?? '';
  const firstName = parts.slice(1).join(' ');
  return { firstName, lastName, phone: phone ?? '', email: email ?? '' };
}
