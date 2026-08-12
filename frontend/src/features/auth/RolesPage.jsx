import { useState, useEffect, useMemo } from 'react';
import { ShieldCheck, Save, Crown, Search, SearchX, RotateCcw, Info } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { ECRANS_PAR_PERMISSION } from '@/components/AppLayout';
import { useAuthStore } from '@/stores/auth.store';
import { toast } from '@/stores/toast.store';
import { usePermissionCatalog, useRoles, useSetRolePermissions } from './roles.api';

/**
 * Rôles & accès.
 *
 * L'écran était une matrice : dix-neuf modules en lignes, six actions en
 * colonnes, cent-neuf cases à composer soi-même. Il demandait à un directeur
 * d'établissement de raisonner comme le code — et il rendait possible des états
 * qui n'ont aucun sens, comme « Modifier sans Consulter », où l'on peut
 * enregistrer dans un écran qu'on n'a pas le droit d'ouvrir.
 *
 * TROIS IDÉES LE REMPLACENT.
 *
 * 1. UN NIVEAU, PAS DES CASES. Consulter ⊂ Modifier ⊂ Supprimer est une
 *    échelle, pas trois choix indépendants. Un sélecteur à quatre positions dit
 *    la même chose que trois cases, en une décision au lieu de trois, et rend
 *    l'état incohérent impossible à construire.
 *
 * 2. DES SECTIONS. « Le comptable peut-il valider un chèque ? » se cherche dans
 *    Finance, pas à la quinzième ligne d'un tableau.
 *
 * 3. LES PRIVILÈGES À PART. Avoirs, remises réservées, validation d'un
 *    règlement ne sont pas des degrés : ce sont des pouvoirs particuliers, qui
 *    méritent leur phrase d'explication à côté de l'interrupteur.
 */

/** L'échelle, du moins au plus. Tout le reste est un privilège particulier. */
const LADDER = ['read', 'write', 'delete'];

/**
 * Les écrans qu'un module ouvre, par ressource.
 *
 * « Matières & enseignement » ne dit pas qu'il commande la Programmation, la
 * Maquette et l'Emploi du temps ; « Années scolaires » ne dit pas qu'il commande
 * le Calendrier. Celui qui accorde un droit veut savoir ce qu'il ouvre — et
 * refuser un accès qu'on croyait anodin arrive quand on ne le sait pas.
 *
 * UNE ressource pour six écrans est un choix, pas un oubli : personne
 * n'accorderait « les matières oui, l'emploi du temps non », et une permission
 * que nul ne règle différemment est pire qu'absente. Alors on nomme ce qu'elle
 * couvre au lieu de la découper.
 */
const ECRANS_DE = ECRANS_PAR_PERMISSION.reduce((acc, e) => {
  const ressource = e.perm.split(':')[0];
  (acc[ressource] ??= []);
  if (!acc[ressource].some((x) => x.to === e.to)) acc[ressource].push(e);
  return acc;
}, {});

/**
 * L'échelle telle qu'on la RÈGLE, avec la couleur de l'aplat qui la marque.
 *
 * La couleur monte avec le pouvoir : neutre, bleu, ambre, rouge. Relire les
 * accès d'un rôle, c'est chercher ce qui va trop loin — et une teinte qui
 * s'assombrit le montre avant qu'on ait lu un seul libellé.
 */
const LEVELS = [
  { code: 'none', label: 'Aucun', hint: "Le module n'apparaît pas.", actif: 'bg-muted-foreground text-white' },
  { code: 'read', label: 'Consulter', hint: 'Voir, sans rien changer.', actif: 'bg-sky-600 text-white' },
  { code: 'write', label: 'Modifier', hint: 'Créer et modifier.', actif: 'bg-amber-500 text-white' },
  { code: 'delete', label: 'Supprimer', hint: 'Modifier et supprimer.', actif: 'bg-red-600 text-white' },
];

