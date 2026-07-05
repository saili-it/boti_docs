import { useParams, useNavigate } from 'react-router';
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

/**
 * Standalone page for creating (/inscriptions/new) or editing
 * (/inscriptions/:id/edit) an inscription. Replaces the old modal form.
 */
export default function InscriptionFormPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);
  const { data: inscription, isLoading } = useInscription(id);

  const back = () => navigate('/inscriptions');

  if (isEdit && isLoading) {
    return <p className="text-sm text-muted-foreground">Chargement…</p>;
  }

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
          <p className="text-sm text-muted-foreground">
            {isEdit
              ? 'Informations personnelles + services. Aucun élève n’est créé avant paiement et signature.'
              : 'Parent → Élève → Services. Aucun élève n’est créé avant paiement et signature.'}
          </p>
        </div>
      </div>

      <InscriptionForm
        inscription={isEdit ? inscription : null}
        onDone={back}
        onCancel={back}
      />
    </div>
  );
}
