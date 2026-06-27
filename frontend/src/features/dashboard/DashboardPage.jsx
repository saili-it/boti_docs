import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { useAuthStore } from '@/stores/auth.store';

export default function DashboardPage() {
  const user = useAuthStore((s) => s.user);
  const permissions = useAuthStore((s) => s.permissions);

  return (
    <div>
      <h1 className="text-2xl font-bold text-gray-900 mb-1">Dashboard</h1>
      <p className="text-sm text-gray-500 mb-6">
        Welcome{user ? `, ${user.name ?? user.email}` : ''}. Manage the school structure
        from the sidebar.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Your access</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-gray-600 mb-3">
            Role: <span className="font-medium">{user?.role}</span>
          </p>
          {permissions.includes('*') ? (
            <p className="text-sm text-gray-600">All permissions (admin).</p>
          ) : (
            <div className="flex flex-wrap gap-2">
              {permissions.length === 0 && (
                <span className="text-sm text-gray-500">No permissions.</span>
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
