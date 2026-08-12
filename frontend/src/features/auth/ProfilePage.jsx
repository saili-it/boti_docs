import { useState } from 'react';
import {
  User, Building2, Check, ArrowRightLeft, KeyRound, ShieldCheck, Info, Eye, EyeOff,
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool } from './use-auth';
import { toast } from '@/stores/toast.store';

/**
 * Le libellé d'un rôle vient du SERVEUR, jamais d'une carte écrite ici.
 *
 * Celle qui existait couvrait sept rôles quand l'établissement en compte
 * dix-neuf, et aucun de ceux créés depuis l'écran des rôles — « Responsable
 * pédagogique » s'affichait « responsable_pedagogique ». Renommer un rôle doit
 * se voir partout sans toucher au code.
 */
const roleLabel = (m) => m?.roleLabel ?? m?.role ?? '—';

/** Les initiales, faute de photo : deux lettres identifient un compte. */
const initiales = (u) => {
  const source = u?.name || u?.email || '?';
  const mots = String(source).replace(/@.*/, '').split(/[\s._-]+/).filter(Boolean);
  return ((mots[0]?.[0] ?? '?') + (mots[1]?.[0] ?? '')).toUpperCase();
};

/**
 * Mon compte — l'identité, le mot de passe, et les établissements auxquels on
 * est rattaché avec le rôle qu'on y tient.
 *
 * BASCULER RECHARGE TOUT LE PRODUIT. Ce n'est pas un filtre : l'établissement
 * actif re-cadre chaque écran, chaque liste et chaque droit. La carte active
 * porte donc un aplat plein — savoir « où je suis » ne doit pas demander de
 * lire, parce que se tromper d'établissement se découvre en saisissant une note
 * dans la mauvaise classe.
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
        // Rechargement franc : chaque requête doit repartir sous le nouvel
        // établissement, et rien ne doit survivre de l'ancien.
        window.location.assign('/');
      },
      onError: (e) => toast.error(e.message || 'Impossible de basculer'),
    });
  };

  const actif = memberships?.find((m) => m.schoolId === activeSchoolId) ?? null;

  return (
    <div className="max-w-3xl space-y-5">
      {/* ==================================================== l'identité */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
            <User className="h-4 w-4" /> Mon compte
          </p>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/15 text-xl font-bold ring-1 ring-inset ring-white/20">
              {initiales(user)}
            </span>
            <div className="min-w-0">
              <h1 className="truncate text-2xl font-bold leading-tight tracking-tight">
                {user?.name ?? user?.email ?? '—'}
              </h1>
              <p className="mt-1 truncate text-sm opacity-90">{user?.email ?? '—'}</p>
            </div>
            <span className="ml-auto flex flex-wrap items-center gap-2">
              {/* Un compte désactivé n'ouvre plus rien : l'aplat plein le dit
                  sans qu'il faille lire une teinte pâle. */}
              <span
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-bold text-white',
                  user?.isActive === false ? 'bg-muted-foreground' : 'bg-emerald-600'
                )}
              >
                {user?.isActive === false ? 'Compte inactif' : 'Compte actif'}
              </span>
            </span>
          </div>

          {actif && (
            <p className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-white/15 px-4 py-2.5 text-sm">
              <Building2 className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate font-semibold">
                {actif.school?.name ?? actif.schoolId}
              </span>
              <span className="opacity-85">· {roleLabel(actif)}</span>
            </p>
          )}
        </div>
      </Card>

      {/* Le changement de mot de passe : en libre-service, sans passer par un
          administrateur — c'est la demande d'assistance la plus fréquente. */}
      <ChangePasswordCard />

      {/* ============================================= mes établissements */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3.5">
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Building2 className="h-4 w-4" /> Mes établissements
          </h2>
          {!!memberships?.length && (
            <span className="text-xs text-muted-foreground tabular-nums">
              {memberships.length} rattachement{memberships.length > 1 ? 's' : ''}
            </span>
          )}
        </div>
        <CardContent className="p-4">
          {!memberships?.length ? (
            <div className="flex flex-col items-center gap-2.5 py-10 text-center">
              <Building2 className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">Aucun établissement</p>
              <p className="max-w-md text-sm text-muted-foreground">
                C’est le rattachement à un établissement qui ouvre les écrans — sans lui, ce compte
                ne peut rien voir. Un administrateur doit vous y ajouter.
              </p>
            </div>
          ) : (
            <ul className="space-y-2">
              {memberships.map((m) => {
                const isActive = m.schoolId === activeSchoolId;
                const enCours = select.isPending && select.variables === m.schoolId;
                return (
                  <li
                    key={m.schoolId}
                    className={cn(
                      'flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 transition',
                      isActive ? 'border-emerald-600/40 bg-emerald-50/70' : 'bg-card shadow-sm'
                    )}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                          isActive ? 'bg-emerald-600 text-white' : 'bg-muted text-muted-foreground'
                        )}
                      >
                        {isActive ? <Check className="h-5 w-5" strokeWidth={3} /> : <Building2 className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate font-semibold leading-tight">
                          {m.school?.name ?? m.schoolId}
                        </div>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant="secondary">{roleLabel(m)}</Badge>
                          {isActive && (
                            <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-xs font-bold text-white">
                              établissement actuel
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                    {!isActive && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={select.isPending}
                        onClick={() => switchTo(m)}
                      >
                        {enCours ? (
                          <>
                            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
                            Bascule…
                          </>
                        ) : (
                          <><ArrowRightLeft className="h-4 w-4" /> Basculer</>
                        )}
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}

          {(memberships?.length ?? 0) > 1 && (
            <p className="mt-3 flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              Basculer recharge tout le produit&nbsp;: listes, droits et écrans repartent sous
              l’établissement choisi. Ce n’est pas un filtre — rien de l’ancien ne reste affiché.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

/**
 * Changer son mot de passe.
 *
 * Les trois champs restent visibles côte à côte : replier « nouveau » et
 * « confirmation » derrière un bouton ferait taper deux fois à l'aveugle une
 * chaîne qu'on ne relit jamais. L'œil, lui, permet de vérifier avant d'envoyer
 * — les deux tiers des « ça ne marche pas » viennent d'une faute de frappe.
 */
function ChangePasswordCard() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [saving, setSaving] = useState(false);
  const [visible, setVisible] = useState(false);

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

  // Les mêmes règles que la soumission, mais DITES avant l'échec : découvrir la
  // longueur minimale par un message d'erreur fait recommencer la saisie.
  const tropCourt = next.length > 0 && next.length < 8;
  const discordant = confirm.length > 0 && next !== confirm;

  return (
    <Card>
      <div className="flex items-center gap-2 border-b px-5 py-3.5">
        <KeyRound className="h-4 w-4" />
        <h2 className="text-base font-semibold">Changer mon mot de passe</h2>
      </div>
      <CardContent className="p-4">
        <form onSubmit={submit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="pw-current" className="text-xs">Mot de passe actuel</Label>
              <Input
                id="pw-current" className="h-11" type={visible ? 'text' : 'password'}
                autoComplete="current-password"
                value={current} onChange={(e) => setCurrent(e.target.value)} required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-new" className="text-xs">Nouveau mot de passe</Label>
              <Input
                id="pw-new" type={visible ? 'text' : 'password'} autoComplete="new-password"
                className={cn('h-11', tropCourt && 'border-destructive focus-visible:ring-destructive/30')}
                value={next} onChange={(e) => setNext(e.target.value)} required minLength={8}
              />
              <p className={cn('text-xs', tropCourt ? 'text-destructive' : 'text-muted-foreground')}>
                8 caractères au minimum
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="pw-confirm" className="text-xs">Confirmation</Label>
              <Input
                id="pw-confirm" type={visible ? 'text' : 'password'} autoComplete="new-password"
                className={cn('h-11', discordant && 'border-destructive focus-visible:ring-destructive/30')}
                value={confirm} onChange={(e) => setConfirm(e.target.value)} required
              />
              {discordant && (
                <p className="text-xs text-destructive">La confirmation ne correspond pas</p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setVisible((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              {visible ? 'Masquer les mots de passe' : 'Afficher les mots de passe'}
            </button>
            <Button type="submit" disabled={saving || !current || !next || !confirm}>
              <ShieldCheck className="h-4 w-4" />
              {saving ? 'Modification…' : 'Modifier le mot de passe'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
