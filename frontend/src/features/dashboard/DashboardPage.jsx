import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth.store';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Tableau de bord</h1>
      <p className="text-sm text-gray-500 mb-6">
        Bienvenue{user ? `, ${user.name ?? user.email}` : ''}. Gérez la structure de l’école
        depuis le menu.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Vos accès</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 mb-3">
            Rôle : <span className="font-medium">{user?.role}</span>
          </p>
          {permissions.includes('*') ? (
            <p className="text-sm text-gray-600">Toutes les permissions (admin).</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {permissions.length === 0 && (
                <span className="text-sm text-gray-500">Aucune permission.</span>
              )}
              {permissions.map((p) => (
                <span
                  key={p}
                  className="text-xs bg-gray-100 text-gray-700 rounded px-2 py-1"
                >
                  {p}
                </span>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
