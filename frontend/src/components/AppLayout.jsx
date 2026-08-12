import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  Layers,
  GraduationCap,
  Users,
  Building2,
  School,
  CalendarDays,
  CalendarOff,
  UserCog,
  BookOpen,
  Layers3,
  ShieldCheck,
  ChevronDown,
  LogOut,
  Baby,
  ClipboardList,
  CalendarRange,
  ClipboardCheck,
  ListChecks,
  Clock,
  Wand2,
  FileText,
  UserCheck,
  UserPlus,
  Contact,
  RefreshCw,
  UserCircle,
  ReceiptText,
  DoorOpen,
  Bell,
  FileQuestion,
  Wallet,
  Receipt,
  Landmark,
  Banknote,
  HandCoins,
  Menu,
  X,
  Search,
  Settings,
  ArrowLeft,
  IdCard,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import GlobalSearch from '@/components/GlobalSearch';
import { useAuthStore } from '@/stores/auth.store';

// Top-level standalone links (not inside a group).
const TOP_LINKS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  // Le calendrier est une entrée de premier niveau : on le consulte tous les
  // jours, et le ranger dans Paramétrage le rendrait introuvable pour ceux qui
  // n'y vont jamais.
  { to: '/calendrier', label: 'Calendrier', icon: CalendarDays, perm: 'academicYear:read' },
];

/**
 * THE DAILY MENU — what the école does, not how it is configured.
 *
 * Configuration used to sit here too: eleven of twenty-six entries were
 * `/settings/*`, spread over four groups, so a secretary looking for
 * "Préinscriptions" scrolled past Salles, Niveaux, Rôles et Documents requis
 * every time. Those moved to SETTINGS_GROUPS below, reached by one entry pinned
 * at the bottom of the rail — the things an administrator sets once, out of the
 * way of the people working every day.
 *
 * Empty/not-yet-built groups (Communication, Suivi et rapports, Transport) are
 * intentionally omitted until they have pages. Each group is hidden entirely if
 * the user can see none of its items.
 */
const WORK_GROUPS = [
  {
    key: 'scolarite',
    label: 'Scolarité',
    icon: GraduationCap,
    items: [
      { to: '/students', label: 'Élèves', icon: Baby, perm: 'student:read' },
      { to: '/classes', label: 'Classes', icon: GraduationCap, perm: 'class:read' },
      // La vie d'une classe, dans l'ordre où on la vit : sa grille, puis
      // l'appel qu'on y fait, puis ce qu'on en retient. L'appel est le geste
      // QUOTIDIEN du produit — six fois par jour et par classe, là où la
      // finance est mensuelle.
      { to: '/emploi-du-temps', label: 'Emploi du temps', icon: CalendarRange, perm: 'teaching:read' },
      { to: '/absences', label: 'Appel', icon: ClipboardCheck, perm: 'attendance:read' },
      { to: '/absences/suivi', label: 'Suivi des absences', icon: ListChecks, perm: 'attendance:read' },
      // Le planning des évaluations vit AVEC la classe : c'est sa charge de
      // travail, et le conflit qu'on y cherche est celui de sa semaine.
      { to: '/evaluations', label: 'Évaluations', icon: ClipboardList, perm: 'evaluation:read' },
    ],
  },
  {
    key: 'inscriptions',
    label: 'Suivi des inscriptions',
    icon: ClipboardList,
    items: [
      { to: '/prospects', label: 'Prospects', icon: Contact, perms: ['enrollment:read', 'finance:read'], end: true },
      { to: '/inscriptions', label: 'Inscriptions', icon: ClipboardList, perm: 'enrollment:read' },
      // The page is the whole end-of-year board — Passe / Redouble / Départ,
      // exit documents and archiving — not just réinscriptions. Labelled as the
      // latter, the départ workflow was effectively unfindable.
      { to: '/reinscription', label: "Fin d'année & réinscriptions", icon: RefreshCw, perm: 'enrollment:write' },
      { to: '/prospects/new', label: 'Nouveau prospect', icon: UserPlus, perm: 'enrollment:write' },
      { to: '/affectation', label: 'Affectation', icon: UserCheck, perm: 'enrollment:write' },
      { to: '/class-generation', label: 'Génération des classes', icon: Wand2, perm: 'class:write' },
    ],
  },
  {
    key: 'finance',
    label: 'Gestion financière',
    icon: ReceiptText,
    items: [
      { to: '/finance/nouveau-paiement', label: 'Nouveau paiement', icon: HandCoins, perm: 'finance:write' },
      { to: '/finance/encaissements', label: 'Encaissements', icon: Wallet, perm: 'finance:read' },
      { to: '/finance/recus', label: 'Suivi financier', icon: ReceiptText, perm: 'finance:read' },
      { to: '/finance/journal', label: 'Journal des paiements', icon: Receipt, perm: 'finance:read' },
      { to: '/finance/depenses', label: 'Dépenses', icon: Banknote, perm: 'finance:read' },
      { to: '/finance/comptes-bancaires', label: 'Comptes bancaires', icon: Landmark, perm: 'bankAccount:read' },
    ],
  },
  {
    key: 'rh',
    label: 'Ressources humaines',
    icon: Users,
    items: [
      // Avant la liste générale : c'est celle qu'on ouvre le plus, et elle
      // porte les colonnes qui n'ont de sens que pour un enseignant.
      { to: '/rh/enseignants', label: "Base d'enseignants", icon: GraduationCap, perm: 'employee:read' },
      { to: '/employees', label: 'Employés', icon: Users, perm: 'employee:read' },
      // Le référentiel des métiers vit AVEC les employés, pas dans la
      // pédagogie : c'est le vocabulaire des fiches RH, et on y revient en
      // embauchant, pas en réglant l'année.
      { to: '/rh/postes', label: 'Postes & fonctions', icon: IdCard, perm: 'employee:read' },
    ],
  },
];

