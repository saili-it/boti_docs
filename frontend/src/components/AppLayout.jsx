import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  Layers,
  GraduationCap,
  Users,
  Building2,
  School,
  CalendarDays,
  UserCog,
  ShieldCheck,
  ChevronDown,
  LogOut,
  Baby,
  ClipboardList,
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
} from 'lucide-react';
import { cn } from '@/lib/utils';
import GlobalSearch from '@/components/GlobalSearch';
import { useAuthStore } from '@/stores/auth.store';

// Top-level standalone links (not inside a group).
const TOP_LINKS = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
];

// Collapsible groups, in display order. Empty/not-yet-built groups
// (Communication, Suivi et rapports, Transport) are intentionally omitted until
// they have pages. Each group is hidden entirely if the user can see none of
// its items.
const GROUPS = [
  {
    key: 'scolarite',
    label: 'Scolarité',
    icon: GraduationCap,
    items: [
      { to: '/students', label: 'Élèves', icon: Baby, perm: 'student:read' },
      { to: '/classes', label: 'Classes', icon: GraduationCap, perm: 'class:read' },
    ],
  },
  {
    key: 'inscriptions',
    label: 'Suivi des inscriptions',
    icon: ClipboardList,
    items: [
      { to: '/prospects', label: 'Prospects', icon: Contact, perms: ['enrollment:read', 'finance:read'], end: true },
      { to: '/inscriptions', label: 'Inscriptions', icon: ClipboardList, perm: 'enrollment:read' },
      { to: '/preinscriptions', label: 'Préinscriptions', icon: FileText, perm: 'preinscription:read' },
      { to: '/reinscription', label: 'Demandes de réinscription', icon: RefreshCw, perm: 'enrollment:write' },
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
      { to: '/finance/journal', label: 'Journal des paiements', icon: Receipt, perm: 'finance:read' },
      { to: '/finance/depenses', label: 'Dépenses', icon: Banknote, perm: 'finance:read' },
      { to: '/settings/tarification', label: 'Tarification', icon: ReceiptText, perm: 'finance:read' },
      { to: '/finance/comptes-bancaires', label: 'Comptes bancaires', icon: Landmark, perm: 'bankAccount:read' },
    ],
  },
  {
    key: 'rh',
    label: 'Ressources humaines',
    icon: Users,
    items: [
      { to: '/employees', label: 'Employés', icon: Users, perm: 'employee:read' },
    ],
  },
  {
    key: 'etablissement',
    label: 'Établissement',
    icon: School,
    items: [
      { to: '/settings/groups', label: 'Groupes', icon: Building2, perm: 'group:read' },
      { to: '/settings/etablissement', label: 'Établissement', icon: School, perm: 'school:read' },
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
      { to: '/settings/planification', label: 'Planification', icon: ClipboardList, perm: 'academicYear:read' },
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
  { to: '/profile', label: 'Mon profil' },
];

// Flatten nav items (most specific first) so the longest matching prefix wins.
const TITLE_ENTRIES = [
  ...EXTRA_TITLES,
  ...GROUPS.flatMap((g) => g.items),
  ...TOP_LINKS,
].sort((a, b) => b.to.length - a.to.length);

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
  const role = user?.role;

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
            <span className="block max-w-[10rem] truncate text-xs capitalize leading-tight text-muted-foreground">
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

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const logout = useAuthStore((s) => s.logout);

  const title = pageTitle(location.pathname);

  // An item is visible when it has no perm, its `perm` is held, or any of its
  // `perms` (any-of) is held.
  const itemVisible = (i) => (!i.perm || can(i.perm)) && (!i.perms || i.perms.some(can));

  // Standalone top links the user may see.
  const topLinks = TOP_LINKS.filter(itemVisible);

  // Groups with at least one visible item.
  const visibleGroups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter(itemVisible),
  })).filter((g) => g.items.length > 0);

  // Open the group that contains the current route by default.
  const [openGroups, setOpenGroups] = useState(() => {
    const init = {};
    for (const g of visibleGroups) {
      init[g.key] = g.items.some((i) => location.pathname.startsWith(i.to) && i.to !== '/');
    }
    return init;
  });
  const toggleGroup = (key) => setOpenGroups((s) => ({ ...s, [key]: !s[key] }));

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="h-screen overflow-hidden flex bg-background">
      <aside className="w-64 shrink-0 bg-white flex flex-col overflow-hidden">
        <NavLink to="/" className="flex h-16 items-center justify-center px-4" title="Tableau de bord">
          <img
            src="/logo.png"
            alt="Jean Cocteau International School"
            className="h-full max-h-12 w-auto object-contain"
          />
        </NavLink>

        <nav className="flex-1 overflow-y-auto p-3 space-y-1">
          {topLinks.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass} title={label}>
              <Icon className="h-4 w-4 shrink-0" />
              <span className="truncate">{label}</span>
            </NavLink>
          ))}

          {visibleGroups.map(({ key, label, icon: Icon, items }) => {
            const active = items.some((i) => location.pathname.startsWith(i.to.split('?')[0]) && i.to !== '/');
            const open = openGroups[key];
            return (
              <div key={key}>
                <button
                  type="button"
                  onClick={() => toggleGroup(key)}
                  className={cn(
                    'w-full flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    active ? 'text-gray-900' : 'text-gray-600 hover:bg-gray-100'
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{label}</span>
                  <ChevronDown className={cn('h-4 w-4 ml-auto shrink-0 transition-transform', open ? 'rotate-180' : '')} />
                </button>

                {open && (
                  <div className="mt-1 ml-3 space-y-1 border-l border-border/60 pl-3 animate-fade-up">
                    {items.map(({ to, label: itemLabel, icon: ItemIcon, end }) => (
                      <NavLink key={to} to={to} end={end} className={linkClass} title={itemLabel}>
                        <ItemIcon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{itemLabel}</span>
                      </NavLink>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

      </aside>

      <div className="flex-1 flex flex-col overflow-hidden bg-white">
        <header className="h-16 shrink-0 bg-white flex items-center gap-4 px-6">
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
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
