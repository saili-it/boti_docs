import { Routes, Route, Navigate } from 'react-router';
import LoginPage from '@/features/auth/LoginPage';
import SelectSchoolPage from '@/features/auth/SelectSchoolPage';
import ProfilePage from '@/features/auth/ProfilePage';
import DashboardPage from '@/features/dashboard/DashboardPage';
import GroupsPage from '@/features/structure/GroupsPage';
import EtablissementPage from '@/features/structure/EtablissementPage';
import TarificationPage from '@/features/finance/TarificationPage';
import UnitesPage from '@/features/schooling/UnitesPage';
import MatieresPage from '@/features/schooling/MatieresPage';
import ProgrammationPage from '@/features/schooling/ProgrammationPage';
import MaquetteHorairePage from '@/features/schooling/MaquetteHorairePage';
import AffectationProfPage from '@/features/schooling/AffectationProfPage';
import EmploiDuTempsPage from '@/features/schooling/EmploiDuTempsPage';
import AppelPage from '@/features/schooling/AppelPage';
import EvaluationsPage from '@/features/schooling/EvaluationsPage';
import NotesEvaluationPage from '@/features/schooling/NotesEvaluationPage';
import SuiviAbsencesPage from '@/features/schooling/SuiviAbsencesPage';
import CalendrierScolairePage from '@/features/structure/CalendrierScolairePage';
import CalendrierPage from '@/features/structure/CalendrierPage';
import BankAccountsPage from '@/features/finance/BankAccountsPage';
import EncaissementsPage from '@/features/finance/EncaissementsPage';
import NouveauPaiementPage from '@/features/finance/NouveauPaiementPage';
import SuiviFinancierPage from '@/features/finance/SuiviFinancierPage';
import PaymentsJournalPage from '@/features/finance/PaymentsJournalPage';
import DepensesPage from '@/features/finance/DepensesPage';
import PlanificationPage from '@/features/structure/PlanificationPage';
import LevelsPage from '@/features/structure/LevelsPage';
import AcademicYearsPage from '@/features/structure/AcademicYearsPage';
import ClassesPage from '@/features/schooling/ClassesPage';
import ClassDetailPage from '@/features/schooling/ClassDetailPage';
import DocumentTypesPage from '@/features/structure/DocumentTypesPage';
import RoomsPage from '@/features/structure/RoomsPage';
import StudentsPage from '@/features/schooling/StudentsPage';
import StudentFormPage from '@/features/schooling/StudentFormPage';
import StudentDetailPage from '@/features/schooling/StudentDetailPage';
import PreinscriptionsPage from '@/features/schooling/PreinscriptionsPage';
import PreinscriptionDetailPage from '@/features/schooling/PreinscriptionDetailPage';
import InscriptionsPage from '@/features/schooling/InscriptionsPage';
import ProspectsPage from '@/features/schooling/ProspectsPage';
import ProspectFormPage from '@/features/schooling/ProspectFormPage';
import ProspectDetailPage from '@/features/schooling/ProspectDetailPage';
import ReinscriptionPage from '@/features/schooling/ReinscriptionPage';
import TestTemplatesPage from '@/features/schooling/TestTemplatesPage';
import PublicTestPage from '@/features/schooling/PublicTestPage';
import AffectationPage from '@/features/schooling/AffectationPage';
import ClassGenerationPage from '@/features/schooling/ClassGenerationPage';
import EmployeesPage from '@/features/hr/EmployeesPage';
import EnseignantsPage from '@/features/hr/EnseignantsPage';
import FicheEnseignantPage from '@/features/hr/FicheEnseignantPage';
import EmployeeDetailPage from '@/features/hr/EmployeeDetailPage';
import PostesPage from '@/features/hr/PostesPage';
import UsersPage from '@/features/auth/UsersPage';
import RolesPage from '@/features/auth/RolesPage';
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

      {/* Public admission test — no auth, opened via the tokenised link. */}
      <Route path="/test/:token" element={<PublicTestPage />} />

      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        {/* Operational, per-établissement pages */}
        <Route path="/" element={<DashboardPage />} />
        <Route path="/calendrier" element={<CalendrierPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/levels" element={<Navigate to="/settings/niveaux" replace />} />
        <Route path="/prospects" element={<ProspectsPage />} />
        <Route path="/prospects/new" element={<ProspectFormPage />} />
        <Route path="/prospects/:id" element={<ProspectDetailPage />} />
        <Route path="/preinscriptions" element={<PreinscriptionsPage />} />
        <Route path="/preinscriptions/:id" element={<PreinscriptionDetailPage />} />
        {/* Inscriptions are managed via the Prospect fiche (reception) → Finance.
            The standalone inscription list/fiche were removed; keep redirects so
            old links land somewhere sensible. */}
        {/* Le suivi des dossiers d'admission et ses chiffres. La CRÉATION reste
            côté prospect (le parent d'abord), d'où les deux redirections. */}
        <Route path="/inscriptions" element={<InscriptionsPage />} />
        <Route path="/inscriptions/new" element={<Navigate to="/prospects/new" replace />} />
        <Route path="/inscriptions/:id" element={<Navigate to="/prospects" replace />} />
        <Route path="/reinscription" element={<ReinscriptionPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/students/new" element={<StudentFormPage />} />
        <Route path="/students/:id" element={<StudentDetailPage />} />
        <Route path="/classes" element={<ClassesPage />} />
        <Route path="/classes/:id" element={<ClassDetailPage />} />
        <Route path="/affectation" element={<AffectationPage />} />
        <Route path="/finance/nouveau-paiement" element={<NouveauPaiementPage />} />
        <Route path="/finance/encaissements" element={<EncaissementsPage />} />
        <Route path="/finance/recus" element={<SuiviFinancierPage />} />
        <Route path="/finance/journal" element={<PaymentsJournalPage />} />
        <Route path="/finance/depenses" element={<DepensesPage />} />
        <Route path="/class-generation" element={<ClassGenerationPage />} />
        <Route path="/rh/enseignants" element={<EnseignantsPage />} />
        <Route path="/rh/enseignants/:id" element={<FicheEnseignantPage />} />
        <Route path="/employees" element={<EmployeesPage />} />
        <Route path="/employees/:id" element={<EmployeeDetailPage />} />
        <Route path="/rh/postes" element={<PostesPage />} />

        {/* Settings: org & access configuration (each a full-width page) */}
        <Route path="/settings" element={<Navigate to="/settings/groups" replace />} />
        <Route path="/settings/groups" element={<GroupsPage />} />
        <Route path="/settings/etablissement" element={<EtablissementPage />} />
        <Route path="/settings/niveaux" element={<LevelsPage />} />
        <Route path="/settings/tarification" element={<TarificationPage />} />
        <Route path="/settings/unites" element={<UnitesPage />} />
        <Route path="/settings/matieres" element={<MatieresPage />} />
        <Route path="/settings/maquette" element={<MaquetteHorairePage />} />
        <Route path="/settings/affectation-prof" element={<AffectationProfPage />} />
        <Route path="/emploi-du-temps" element={<EmploiDuTempsPage />} />
        <Route path="/absences" element={<AppelPage />} />
        <Route path="/evaluations" element={<EvaluationsPage />} />
        <Route path="/evaluations/:id" element={<NotesEvaluationPage />} />
        <Route path="/absences/suivi" element={<SuiviAbsencesPage />} />
        {/* L'écran a d'abord vécu à la racine : la redirection garde les liens
            déjà posés ailleurs dans le produit. */}
        <Route path="/affectation-prof" element={<Navigate to="/settings/affectation-prof" replace />} />
        {/* La programmation a rejoint Paramétrage › Pédagogie, et son adresse
            a suivi : c'est le préfixe `/settings` qui bascule le menu, donc la
            laisser à la racine l'aurait fait DISPARAÎTRE au moment même où l'on
            clique dessus. L'ancienne adresse redirige — des liens existent. */}
        <Route path="/settings/programmation" element={<ProgrammationPage />} />
        <Route path="/programmation" element={<Navigate to="/settings/programmation" replace />} />
        <Route path="/finance/comptes-bancaires" element={<BankAccountsPage />} />
        <Route path="/settings/documents" element={<DocumentTypesPage />} />
        <Route path="/settings/tests" element={<TestTemplatesPage />} />
        <Route path="/settings/salles" element={<RoomsPage />} />
        <Route path="/settings/academic-years" element={<AcademicYearsPage />} />
        <Route path="/settings/calendrier" element={<CalendrierScolairePage />} />
        <Route path="/settings/planification" element={<PlanificationPage />} />
        <Route path="/settings/users" element={<UsersPage />} />
        <Route path="/settings/roles" element={<RolesPage />} />

        {/* Redirect old top-level paths into Settings */}
        <Route path="/groups" element={<Navigate to="/settings/groups" replace />} />
        <Route path="/schools" element={<Navigate to="/settings/etablissement" replace />} />
        <Route path="/sites" element={<Navigate to="/settings/etablissement" replace />} />
        <Route path="/settings/schools" element={<Navigate to="/settings/etablissement" replace />} />
        <Route path="/settings/sites" element={<Navigate to="/settings/etablissement" replace />} />
        <Route path="/academic-years" element={<Navigate to="/settings/academic-years" replace />} />
        <Route path="/roles" element={<Navigate to="/settings/roles" replace />} />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default App;