/**
 * PARAMÉTRAGE — set up once, then left alone.
 *
 * Everything under /settings, which is also how the rail decides to switch to
 * this menu: entering any of these paths replaces the daily groups rather than
 * stacking a ninth accordion under them. Tarification came along for that
 * reason — it lives at /settings/tarification and is configuration (grille,
 * services, remises), even though finance is who edits it.
 */
const SETTINGS_GROUPS = [
  {
    key: 'etablissement',
    label: 'Établissement',
    icon: School,
    items: [
      { to: '/settings/etablissement', label: 'Établissement', icon: School, perm: 'school:read' },
      { to: '/settings/groups', label: 'Groupes', icon: Building2, perm: 'group:read' },
      { to: '/settings/salles', label: 'Salles', icon: DoorOpen, perm: 'room:read' },
      { to: '/settings/niveaux', label: 'Niveaux', icon: Layers, perm: 'level:read' },
    ],
  },
  {
    key: 'annee-scolaire',
    label: 'Année scolaire',
    icon: CalendarDays,
    items: [
      { to: '/settings/academic-years', label: 'Années scolaires', icon: CalendarDays, perm: 'academicYear:read' },
      { to: '/settings/calendrier', label: 'Jours fériés & vacances', icon: CalendarOff, perm: 'academicYear:read' },
      { to: '/settings/planification', label: 'Planification', icon: ClipboardList, perm: 'academicYear:read' },
    ],
  },
  {
    key: 'facturation',
    label: 'Facturation',
    icon: ReceiptText,
    items: [
      { to: '/settings/tarification', label: 'Tarification', icon: ReceiptText, perm: 'finance:read' },
    ],
  },
  {
    key: 'pedagogie',
    label: 'Pédagogie',
    icon: BookOpen,
    items: [
      { to: '/settings/programmation', label: 'Programmation pédagogique', icon: ClipboardList, perm: 'teaching:read' },
      { to: '/settings/unites', label: "Unités d'enseignement", icon: Layers3, perm: 'teaching:read' },
      { to: '/settings/matieres', label: 'Matières', icon: BookOpen, perm: 'teaching:read' },
      { to: '/settings/maquette', label: 'Maquette horaire', icon: Clock, perm: 'teaching:read' },
      // Juste après la maquette, dont elle part : chaque ligne à pourvoir est
      // une unité que la maquette a déclarée.
      { to: '/settings/affectation-prof', label: 'Affectation des professeurs', icon: UserCheck, perm: 'teaching:read' },
    ],
  },
  {
    key: 'admission-config',
    label: 'Admission',
    icon: FileQuestion,
    items: [
      { to: '/settings/documents', label: 'Documents requis', icon: FileText, perm: 'enrollment:read' },
      { to: '/settings/tests', label: "Tests d'admission", icon: FileQuestion, perm: 'enrollment:read' },
    ],
  },
  {
    key: 'acces',
    label: 'Accès & Sécurité',
    icon: ShieldCheck,
    items: [
      { to: '/settings/users', label: 'Utilisateurs', icon: UserCog, perm: 'user:read' },
      { to: '/settings/roles', label: 'Rôles & Accès', icon: ShieldCheck, perm: 'role:read' },
    ],
  },
];

