import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useLocation } from 'react-router';
import { Eye, EyeOff, AlertCircle, LogIn, GraduationCap, Wallet, ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { APP_NAME } from '@/lib/branding';
import { useLogin, useSelectSchool } from './use-auth';
import { loginSchema } from './auth.schemas';

/** What the product actually does — three lines, not a slogan. */
const HIGHLIGHTS = [
  { icon: ClipboardList, title: 'Inscriptions', text: 'Prospects, dossiers, tests et affectation.' },
  { icon: Wallet, title: 'Encaissements', text: "Factures, échéanciers et reçus." },
  { icon: GraduationCap, title: 'Scolarité', text: 'Élèves, classes et années scolaires.' },
];

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const selectSchool = useSelectSchool();
  const [showPassword, setShowPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(loginSchema) });

  const from = location.state?.from?.pathname || '/';

  const onSubmit = (values) => {
    login.mutate(values, {
      onSuccess: async ({ user, memberships }) => {
        const isAdmin = user?.role === 'admin';
        if (memberships.length === 1) {
          // Single école — select it automatically and go straight in.
          await selectSchool.mutateAsync(memberships[0].schoolId);
          navigate(from, { replace: true });
        } else if (memberships.length === 0 && isAdmin) {
          // Admin with no école yet — go straight in to manage the group
          // (e.g. create the first établissement in Paramétrage).
          navigate('/settings/etablissement', { replace: true });
        } else {
          // 0 écoles (non-admin) or multiple — show the picker.
          navigate('/select-school', { replace: true });
        }
      },
    });
  };

  const busy = login.isPending || selectSchool.isPending;

  return (
    <div className="flex min-h-screen bg-background">
      {/* Brand side. Built entirely in CSS — the only image the app ships is the
          logo, and it belongs on the white side where it stays legible. */}
      <div className="relative hidden w-1/2 overflow-hidden bg-gradient-to-br from-brand-dark via-brand to-brand-cyan lg:flex lg:flex-col">
        {/* Soft colour blooms, then a dot grid over them for texture. */}
        <div className="pointer-events-none absolute -left-24 -top-24 h-96 w-96 rounded-full bg-brand-light/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 -right-16 h-[28rem] w-[28rem] rounded-full bg-brand-green/25 blur-3xl" />
        <div className="pointer-events-none absolute right-1/4 top-1/3 h-64 w-64 rounded-full bg-brand-yellow/20 blur-3xl" />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.18]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255,255,255,0.9) 1px, transparent 1px)',
            backgroundSize: '22px 22px',
          }}
        />

        <div className="relative flex flex-1 flex-col justify-between p-12 text-white">
          <span className="text-sm font-semibold uppercase tracking-[0.2em] text-white/70">
            Jean Cocteau
          </span>

          <div className="max-w-md">
            <h2 className="text-4xl font-bold leading-tight tracking-tight">
              La gestion de l'école,
              <br />
              d'un seul endroit.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-white/80">
              De la première visite d'un parent au reçu signé — inscriptions, scolarité et
              finances suivent le même dossier.
            </p>

            <ul className="mt-10 space-y-5">
              {HIGHLIGHTS.map(({ icon: Icon, title, text }) => (
                <li key={title} className="flex items-start gap-3.5">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 ring-1 ring-inset ring-white/20 backdrop-blur-sm">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span>
                    <span className="block font-semibold">{title}</span>
                    <span className="block text-sm text-white/70">{text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <p className="text-xs text-white/50">
            © {new Date().getFullYear()} {APP_NAME}
          </p>
        </div>
      </div>

      {/* Form side. */}
      <div className="flex w-full flex-col items-center justify-center px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-sm">
          <div className="mb-8 text-center">
            <img
              src="/logo.png"
              alt="Jean Cocteau International School"
              className="mx-auto mb-6 w-40 object-contain"
            />
            <h1 className="text-2xl font-bold tracking-tight text-foreground">Bienvenue</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Connectez-vous pour accéder à votre établissement.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="vous@ecole.ma"
                aria-invalid={Boolean(errors.email)}
                className={cn(errors.email && 'border-destructive focus-visible:ring-destructive/30')}
                {...register('email')}
              />
              {errors.email && <p className="text-xs text-destructive">{errors.email.message}</p>}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password">Mot de passe</Label>
              <div className="relative">
                <Input
                  id="password"
                  // Typing a password blind is the commonest reason a login
                  // fails twice before it works.
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={Boolean(errors.password)}
                  className={cn(
                    'pr-10',
                    errors.password && 'border-destructive focus-visible:ring-destructive/30'
                  )}
                  {...register('password')}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && (
                <p className="text-xs text-destructive">{errors.password.message}</p>
              )}
            </div>

            {login.isError && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {login.error?.status === 401
                    ? 'Email ou mot de passe invalide.'
                    : login.error?.message || 'Échec de la connexion.'}
                </span>
              </div>
            )}

            <Button type="submit" size="lg" className="w-full" disabled={busy}>
              {busy ? (
                <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Connexion…
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4" /> Se connecter
                </>
              )}
            </Button>
          </form>

          <p className="mt-8 text-center text-xs text-muted-foreground lg:hidden">
            © {new Date().getFullYear()} {APP_NAME}
          </p>
        </div>
      </div>
    </div>
  );
}
