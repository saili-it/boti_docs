import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { Building2, LogOut, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool, useRefreshMemberships } from './use-auth';

/** After login, pick which établissement to work in. */
export default function SelectSchoolPage() {
  const navigate = useNavigate();
  const memberships = useAuthStore((s) => s.memberships);
  const isPlatformAdmin = useAuthStore((s) => s.isAdminLike);
  const logout = useAuthStore((s) => s.logout);
  const select = useSelectSchool();
  const refresh = useRefreshMemberships();
  const autoSelectedRef = useRef(false);

  const choose = (schoolId) => {
    select.mutate(schoolId, { onSuccess: () => navigate('/', { replace: true }) });
  };

  // On mount, refresh memberships from /me so a school created after login (or
  // by another admin) appears without re-logging-in.
  useEffect(() => {
    refresh.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-select when there's exactly one membership (no reason to ask).
  useEffect(() => {
    if (autoSelectedRef.current) return;
    if (memberships.length === 1 && !select.isPending) {
      autoSelectedRef.current = true;
      choose(memberships[0].schoolId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberships]);

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-light/15 via-gray-50 to-brand-green/10 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Choisir un établissement</h1>
          <p className="text-sm text-gray-500">
            Sélectionnez l’établissement dans lequel vous souhaitez travailler.
          </p>
        </div>

        {refresh.isPending && memberships.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-gray-500">
              Chargement des établissements…
            </CardContent>
          </Card>
        ) : memberships.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-gray-500">
              {isPlatformAdmin() ? (
                <div className="space-y-3">
                  <p>Aucun établissement n’existe encore.</p>
                  <div className="flex flex-col items-center gap-2">
                    <Button onClick={() => navigate('/settings/etablissement', { replace: true })}>
                      <Building2 className="h-4 w-4" /> Créer le premier établissement
                    </Button>
                    <Button variant="ghost" size="sm" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
                      <RefreshCw className="h-4 w-4" /> J’en ai déjà créé un — actualiser
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  Vous n’avez accès à aucun établissement. Demandez à un administrateur
                  de vous ajouter.
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {memberships.map((m) => (
              <button
                key={m.schoolId}
                onClick={() => choose(m.schoolId)}
                disabled={select.isPending}
                className="w-full text-left rounded-lg border bg-white p-4 hover:bg-gray-50 transition-colors disabled:opacity-50 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-primary/10 p-2">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">
                      {m.school?.name ?? m.schoolId}
                    </div>
                    <div className="text-xs text-gray-500">Rôle ici</div>
                  </div>
                </div>
                <Badge variant="secondary">{m.role}</Badge>
              </button>
            ))}
          </div>
        )}

        {select.isError && (
          <p className="mt-4 text-sm text-destructive text-center">
            {select.error?.message || 'Impossible de sélectionner l’établissement.'}
          </p>
        )}

        <div className="mt-6 text-center">
          <Button variant="ghost" size="sm" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Se déconnecter
          </Button>
        </div>
      </div>
    </div>
  );
}
