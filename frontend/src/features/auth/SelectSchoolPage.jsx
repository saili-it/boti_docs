import { useNavigate } from 'react-router';
import { Building2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useAuthStore } from '@/stores/auth.store';
import { useSelectSchool } from './use-auth';

/** After login, pick which établissement to work in. */
export default function SelectSchoolPage() {
  const navigate = useNavigate();
  const memberships = useAuthStore((s) => s.memberships);
  const isPlatformAdmin = useAuthStore((s) => s.isAdminLike);
  const logout = useAuthStore((s) => s.logout);
  const select = useSelectSchool();

  const choose = (schoolId) => {
    select.mutate(schoolId, { onSuccess: () => navigate('/', { replace: true }) });
  };

  const onLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-brand-light/15 via-gray-50 to-brand-green/10 px-4">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <h1 className="text-2xl font-bold text-gray-900">Choose an établissement</h1>
          <p className="text-sm text-gray-500">
            Select which school you want to work in.
          </p>
        </div>

        {memberships.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-sm text-gray-500">
              {isPlatformAdmin() ? (
                <div className="space-y-3">
                  <p>No établissement exists yet.</p>
                  <Button onClick={() => navigate('/settings/etablissement', { replace: true })}>
                    <Building2 className="h-4 w-4" /> Create the first établissement
                  </Button>
                </div>
              ) : (
                <>
                  You don’t have access to any établissement yet. Ask an administrator
                  to add you.
                </>
              )}
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {memberships.map((m) => (
              <button
                key={m.schoolId}
                onClick={() => choose(m.schoolId)}
                disabled={select.isPending}
                className="w-full text-left rounded-lg border bg-white p-4 hover:bg-gray-50 transition-colors disabled:opacity-50 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-md bg-primary/10 p-2">
                    <Building2 className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <div className="font-medium text-gray-900">
                      {m.school?.name ?? m.schoolId}
                    </div>
                    <div className="text-xs text-gray-500">Role here</div>
                  </div>
                </div>
                <Badge variant="secondary">{m.role}</Badge>
              </button>
            ))}
          </div>
        )}

        {select.isError && (
          <p className="mt-4 text-sm text-destructive text-center">
            {select.error?.message || 'Could not select établissement.'}
          </p>
        )}

        <div className="mt-6 text-center">
          <Button variant="ghost" size="sm" onClick={onLogout}>
            <LogOut className="h-4 w-4" /> Sign out
          </Button>
        </div>
      </div>
    </div>
  );
}
