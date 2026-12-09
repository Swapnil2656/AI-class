import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { FullPageSpinner } from './components/ui/Spinner.jsx';
import { AppLayout } from './layouts/AppLayout.jsx';
import { AuthLayout } from './layouts/AuthLayout.jsx';
import { GuestRoute } from './routes/GuestRoute.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { RoleRoute } from './routes/RoleRoute.jsx';

// Pages load on demand so the first download stays small.
const LoginPage = lazy(() => import('./pages/auth/LoginPage.jsx'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage.jsx'));
const DashboardPage = lazy(() => import('./pages/dashboard/DashboardPage.jsx'));
const CompaniesPage = lazy(() => import('./pages/companies/CompaniesPage.jsx'));
const CompanyDetailsPage = lazy(() => import('./pages/companies/CompanyDetailsPage.jsx'));
const ContactsPage = lazy(() => import('./pages/contacts/ContactsPage.jsx'));
const LeadsPage = lazy(() => import('./pages/leads/LeadsPage.jsx'));
const LeadDetailsPage = lazy(() => import('./pages/leads/LeadDetailsPage.jsx'));
const CampaignsPage = lazy(() => import('./pages/campaigns/CampaignsPage.jsx'));
const CampaignDetailsPage = lazy(() => import('./pages/campaigns/CampaignDetailsPage.jsx'));
const TasksPage = lazy(() => import('./pages/tasks/TasksPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/notifications/NotificationsPage.jsx'));
const UsersPage = lazy(() => import('./pages/users/UsersPage.jsx'));
const ProfilePage = lazy(() => import('./pages/profile/ProfilePage.jsx'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.jsx'));

/** Route tree for every page in Spec §7; access per role comes from constants/navigation.js. */
export default function App() {
  return (
    <Suspense fallback={<FullPageSpinner />}>
      <Routes>
        <Route element={<GuestRoute />}>
          <Route element={<AuthLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/companies" element={<CompaniesPage />} />
            <Route path="/companies/:id" element={<CompanyDetailsPage />} />
            <Route path="/contacts" element={<ContactsPage />} />
            <Route element={<RoleRoute page="leads" />}>
              <Route path="/leads" element={<LeadsPage />} />
              <Route path="/leads/:id" element={<LeadDetailsPage />} />
            </Route>
            <Route element={<RoleRoute page="campaigns" />}>
              <Route path="/campaigns" element={<CampaignsPage />} />
              <Route path="/campaigns/:id" element={<CampaignDetailsPage />} />
            </Route>
            <Route path="/tasks" element={<TasksPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route element={<RoleRoute page="users" />}>
              <Route path="/users" element={<UsersPage />} />
            </Route>
            <Route path="/profile" element={<ProfilePage />} />
          </Route>
        </Route>

        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}
