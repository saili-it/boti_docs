import { useState } from 'react';
import { User, Building2, Check, ArrowRightLeft, KeyRound } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool } from './use-auth';
import { toast } from '@/stores/toast.store';

/** Friendly labels for the system roles. */
/**
 * Le libellé d'un rôle vient du SERVEUR, jamais d'une carte écrite ici.
 *
 * Celle qui existait couvrait sept rôles quand l'établissement en compte
 * dix-neuf, et aucun de ceux créés depuis l'écran des rôles — « Responsable
 * pédagogique » s'affichait « responsable_pedagogique ». Renommer un rôle doit
 * se voir partout sans toucher au code.
 */
const roleLabel = (m) => m?.roleLabel ?? m?.role ?? '—';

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

      {/* Self-service password change */}
      <ChangePasswordCard />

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
                      <Badge variant="secondary">{roleLabel(m)}</Badge>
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

function ChangePasswordCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (next.length < 8) return toast.error('Le nouveau mot de passe doit faire au moins 8 caractères');
    if (next !== confirm) return toast.error('La confirmation ne correspond pas');
    setSaving(true);
    try {
      await api.post('/auth/change-password', { currentPassword: current, newPassword: next });
      toast.success('Mot de passe modifié');
      setCurrent(''); setNext(''); setConfirm('');
    } catch (err) {
      toast.error(err.message || 'Impossible de modifier le mot de passe');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <KeyRound className="h-4 w-4" /> Changer mon mot de passe
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid max-w-xl grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <Label htmlFor="pw-current">Mot de passe actuel</Label>
            <Input id="pw-current" type="password" autoComplete="current-password"
              value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-new">Nouveau mot de passe</Label>
            <Input id="pw-new" type="password" autoComplete="new-password"
              value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-confirm">Confirmation</Label>
            <Input id="pw-confirm" type="password" autoComplete="new-password"
              value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          <div className="sm:col-span-3">
            <Button type="submit" disabled={saving || !current || !next || !confirm}>
              {saving ? 'Modification…' : 'Modifier le mot de passe'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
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
