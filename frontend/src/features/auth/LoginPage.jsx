import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useNavigate, useLocation } from 'react-router';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useLogin, useSelectSchool } from './use-auth';
import { loginSchema } from './auth.schemas';

export default function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const login = useLogin();
  const selectSchool = useSelectSchool();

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
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-light/15 via-gray-50 to-brand-green/10 px-4">
      <div className="w-full max-w-sm bg-white rounded-lg shadow-lg p-8 border-t-4 border-brand">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-brand">Boti</h1>
          <p className="text-sm text-gray-500">School Management — sign in</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="admin@boti.test"
              {...register('email')}
            />
            {errors.email && (
              <p className="text-xs text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              {...register('password')}
            />
            {errors.password && (
              <p className="text-xs text-destructive">{errors.password.message}</p>
            )}
          </div>

          {login.isError && (
            <p className="text-sm text-destructive">
              {login.error?.status === 401
                ? 'Invalid email or password.'
                : login.error?.message || 'Login failed.'}
            </p>
          )}

          <Button type="submit" className="w-full" disabled={busy}>
            {busy ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>
      </div>
    </div>
  );
}