// Extra titles for pages not represented by a nav item (detail/sub pages).
const EXTRA_TITLES = [
  { to: '/prospects/new', label: 'Nouveau prospect' },
  { to: '/students/', label: "Fiche élève" },
  { to: '/classes/', label: 'Détail de la classe' },
  // `perm` explicite : la fiche employé porte contrats et disponibilités, et
  // une adresse sans entrée de menu n'est PAS restreinte.
  { to: '/employees/', label: 'Fiche employé', perm: 'employee:read' },
  { to: '/rh/enseignants/', label: 'Fiche enseignant', perm: 'employee:read' },
  // La feuille de notes d'une épreuve. `perm` explicite : sans entrée ici,
  // l'adresse ne serait gardée que par le serveur.
  { to: '/evaluations/', label: 'Notes de l’évaluation', perm: 'evaluation:read' },
  { to: '/profile', label: 'Mon profil' },
];

// Flatten nav items (most specific first) so the longest matching prefix wins.
/**
 * Les écrans qu'ouvre chaque permission, à plat.
 *
 * Dérivé de la table de navigation et de rien d'autre : l'écran des rôles s'en
 * sert pour dire « Matières & enseignement ouvre : Programmation, Emploi du
 * temps, Maquette… ». Recopié là-bas, il aurait menti dès le premier écran
 * ajouté ici — et personne ne s'en serait aperçu, puisqu'une liste d'écrans ne
 * casse aucun test.
 */
export const ECRANS_PAR_PERMISSION = [
  ...TOP_LINKS,
  ...WORK_GROUPS.flatMap((g) => g.items),
  ...SETTINGS_GROUPS.flatMap((g) => g.items),
]
  .filter((i) => i.perm)
  .map((i) => ({ to: i.to, label: i.label, perm: i.perm }));

const TITLE_ENTRIES = [
  ...EXTRA_TITLES,
  ...WORK_GROUPS.flatMap((g) => g.items),
  ...SETTINGS_GROUPS.flatMap((g) => g.items),
  ...TOP_LINKS,
].sort((a, b) => b.to.length - a.to.length);

/** Configuration lives under one prefix, which is what flips the rail. */
const SETTINGS_ROOT = '/settings';

/**
 * L'entrée de menu qui gouverne une adresse — la plus spécifique qui la couvre.
 *
 * `TITLE_ENTRIES` est déjà trié du chemin le plus long au plus court, ce qui
 * fait gagner `/finance/nouveau-paiement` (finance:write) sur `/finance`
 * (finance:read). Le même tri sert au titre de la page et au contrôle d'accès :
 * deux tables auraient fini par se contredire, et c'est le contrôle d'accès qui
 * aurait perdu.
 */
const entryFor = (pathname) =>
  TITLE_ENTRIES.find(
    (e) => pathname === e.to || (e.to !== '/' && pathname.startsWith(e.to))
  ) ?? null;

/**
 * Le menu cache ce qu'on n'a pas le droit de voir ; l'URL, elle, ne cachait
 * rien.
 *
 * Taper /finance/journal sans `finance:read` ouvrait bel et bien l'écran. Les
 * données ne suivaient pas — l'API répond 403, et c'est elle qui protège
 * réellement — mais l'utilisateur se retrouvait devant un écran vide ou une
 * erreur, avec l'impression d'un accès qu'il n'a pas et d'un produit cassé.
 *
 * Une adresse sans entrée de menu n'est PAS restreinte : le tableau de bord, la
 * fiche de profil, le choix d'établissement n'ont pas de garde-fou à hériter.
 * Même règle que `visibleTo` — pas de `perm`, pas de restriction.
 */
function allowedToSee(pathname, can) {
  const entry = entryFor(pathname);
  if (!entry) return true;
  return visibleTo(can)(entry);
}

/** Resolve a human page title from the current pathname. */
function pageTitle(pathname) {
  if (pathname === '/') return 'Tableau de bord';
  const hit = TITLE_ENTRIES.find(
    (e) => pathname === e.to || (e.to !== '/' && pathname.startsWith(e.to)),
  );
  return hit?.label ?? 'Accueil';
}

const linkClass = ({ isActive }) =>
  cn(
    'flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-all duration-150',
    isActive
      ? 'bg-primary text-primary-foreground shadow-sm shadow-primary/25'
      : 'text-gray-600 hover:bg-gray-100 hover:translate-x-0.5'
  );

