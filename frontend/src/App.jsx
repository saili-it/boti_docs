import { Routes, Route, Navigate } from 'react-router';
import LoginPage from '@/features/auth/LoginPage';
import SelectSchoolPage from '@/features/auth/SelectSchoolPage';
import DashboardPage from '@/features/dashboard/DashboardPage';
import GroupsPage from '@/features/structure/GroupsPage';
import SchoolsPage from '@/features/structure/SchoolsPage';
import SitesPage from '@/features/structure/SitesPage';
import LevelsPage from '@/features/structure/LevelsPage';
import AcademicYearsPage from '@/features/structure/AcademicYearsPage';
import ClassesPage from '@/features/structure/ClassesPage';
import EmployeesPage from '@/features/people/EmployeesPage';
import UsersPage from '@/features/settings/UsersPage';
import RolesPage from '@/features/settings/RolesPage';
import AppLayout from '@/components/AppLayout';
import ProtectedRoute from '@/components/ProtectedRoute';
import { useAuthStore } from '@/stores/auth.store';
import './App.css';

/** Needs a token, but no active école yet (the école-selection step). */
function RequireToken({ children }) {
  const token = useAuthStore((s) => s.token);
  return token ? children : <Navigate to="/login" replace />;
}

function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/select-school" element={<RequireToken><SelectSchoolPage /></RequireToken>} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        {/* Operational, per-établissement pages */}
        <Route path="/" element={<DashboardPage />} />
        <Route path="/levels" element={<LevelsPage />} />
        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/employees" element={<EmployeesPage />} />

        {/* Settings: org & access configuration (each a full-width page) */}
        <Route path="/settings" element={<Navigate to="/settings/groups" replace />} />
        <Route path="/settings/groups" element={<GroupsPage />} />
        <Route path="/settings/schools" element={<SchoolsPage />} />
        <Route path="/settings/sites" element={<SitesPage />} />
        <Route path="/settings/academic-years" element={<AcademicYearsPage />} />
        <Route path="/settings/users" element={<UsersPage />} />
        <Route path="/settings/roles" element={<RolesPage />} />

        {/* Redirect old top-level paths into Settings */}
        <Route path="/groups" element={<Navigate to="/settings/groups" replace />} />
        <Route path="/schools" element={<Navigate to="/settings/schools" replace />} />
        <Route path="/sites" element={<Navigate to="/settings/sites" replace />} />
        <Route path="/academic-years" element={<Navigate to="/settings/academic-years" replace />} />
        <Route path="/roles" element={<Navigate to="/settings/roles" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
