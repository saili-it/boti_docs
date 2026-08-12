import { useEffect, useRef } from 'react';
import { useNavigate } from 'react-router';
import { Building2, LogOut, RefreshCw, ArrowRight, AlertCircle, ShieldQuestion } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool, useRefreshMemberships } from './use-auth';

/**
 * Le choix de l'établissement, juste après la connexion.
 *
 * C'est la deuxième impression du produit, et un écran de PASSAGE : on ne vient
 * pas y lire, on vient y cliquer. Chaque établissement est donc une grande
 * cible cliquable qui dit son nom et le rôle qu'on y tient — la seule chose qui
 * change vraiment d'un établissement à l'autre.
 *
 * Le rôle est affiché parce qu'un même compte peut être directeur ici et simple
 * enseignant là : entrer dans le mauvais établissement se découvre autrement
 * trois écrans plus loin, devant un menu qui a rétréci.
 */

/**
 * Le libellé d'un rôle vient du SERVEUR quand il l'envoie — sinon le code brut.
 * Écrire une correspondance ici la ferait mentir dès qu'un établissement crée
 * son propre rôle depuis l'écran des accès.
 */
const roleLabel = (m) => m?.roleLabel ?? m?.role ?? '—';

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
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-light/15 via-background to-brand-green/10 px-4 py-10">
      <div className="w-full max-w-lg">
        <Card className="overflow-hidden border-0 shadow-md">
          {/* Le même bandeau que partout ailleurs dans le produit : on est déjà
              dedans, l'écran ne doit pas ressembler à une page d'erreur. */}
          <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
            <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
              <Building2 className="h-4 w-4" /> Établissement
            </p>
            <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
              Où souhaitez-vous travailler&nbsp;?
            </h1>
            <p className="mt-1.5 text-sm opacity-90">
              {memberships.length > 0
                ? <><strong className="text-base tabular-nums">{memberships.length}</strong>{' '}
                  établissement{memberships.length > 1 ? 's' : ''} vous {memberships.length > 1 ? 'sont ouverts' : 'est ouvert'}
                  {' '}— tout ce que vous verrez ensuite lui appartient.</>
                : 'Tout ce que vous verrez ensuite appartient à l’établissement choisi.'}
            </p>
          </div>

          <CardContent className="space-y-2 p-4">
            {refresh.isPending && memberships.length === 0 ? (
              // Des squelettes plutôt qu'un « Chargement… » : la page garde sa
              // forme, et l'attente ne ressemble pas à un écran vide.
              <div className="space-y-2">
                {[0, 1].map((i) => (
                  <div key={i} className="h-[76px] animate-pulse rounded-2xl bg-muted/60" />
                ))}
              </div>
            ) : memberships.length === 0 ? (
              isPlatformAdmin() ? (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <Building2 className="h-7 w-7" />
                  </span>
                  <p className="text-base font-semibold">Aucun établissement n’existe encore</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Le produit se range par établissement : classes, élèves et encaissements
                    appartiennent tous à l’un d’eux. Il en faut donc un avant toute chose.
                  </p>
                  <div className="mt-1 flex flex-col items-center gap-1.5">
                    <Button
                      size="lg"
                      onClick={() => navigate('/settings/etablissement', { replace: true })}
                    >
                      <Building2 className="h-4 w-4" /> Créer le premier établissement
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={refresh.isPending}
                      onClick={() => refresh.mutate()}
                    >
                      <RefreshCw className={refresh.isPending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                      J’en ai déjà créé un — actualiser
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-3 py-10 text-center">
                  <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500 text-white">
                    <ShieldQuestion className="h-7 w-7" />
                  </span>
                  <p className="text-base font-semibold">Aucun établissement ne vous est ouvert</p>
                  <p className="max-w-sm text-sm text-muted-foreground">
                    Votre compte existe, mais il n’est rattaché à aucun établissement — c’est ce
                    rattachement qui donne accès aux écrans. Demandez à un administrateur de vous
                    y ajouter.
                  </p>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={refresh.isPending}
                    onClick={() => refresh.mutate()}
                  >
                    <RefreshCw className={refresh.isPending ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
                    Actualiser
                  </Button>
                </div>
              )
            ) : (
              memberships.map((m) => {
                // Quel établissement est en train de s'ouvrir : sans ce repère,
                // deux clics sur deux cartes différentes se ressemblent.
                const enCours = select.isPending && select.variables === m.schoolId;
                return (
                  <button
                    key={m.schoolId}
                    type="button"
                    onClick={() => choose(m.schoolId)}
                    disabled={select.isPending}
                    className="group flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card px-4 py-3.5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md disabled:pointer-events-none disabled:opacity-60"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                        <Building2 className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-base font-bold leading-tight">
                          {m.school?.name ?? m.schoolId}
                        </span>
                        <span className="mt-1 block">
                          <Badge variant="secondary">{roleLabel(m)}</Badge>
                        </span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-sm font-semibold text-primary">
                      {enCours ? (
                        <>
                          <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                          Ouverture…
                        </>
                      ) : (
                        <>
                          Entrer
                          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                        </>
                      )}
                    </span>
                  </button>
                );
              })
            )}
          </CardContent>
        </Card>

        {select.isError && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-2xl border border-destructive/30 bg-destructive/5 p-3.5 text-sm text-destructive"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="min-w-0">
              {select.error?.message || 'Impossible de sélectionner l’établissement.'}
            </span>
          </div>
        )}

        <div className="mt-5 text-center">
          <Button variant="ghost" size="sm" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Se déconnecter
          </Button>
        </div>
      </div>
    </div>
  );
}