/**
 * An item is visible when it has no perm, its `perm` is held, or any of its
 * `perms` (any-of) is held. Curried on `can` so the filters below stay pure and
 * can be memoised on it alone.
 */
const visibleTo = (can) => (i) =>
  (!i.perm || can(i.perm)) && (!i.perms || i.perms.some(can));

/**
 * Is `pathname` this nav entry, or inside it?
 *
 * Segment-aware on purpose: a plain `startsWith` made "/inscriptions" match
 * "/inscriptions-archive" and lit the wrong group.
 */
const isUnder = (pathname, to) => {
  const base = to.split('?')[0];
  if (base === '/') return pathname === '/';
  return pathname === base || pathname.startsWith(`${base}/`);
};

/** Avatar + dropdown (profile / logout) shown at the right of the top bar. */
function UserMenu({ user, onLogout }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, [open]);

  const name = user?.name ?? user?.email ?? 'Utilisateur';
  const initial = name.charAt(0).toUpperCase();
  // Le rôle de l'ÉCOLE ACTIVE, pas celui du compte. `user.role` vaut
  // « parent » par défaut à la création et n'a d'effet que pour l'admin :
  // l'afficher mettait « Parent » sous le nom d'un professeur.
  const role = useAuthStore((s) => s.roleLabel ?? s.role);

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex items-center gap-2.5 rounded-full py-1 pl-1 pr-2 transition-colors hover:bg-muted"
      >
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary text-sm font-semibold text-primary-foreground">
          {initial}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block max-w-[10rem] truncate text-sm font-semibold leading-tight text-foreground">
            {name}
          </span>
          {role && (
            <span className="block max-w-[10rem] truncate text-xs leading-tight text-muted-foreground">
              {role}
            </span>
          )}
        </span>
        <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="absolute right-0 z-20 mt-2 w-52 overflow-hidden rounded-xl border bg-card py-1 shadow-lg">
          <div className="border-b px-3 py-2">
            <p className="truncate text-sm font-medium text-foreground">{name}</p>
            {user?.email && <p className="truncate text-xs text-muted-foreground">{user.email}</p>}
          </div>
          <NavLink
            to="/profile"
            onClick={() => setOpen(false)}
            className="flex items-center gap-2 px-3 py-2 text-sm text-foreground hover:bg-muted"
          >
            <UserCircle className="h-4 w-4 text-muted-foreground" /> Mon profil
          </NavLink>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onLogout();
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-sm text-destructive hover:bg-destructive/10"
          >
            <LogOut className="h-4 w-4" /> Déconnexion
          </button>
        </div>
      )}
    </div>
  );
}

/**
 * The navigation itself, shared by the desktop rail and the mobile drawer.
 *
 * Two things make it usable that the previous version did not do:
 *   - the group holding the current page is ALWAYS open. It used to be resolved
 *     once at mount, so navigating anywhere left the active item hidden inside a
 *     collapsed group and the sidebar stopped telling you where you were;
 *   - a filter box. Thirty-odd entries behind eight accordions is a lot of
 *     opening and closing to reach one page; typing three letters lists every
 *     match across all groups, flat.
 */
