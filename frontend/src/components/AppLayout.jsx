import { useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router';
import {
  LayoutDashboard,
  Layers,
  GraduationCap,
  Users,
  Settings,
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
  RefreshCw,
  UserCircle,
  ReceiptText,
  DoorOpen,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import SchoolSwitcher from '@/features/auth/SchoolSwitcher';
import { useAuthStore } from '@/stores/auth.store';

// Top-level operational nav. Shown if the user holds the read permission.
const NAV = [
  { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
  { to: '/preinscriptions', label: 'Préinscriptions', icon: FileText, perm: 'preinscription:read' },
  { to: '/inscriptions', label: 'Inscriptions', icon: ClipboardList, perm: 'enrollment:read' },
  { to: '/reinscription', label: 'Réinscription', icon: RefreshCw, perm: 'enrollment:write' },
  { to: '/students', label: 'Élèves', icon: Baby, perm: 'student:read' },
  { to: '/classes', label: 'Classes', icon: GraduationCap, perm: 'class:read' },
  { to: '/affectation', label: 'Affectation', icon: UserCheck, perm: 'enrollment:write' },
  { to: '/class-generation', label: 'Génération des classes', icon: Wand2, perm: 'class:write' },
  { to: '/employees', label: 'Employés', icon: Users, perm: 'employee:read' },
];

// Settings is a collapsible group of sub-items.
const SETTINGS = [
  { to: '/settings/groups', label: 'Groupes', icon: Building2, perm: 'group:read' },
  { to: '/settings/etablissement', label: 'Établissement', icon: School, perm: 'school:read' },
  { to: '/settings/salles', label: 'Salles', icon: DoorOpen, perm: 'room:read' },
  { to: '/settings/niveaux', label: 'Niveaux', icon: Layers, perm: 'level:read' },
  { to: '/settings/tarification', label: 'Tarification', icon: ReceiptText, perm: 'finance:read' },
  { to: '/settings/documents', label: 'Documents requis', icon: FileText, perm: 'enrollment:read' },
  { to: '/settings/academic-years', label: 'Années scolaires', icon: CalendarDays, perm: 'academicYear:read' },
  { to: '/settings/planification', label: 'Planification', icon: ClipboardList, perm: 'academicYear:read' },
  { to: '/settings/users', label: 'Utilisateurs', icon: UserCog, perm: 'user:read' },
  { to: '/settings/roles', label: 'Rôles & Accès', icon: ShieldCheck, perm: 'role:read' },
];

const linkClass = ({ isActive }) =>
  cn(
    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
    isActive ? 'bg-primary text-primary-foreground' : 'text-gray-600 hover:bg-gray-100'
  );

export default function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((s) => s.user);
  const can = useAuthStore((s) => s.can);
  const logout = useAuthStore((s) => s.logout);

  const items = NAV.filter((i) => !i.perm || can(i.perm));
  const settingsItems = SETTINGS.filter((i) => !i.perm || can(i.perm));

  // Auto-open the Settings group when on a settings route.
  const onSettings = location.pathname.startsWith('/settings');
  const [settingsOpen, setSettingsOpen] = useState(onSettings);

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-gray-50">
      <aside className="w-60 shrink-0 border-r bg-white flex flex-col">
        <div className="h-14 flex items-center px-5 border-b">
          <span className="text-lg font-bold text-brand">SMAB</span>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} className={linkClass}>
              <Icon className="h-4 w-4" />
              {label}
            </NavLink>
          ))}

          {settingsItems.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setSettingsOpen((o) => !o)}
                className={cn(
                  'w-full flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  onSettings ? 'text-gray-900' : 'text-gray-600 hover:bg-gray-100'
                )}
              >
                <Settings className="h-4 w-4" />
                Paramètres
                <ChevronDown
                  className={cn(
                    'h-4 w-4 ml-auto transition-transform',
                    settingsOpen ? 'rotate-180' : ''
                  )}
                />
              </button>

              {settingsOpen && (
                <div className="mt-1 ml-3 space-y-1 border-l pl-2">
                  {settingsItems.map(({ to, label, icon: Icon }) => (
                    <NavLink key={to} to={to} className={linkClass}>
                      <Icon className="h-4 w-4" />
                      {label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          )}
        </nav>

        <div className="border-t p-3 space-y-2">
          <NavLink to="/profile" className={linkClass}>
            <UserCircle className="h-4 w-4" />
            <span className="truncate">
              {user?.name ?? user?.email ?? 'Profil'}
            </span>
          </NavLink>
          <Button variant="outline" size="sm" className="w-full" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Déconnexion
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col overflow-hidden">
        <header className="h-14 shrink-0 border-b bg-white flex items-center justify-between px-6">
          <SchoolSwitcher />
        </header>
        <main className="flex-1 overflow-auto">
          <div className="container mx-auto px-6 py-8 max-w-6xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