/** Le niveau atteint par un module, d'après les permissions cochées. */
function levelOf(group, draft) {
  for (let i = LADDER.length - 1; i >= 0; i -= 1) {
    const a = LADDER[i];
    if (group.actions.includes(a) && draft.has(`${group.resource}:${a}`)) return a;
  }
  return 'none';
}

/** Les privilèges d'un module : tout ce qui n'est pas sur l'échelle. */
const extrasOf = (group) => group.actions.filter((a) => !LADDER.includes(a));

/**
 * Ce qu'une action veut dire POUR CE MODULE.
 *
 * Le dictionnaire global suffit tant qu'une action n'existe que sur une
 * ressource. « Valider » a cessé d'être dans ce cas : il veut dire « constater
 * un chèque en banque » en finance, et voudra dire autre chose ailleurs.
 * Afficher le texte financier sur un autre module ferait précisément ce que cet
 * écran cherche à empêcher — accorder un droit qu'on croit comprendre.
 */
const metaFor = (group, action, dictionary) => {
  const base = dictionary?.[action] ?? { label: action, hint: '' };
  const own = group?.actionHints?.[action];
  if (!own) return base;
  return { ...base, ...(typeof own === 'string' ? { hint: own } : own) };
};

export default function RolesPage() {
  const can = useAuthStore((s) => s.can);
  const canWrite = can('role:write');
  const memberships = useAuthStore((s) => s.memberships);
  const activeSchoolId = useAuthStore((s) => s.activeSchoolId);
  const activeSchool = memberships.find((m) => m.schoolId === activeSchoolId)?.school?.name;

  const { data: perms, isLoading: loadingCatalog } = usePermissionCatalog();
  // Mémoïsés : `?? []` fabrique un tableau neuf à chaque rendu tant que la
  // requête n'a rien retourné, ce qui relancerait le regroupement en boucle.
  const catalog = useMemo(() => perms?.catalog ?? [], [perms]);
  const sections = useMemo(() => perms?.sections ?? [], [perms]);
  const actionMeta = perms?.actions ?? {};

  const { data: roles, isLoading: loadingRoles } = useRoles();
  const save = useSetRolePermissions();

  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(new Set());
  const [q, setQ] = useState('');

  const selected = roles?.find((r) => r.id === selectedId) || null;
  const isWildcard = selected?.permissions?.includes('*');
  const editable = canWrite && !isWildcard;

  useEffect(() => {
    if (!selectedId && roles?.length) setSelectedId(roles[0].id);
  }, [roles, selectedId]);

  useEffect(() => {
    if (selected) setDraft(new Set(selected.permissions));
  }, [selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Les modules groupés par section, filtrés par la recherche. */
  const grouped = useMemo(() => {
    const needle = q.trim().toLowerCase();
    // Le libellé, mais AUSSI le code de la ressource et celui de chaque
    // action : « justify » et « allClasses » n'apparaissent nulle part en
    // français, et ne rien rendre ferait croire que le droit n'existe pas.
    const match = (g) => !needle
      || g.label.toLowerCase().includes(needle)
      || g.resource.toLowerCase().includes(needle)
      || g.actions.some((a) => `${g.resource}:${a}`.toLowerCase().includes(needle));
    return sections
      .map((s) => ({ ...s, groups: catalog.filter((g) => g.section === s.code && match(g)) }))
      .filter((s) => s.groups.length > 0);
  }, [catalog, sections, q]);

  const totalPerms = useMemo(
    () => catalog.reduce((n, g) => n + g.actions.length, 0),
    [catalog]
  );

  if (loadingCatalog || loadingRoles) {
    // Le squelette reprend la forme finale — la liste à gauche, le panneau à
    // droite : l'écran ne se réorganise pas sous les yeux à l'arrivée des données.
    return (
      <div className="space-y-5">
        <div className="h-28 animate-pulse rounded-2xl bg-muted/60" />
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_1fr]">
          <div className="space-y-1.5">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted/60" />
            ))}
          </div>
          <div className="h-96 animate-pulse rounded-2xl bg-muted/60" />
        </div>
      </div>
    );
  }

  /**
   * Placer un module à un niveau.
   *
   * Accorde tout ce qui est en dessous et retire tout ce qui est au-dessus —
   * c'est ce qui rend « Modifier sans Consulter » impossible. « Aucun » retire
   * aussi les privilèges particuliers : un droit d'émettre un avoir sur un
   * module qu'on ne peut pas ouvrir ne veut rien dire.
   */
  const setLevel = (group, level) => {
    if (!editable) return;
    setDraft((prev) => {
      const next = new Set(prev);
      const upTo = level === 'none' ? -1 : LADDER.indexOf(level);
      LADDER.forEach((a, i) => {
        if (!group.actions.includes(a)) return;
        const p = `${group.resource}:${a}`;
        if (i <= upTo) next.add(p);
        else next.delete(p);
      });
      if (level === 'none') {
        for (const a of extrasOf(group)) next.delete(`${group.resource}:${a}`);
      }
      return next;
    });
  };

  /**
   * Un privilège particulier. L'accorder implique de pouvoir consulter le
   * module : émettre un avoir sans voir la finance serait un droit en l'air.
   */
  const toggleExtra = (group, action) => {
    if (!editable) return;
    setDraft((prev) => {
      const next = new Set(prev);
      const p = `${group.resource}:${action}`;
      if (next.has(p)) next.delete(p);
      else {
        next.add(p);
        if (group.actions.includes('read')) next.add(`${group.resource}:read`);
      }
      return next;
    });
  };

  /** Une section entière au même niveau — le geste le plus fréquent. */
  const setSectionLevel = (groups, level) => {
    if (!editable) return;
    groups.forEach((g) => setLevel(g, level));
  };

  const onSave = () =>
    save.mutate(
      { id: selectedId, permissions: [...draft] },
      {
        onSuccess: () => toast.success(`Accès enregistrés pour ${selected.label}`),
        onError: (e) => toast.error(e?.message || 'Échec de l’enregistrement'),
      }
    );

  const reset = () => selected && setDraft(new Set(selected.permissions));

  const dirty =
    selected &&
    (draft.size !== selected.permissions.length ||
      [...draft].some((p) => !selected.permissions.includes(p)));

  // Ce que ce rôle détient du catalogue. Le total, lui, est `totalPerms`.
  const accordes = isWildcard ? totalPerms : draft.size;

  /** Ce que le rôle peut faire, en une phrase — sans compter des cases. */
  const summary = () => {
    if (isWildcard) return 'Accès complet à tout le produit.';
    const ouverts = catalog.filter((g) => levelOf(g, draft) !== 'none');
    if (!ouverts.length) return "Ce rôle n'a accès à rien pour le moment.";
    const modifiables = ouverts.filter((g) => levelOf(g, draft) !== 'read').length;
    return `${ouverts.length} module${ouverts.length > 1 ? 's' : ''} accessible${ouverts.length > 1 ? 's' : ''}, dont ${modifiables} en modification.`;
  };

  return (
    <div className="space-y-5">
      {/* ================================================== l'en-tête de l'écran */}
      <Card className="overflow-hidden border-0 shadow-md">
        <div className="bg-gradient-to-br from-primary/95 to-primary p-5 text-primary-foreground">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-80">
                <ShieldCheck className="h-4 w-4" /> Rôles &amp; accès
              </p>
              <h1 className="mt-1 text-2xl font-bold leading-tight tracking-tight">
                {activeSchool || 'Établissement actuel'}
              </h1>
              <p className="mt-1.5 text-sm opacity-90">
                <strong className="text-base tabular-nums">{roles.length}</strong> rôle
                {roles.length > 1 ? 's' : ''} · <span className="tabular-nums">{catalog.length}</span> modules
                {' · '}<span className="tabular-nums">{totalPerms}</span> droits réglables
              </p>
            </div>
            {/* La portée, dans l'en-tête et pas en note : régler les accès du
                mauvais établissement ne se voit qu'une fois enregistré. */}
            <p className="max-w-xs rounded-2xl bg-white/15 px-4 py-2.5 text-xs leading-relaxed">
              Ces accès ne valent que pour cet établissement. Changez d’établissement pour en
              régler un autre.
            </p>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[260px_1fr]">
        {/* Les rôles */}
        <div className="space-y-1.5">
          {roles.map((r) => {
            const active = r.id === selectedId;
            const wild = r.permissions.includes('*');
            const ouverts = wild
              ? catalog.length
              : catalog.filter((g) => g.actions.some((a) => r.permissions.includes(`${g.resource}:${a}`))).length;
            return (
              <button
                key={r.id}
                onClick={() => setSelectedId(r.id)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition',
                  active
                    ? 'border-primary bg-primary/5 shadow-sm ring-1 ring-primary/25'
                    : 'border-transparent hover:-translate-y-0.5 hover:border-border hover:bg-card hover:shadow-sm'
                )}
              >
                <span
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl',
                    wild ? 'bg-amber-500 text-white'
                      : active ? 'bg-primary text-primary-foreground'
                        : 'bg-muted text-muted-foreground'
                  )}
                >
                  {wild ? <Crown className="h-4 w-4" /> : <ShieldCheck className="h-4 w-4" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{r.label}</span>
                  {/* Un nombre de modules se comprend ; « 47 / 109 permissions »
                      ne dit rien à personne. */}
                  <span className="block text-xs text-muted-foreground tabular-nums">
                    {wild ? 'Tout le produit' : `${ouverts} module${ouverts > 1 ? 's' : ''}`}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Les accès du rôle choisi */}
        {!selected ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-2.5 py-16 text-center">
              <ShieldCheck className="h-10 w-10 opacity-40" />
              <p className="text-base font-semibold">Aucun rôle choisi</p>
              <p className="max-w-lg text-sm text-muted-foreground">
                Les accès se règlent rôle par rôle : choisissez-en un à gauche pour voir ce qu’il
                ouvre.
              </p>
            </CardContent>
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b bg-muted/25 px-5 py-4">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={cn(
                    'flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white',
                    isWildcard ? 'bg-amber-500' : 'bg-primary'
                  )}
                >
                  {isWildcard ? <Crown className="h-5 w-5" /> : <ShieldCheck className="h-5 w-5" />}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-lg font-bold leading-tight">{selected.label}</div>
                  <div className="text-xs text-muted-foreground">{summary()}</div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {/* Deux avertissements qui expliquent l'absence de gestes plus
                    bas — sans eux, on cherche pourquoi rien ne réagit. */}
                {selected.isSystem && <Badge variant="muted">rôle système</Badge>}
                {!canWrite && <Badge variant="muted">lecture seule</Badge>}
              </div>
            </div>

            {isWildcard ? (
              <CardContent className="p-5">
                <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-500 text-white">
                    <Crown className="h-5 w-5" />
                  </span>
                  <div>
                    <span className="font-bold">Accès complet.</span> Ce rôle détient tout et ne
                    se restreint pas ici — c'est ce qui garantit qu'un établissement ne peut pas se
                    verrouiller lui-même dehors.
                  </div>
                </div>
              </CardContent>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
                  <div className="relative w-full min-w-56 max-w-xs flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      className="h-11 pl-9"
                      placeholder="Chercher un module ou un droit…"
                      value={q}
                      onChange={(e) => setQ(e.target.value)}
                    />
                  </div>
                  {/* Le compte rend l'exhaustivité vérifiable : sans lui, rien
                      ne dit que l'écran montre TOUT ce qui existe. */}
                  <p className="text-xs text-muted-foreground tabular-nums">
                    {catalog.length} modules · {totalPerms} droits ·{' '}
                    <strong className="text-foreground">{accordes}</strong> accordés à ce rôle
                  </p>
                </div>

                <CardContent className="space-y-6 p-5">
                  {grouped.map((section) => (
                    <div key={section.code}>
                      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2 border-l-4 border-primary/30 pl-3">
                        <div className="min-w-0">
                          <h3 className="flex flex-wrap items-baseline gap-2 text-sm font-bold uppercase tracking-wide">
                            {section.label}
                            <span className="text-xs font-normal normal-case tracking-normal text-muted-foreground tabular-nums">
                              {section.groups.length} module{section.groups.length > 1 ? 's' : ''}
                              {' · '}
                              {section.groups.reduce((n, g) => n + g.actions.length, 0)} droits
                            </span>
                          </h3>
                          <p className="text-xs text-muted-foreground">{section.hint}</p>
                        </div>
                        {editable && (
                          <div className="flex shrink-0 gap-1.5 text-xs">
                            <button
                              type="button"
                              onClick={() => setSectionLevel(section.groups, 'none')}
                              className="rounded-full px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              tout fermer
                            </button>
                            <span className="self-center text-border">·</span>
                            <button
                              type="button"
                              onClick={() => setSectionLevel(section.groups, 'read')}
                              className="rounded-full px-2 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                            >
                              tout en consultation
                            </button>
                          </div>
                        )}
                      </div>

                      <div className="divide-y divide-border/60 overflow-hidden rounded-2xl border border-border/60 shadow-sm">
                        {section.groups.map((group) => {
                          const level = levelOf(group, draft);
                          const extras = extrasOf(group);
                          const choices = LEVELS.filter(
                            (l) => l.code === 'none' || group.actions.includes(l.code)
                          );
                          return (
                            <div
                              key={group.resource}
                              className={cn(
                                'p-3.5 transition-colors',
                                level === 'none' ? 'bg-muted/20' : 'bg-card'
                              )}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
                                    {group.label}
                                    <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] font-normal text-muted-foreground">
                                      {group.resource}
                                    </code>
                                    {/* Le module n'existe pas encore : cocher
                                        n'ouvre aucun écran. Le dire évite
                                        d'accorder un accès qu'on croit donner. */}
                                    {group.reserved && (
                                      <Badge variant="muted">module à venir</Badge>
                                    )}
                                  </div>
                                  {level !== 'none' && (
                                    <div className="text-xs text-muted-foreground">
                                      {LEVELS.find((l) => l.code === level)?.hint}
                                    </div>
                                  )}
                                  {/* Ce que le module ouvre RÉELLEMENT. */}
                                  {(ECRANS_DE[group.resource] ?? []).length > 0 && (
                                    <div className="mt-1.5 flex flex-wrap gap-1">
                                      {ECRANS_DE[group.resource].map((e) => (
                                        <span
                                          key={e.to}
                                          className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] text-muted-foreground"
                                        >
                                          {e.label}
                                        </span>
                                      ))}
                                    </div>
                                  )}
                                </div>

                                <div className="inline-flex shrink-0 gap-0.5 rounded-xl border border-border/60 bg-muted/50 p-1">
                                  {choices.map((l) => (
                                    <button
                                      key={l.code}
                                      type="button"
                                      disabled={!editable}
                                      title={l.hint}
                                      onClick={() => setLevel(group, l.code)}
                                      className={cn(
                                        'rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                                        level === l.code
                                          ? cn(l.actif, 'shadow-sm')
                                          : 'text-muted-foreground hover:bg-background hover:text-foreground',
                                        !editable && 'cursor-not-allowed opacity-60'
                                      )}
                                    >
                                      {l.label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              {/* Les privilèges particuliers : jamais des degrés,
                                  toujours accompagnés de ce qu'ils autorisent. */}
                              {extras.length > 0 && (
                                <div className="mt-3 space-y-2 rounded-xl border border-border/60 bg-muted/40 p-3">
                                  <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
                                    Privilèges particuliers
                                  </p>
                                  {level === 'none' && (
                                    <p className="text-[11px] text-muted-foreground">
                                      Cocher un privilège ouvrira aussi la consultation du module :
                                      un droit sur un écran qu'on ne peut pas ouvrir ne veut rien
                                      dire.
                                    </p>
                                  )}
                                  {extras.map((a) => {
                                    const perm = `${group.resource}:${a}`;
                                    const on = draft.has(perm);
                                    // Le sens d'une action peut dépendre de sa
                                    // ressource : « valider » n'a rien à voir
                                    // entre un chèque et un justificatif. Le
                                    // catalogue peut donc surcharger le texte,
                                    // et c'est cette surcharge qui gagne.
                                    const meta = metaFor(group, a, actionMeta);
                                    return (
                                      <label
                                        key={a}
                                        className={cn(
                                          'flex cursor-pointer items-start gap-2.5 rounded-lg px-1.5 py-1 transition-colors',
                                          on && 'bg-background',
                                          editable && 'hover:bg-background',
                                          !editable && 'cursor-not-allowed opacity-70'
                                        )}
                                      >
                                        <input
                                          type="checkbox"
                                          checked={on}
                                          disabled={!editable}
                                          onChange={() => toggleExtra(group, a)}
                                          className="mt-0.5 h-4 w-4 shrink-0 accent-brand"
                                        />
                                        <span className="min-w-0">
                                          <span className="flex flex-wrap items-center gap-1.5">
                                            <span className="text-xs font-medium">{meta.label}</span>
                                            <code className="rounded bg-muted px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                                              {perm}
                                            </code>
                                          </span>
                                          <span className="block text-xs text-muted-foreground">
                                            {meta.hint}
                                          </span>
                                        </span>
                                      </label>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}

                  {!grouped.length && (
                    <div className="flex flex-col items-center gap-2.5 py-12 text-center">
                      <SearchX className="h-10 w-10 opacity-40" />
                      <p className="text-base font-semibold">Aucun module ne correspond à « {q} »</p>
                      <p className="max-w-lg text-sm text-muted-foreground">
                        La recherche porte sur le nom du module et sur le code du droit
                        (« finance:validate »). Videz-la pour retrouver les {catalog.length} modules.
                      </p>
                    </div>
                  )}

                  <p className="flex items-start gap-2 text-xs text-muted-foreground">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    Un niveau accorde tout ce qui est en dessous : « Modifier » comprend
                    « Consulter ». On ne peut donc pas enregistrer dans un écran qu'on n'a pas le
                    droit d'ouvrir.
                  </p>
                </CardContent>

                {/* La barre d'enregistrement COLLE en bas : sur dix-neuf modules
                    déroulés, le bouton serait sinon hors de l'écran au moment
                    exact où l'on finit de régler — et une modification non
                    enregistrée ne se voit qu'au retour, quand elle a disparu. */}
                {canWrite && (
                  <div
                    className={cn(
                      'sticky bottom-0 z-20 flex flex-wrap items-center justify-between gap-3 border-t px-5 py-3 backdrop-blur transition-colors',
                      dirty ? 'bg-amber-50/95' : 'bg-card/95'
                    )}
                  >
                    <span className="text-xs font-medium">
                      {dirty ? (
                        <span className="flex items-center gap-2 text-amber-900">
                          <span className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                          Modifications non enregistrées
                        </span>
                      ) : (
                        <span className="text-muted-foreground">Accès à jour</span>
                      )}
                    </span>
                    <div className="flex items-center gap-2">
                      {dirty && (
                        <Button variant="ghost" size="sm" onClick={reset} disabled={save.isPending}>
                          <RotateCcw className="h-4 w-4" /> Annuler
                        </Button>
                      )}
                      <Button onClick={onSave} disabled={!dirty || save.isPending}>
                        <Save className="h-4 w-4" />
                        {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
                      </Button>
                    </div>
                  </div>
                )}
              </>
            )}
          </Card>
        )}
      </div>

      {/* Volontairement en bas : c'est une note de bas de page, pas une consigne. */}
      <p className="text-xs text-muted-foreground">
        {totalPerms} droits existent au total. Ils sont regroupés ici en niveaux pour que la
        question posée reste « que peut faire cette personne ? » plutôt que « quelles cases
        cocher ? ».
      </p>
    </div>
  );
}