function SideNav({ topLinks, groups, openGroups, onToggleGroup, pathname, onNavigate }) {
  const [query, setQuery] = useState('');

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return null;
    const hit = (label) => label.toLowerCase().includes(q);
    return [
      ...topLinks.filter((i) => hit(i.label)).map((i) => ({ ...i, group: null })),
      ...groups.flatMap((g) => g.items.filter((i) => hit(i.label)).map((i) => ({ ...i, group: g.label }))),
    ];
  }, [query, topLinks, groups]);

  return (
    <>
      <div className="px-3 pb-2 pt-1">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Aller à…"
            aria-label="Filtrer le menu"
            className="h-9 w-full rounded-lg border border-input bg-muted/40 pl-8 pr-7 text-sm outline-none transition-colors focus-visible:border-primary/40 focus-visible:bg-card"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Effacer le filtre"
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3 pt-0">
        {results ? (
          results.length === 0 ? (
            <p className="px-3 py-6 text-center text-xs text-muted-foreground">
              Aucune page ne correspond.
            </p>
          ) : (
            results.map(({ to, label, icon: Icon, end, group }) => (
              <NavLink key={to} to={to} end={end} className={linkClass} onClick={onNavigate}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {group && (
                  <span className="shrink-0 truncate text-[0.65rem] font-normal opacity-60">
                    {group}
                  </span>
                )}
              </NavLink>
            ))
          )
        ) : (
          <>
            {topLinks.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} className={linkClass} onClick={onNavigate} title={label}>
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{label}</span>
              </NavLink>
            ))}

            {groups.map(({ key, label, icon: Icon, items }) => {
              const active = items.some((i) => isUnder(pathname, i.to));
              const open = openGroups[key];
              return (
                <div key={key}>
                  <button
                    type="button"
                    onClick={() => onToggleGroup(key)}
                    aria-expanded={open}
                    className={cn(
                      'flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                      // A collapsed group holding the current page has to say so,
                      // or the sidebar goes silent about where you are.
                      active ? 'bg-primary/[0.07] text-primary' : 'text-gray-600 hover:bg-gray-100'
                    )}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0 flex-1 truncate text-left">{label}</span>
                    {active && !open && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    )}
                    <ChevronDown
                      className={cn('h-4 w-4 shrink-0 transition-transform', open && 'rotate-180')}
                    />
                  </button>

                  {/* Height animated with a 0fr→1fr grid row rather than a
                      max-height guess: the browser resolves the real height, so
                      groups of two and of seven items both glide instead of one
                      snapping and the other lurching. The rows stay mounted, so
                      the closed panel is hidden from tab order by inert-like
                      means below (pointer-events + tabIndex on the links would
                      be overkill; overflow-hidden + opacity is enough here since
                      a closed group is one keypress from being opened). */}
                  <div
                    className={cn(
                      'grid transition-[grid-template-rows,opacity] duration-200 ease-out',
                      open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    )}
                  >
                    <div className="overflow-hidden">
                      <div className="ml-3 mt-1 space-y-1 border-l border-border/60 pl-3">
                        {items.map(({ to, label: itemLabel, icon: ItemIcon, end }) => (
                          <NavLink
                            key={to}
                            to={to}
                            end={end}
                            className={linkClass}
                            onClick={onNavigate}
                            title={itemLabel}
                            tabIndex={open ? undefined : -1}
                          >
                            <ItemIcon className="h-4 w-4 shrink-0" />
                            <span className="truncate">{itemLabel}</span>
                          </NavLink>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </nav>
    </>
  );
}

/**
 * Ce qu'on voit à la place de l'écran interdit.
 *
 * Dit CE QUI MANQUE plutôt que « accès refusé » sec : l'utilisateur ne peut
 * rien y faire, mais il peut aller voir la bonne personne, et il saura quoi lui
 * demander. Un message qui n'indique pas la sortie fait revenir la même
 * question au support.
 */
function AccessDenied() {
  const navigate = useNavigate();
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-muted text-muted-foreground">
        <ShieldCheck className="h-6 w-6" />
      </span>
      <h1 className="text-lg font-semibold">Cet écran ne vous est pas ouvert</h1>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Votre rôle ne donne pas accès à cette page. Si vous en avez besoin, demandez à
        l'administration de l'ajouter à vos droits depuis Rôles &amp; accès.
      </p>
      <Button className="mt-5" variant="outline" onClick={() => navigate('/')}>
        Retour au tableau de bord
      </Button>
    </div>
  );
}

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const logout = useAuthStore((s) => s.logout);

  const title = pageTitle(location.pathname);

  // Which menu the rail is showing. Configuration replaces the daily groups
  // instead of hanging below them.
  const inSettings = isUnder(location.pathname, SETTINGS_ROOT) || location.pathname === SETTINGS_ROOT;

  // Standalone top links the user may see.
  const topLinks = useMemo(() => TOP_LINKS.filter(visibleTo(can)), [can]);

  // Groups with at least one visible item. Memoised: the auto-open effect below
  // depends on it, and a fresh array each render would re-run it every time.
  const prune = (groups, can_) =>
    groups
      .map((g) => ({ ...g, items: g.items.filter(visibleTo(can_)) }))
      .filter((g) => g.items.length > 0);
  const workGroups = useMemo(() => prune(WORK_GROUPS, can), [can]);
  const settingsGroups = useMemo(() => prune(SETTINGS_GROUPS, can), [can]);
  const visibleGroups = inSettings ? settingsGroups : workGroups;

  const [openGroups, setOpenGroups] = useState({});
  const [mobileOpen, setMobileOpen] = useState(false);

  // The group holding the current page opens itself — on first paint AND on
  // every navigation. Groups the user opened by hand stay open; this only ever
  // adds. Without it, clicking a link from the dashboard left the sidebar
  // showing everything collapsed.
  useEffect(() => {
    const key = visibleGroups.find((g) => g.items.some((i) => isUnder(location.pathname, i.to)))?.key;
    // Replaces rather than merges, so navigating also closes whatever the clerk
    // had left open — the same accordion rule as clicking a header.
    if (key) setOpenGroups((s) => (s[key] ? s : { [key]: true }));
  }, [location.pathname, visibleGroups]);

  // A drawer that survives the navigation it triggered would cover the page it
  // just opened.
  useEffect(() => setMobileOpen(false), [location.pathname]);

  /**
   * Accordion: opening a group closes the others.
   *
   * Several groups open at once pushed the rail past the fold, so reaching the
   * last one meant scrolling a menu — the thing a menu exists to avoid. Only one
   * key is ever true, which is also what lets the auto-open effect below settle
   * after a single pass.
   */
  const toggleGroup = (key) => setOpenGroups((s) => (s[key] ? {} : { [key]: true }));

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  const closeDrawer = () => setMobileOpen(false);

  const nav = (
    <>
      {inSettings && (
        <div className="px-3 pb-1 pt-1">
          <NavLink
            to="/"
            onClick={closeDrawer}
            className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100"
          >
            <ArrowLeft className="h-4 w-4 shrink-0" /> Retour à l'application
          </NavLink>
          <p className="px-3 pb-1 pt-3 text-[0.7rem] font-semibold uppercase tracking-wider text-muted-foreground">
            Paramétrage
          </p>
        </div>
      )}

      <SideNav
        topLinks={inSettings ? [] : topLinks}
        groups={visibleGroups}
        openGroups={openGroups}
        onToggleGroup={toggleGroup}
        pathname={location.pathname}
        onNavigate={closeDrawer}
      />

      {/* Pinned, so configuration is always one click away and never in the way
          of the day's work. */}
      {!inSettings && settingsGroups.length > 0 && (
        <div className="shrink-0 border-t border-border/60 p-3">
          <NavLink to={SETTINGS_ROOT} onClick={closeDrawer} className={linkClass} title="Paramétrage">
            <Settings className="h-4 w-4 shrink-0" />
            <span className="truncate">Paramétrage</span>
          </NavLink>
        </div>
      )}
    </>
  );

  return (
    <div className="h-screen overflow-hidden flex bg-background">
      {/* Desktop rail. */}
      <aside className="hidden w-64 shrink-0 flex-col overflow-hidden bg-white lg:flex">
        <NavLink to="/" className="flex h-16 shrink-0 items-center justify-center px-4" title="Tableau de bord">
          <img
            src="/logo.png"
            alt="Jean Cocteau International School"
            className="h-full max-h-12 w-auto object-contain"
          />
        </NavLink>
        {nav}
      </aside>

      {/* Mobile drawer. Below lg the rail used to keep its 256 px and squeeze the
          page against the edge, with no way to put it away. */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Fermer le menu"
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 bg-black/40 animate-fade-in"
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl animate-slide-in-left">
            <div className="flex h-16 shrink-0 items-center justify-between px-4">
              <NavLink to="/" title="Tableau de bord">
                <img src="/logo.png" alt="" className="max-h-10 w-auto object-contain" />
              </NavLink>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Fermer le menu"
                className="flex h-9 w-9 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        <header className="h-16 shrink-0 bg-white flex items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Ouvrir le menu"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>
          <div className="min-w-0 shrink-0">
            <h1 className="truncate text-xl font-bold leading-tight tracking-tight text-foreground">{title}</h1>
          </div>

          <div className="hidden flex-1 justify-center md:flex">
            <GlobalSearch />
          </div>

          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <button
              type="button"
              title="Notifications"
              className="relative flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Bell className="h-5 w-5" />
              <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-brand-coral ring-2 ring-white" />
            </button>
            <div className="mx-1 h-7 w-px bg-border" />
            <UserMenu user={user} onLogout={onLogout} />
          </div>
        </header>
        <main className="flex-1 overflow-auto bg-background rounded-tl-[2.5rem]">
          <div key={location.pathname} className="container mx-auto px-6 py-8 max-w-6xl animate-fade-up">
            {allowedToSee(location.pathname, can) ? <Outlet /> : <AccessDenied />}
          </div>
        </main>
      </div>
    </div>
  );
}
