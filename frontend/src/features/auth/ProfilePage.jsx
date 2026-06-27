import { User, Building2, Check, ArrowRightLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool } from './use-auth';
import { toast } from '@/stores/toast.store';

/** Friendly labels for the system roles. */
const ROLE_LABELS = {
  admin: 'Administrateur',
  direction: 'Direction',
  teacher: 'Enseignant',
  encadrant: 'Encadrant',
  accountant: 'Comptable',
  transport: 'Transport',
  parent: 'Parent',
};
const roleLabel = (r) => ROLE_LABELS[r] ?? r;

/**
 * Profile — the user's info and the établissements they're affected to (each with
 * their role there). Switching re-scopes the whole app to that établissement.
 */
export default function ProfilePage() {
  const user = useAuthStore((s) => s.user);
  const memberships = useAuthStore((s) => s.memberships);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const select = useSelectSchool();

  const switchTo = (m) => {
    if (m.schoolId === activeSchoolId) return;
    select.mutate(m.schoolId, {
      onSuccess: () => {
        toast.success(`Basculé vers ${m.school?.name ?? 'établissement'}`);
        // Hard reload so every query refetches under the new établissement.
        window.location.assign('/');
      },
      onError: (e) => toast.error(e.message || 'Impossible de basculer'),
    });
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <h1 className="text-2xl font-bold tracking-tight">Profil</h1>

      {/* Identity */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <User className="h-4 w-4" /> Mon compte
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm">
          <Field label="Compte" value={user?.name ?? user?.email ?? '—'} />
          <Field label="Email" value={user?.email ?? '—'} />
          <Field
            label="Statut"
            value={
              user?.isActive === false ? (
                <Badge variant="muted">inactif</Badge>
              ) : (
                <Badge variant="success">actif</Badge>
              )
            }
          />
        </CardContent>
      </Card>

      {/* Établissements the user is affected to */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4" /> Mes établissements
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-0">
          {!memberships?.length ? (
            <p className="py-4 text-sm text-muted-foreground">
              Vous n’êtes affecté à aucun établissement pour le moment.
            </p>
          ) : (
            <ul className="divide-y">
              {memberships.map((m) => {
                const isActive = m.schoolId === activeSchoolId;
                return (
                  <li key={m.schoolId} className="flex items-center justify-between py-3">
                    <div className="flex items-center gap-3">
                      <div className="font-medium">{m.school?.name ?? m.schoolId}</div>
                      <Badge variant="secondary">{roleLabel(m.role)}</Badge>
                      {isActive && (
                        <Badge variant="success">
                          <Check className="mr-1 h-3 w-3" /> actuel
                        </Badge>
                      )}
                    </div>
                    {isActive ? (
                      <span className="text-xs text-muted-foreground">Actif</span>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={select.isPending}
                        onClick={() => switchTo(m)}
                      >
                        <ArrowRightLeft className="h-4 w-4" /> Basculer
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
      <div className="mt-0.5">{value}</div>
    </div>
  );
}
