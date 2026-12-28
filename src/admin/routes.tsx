import { lazy, Suspense } from 'react';
import { Navigate, Outlet, Route, Routes } from 'react-router';
import { Loading } from '../components/Loading';
import { RequireRole } from '../components/RequireRole';
import { AttendanceBoard } from './attendance/AttendanceBoard';
import { CheckInDisplayPage } from './checkin/CheckInDisplayPage';
import { AdminPostDetail } from './community/AdminPostDetail';
import { CommunityPage } from './community/CommunityPage';
import { EventsAdminPage } from './events/EventsAdminPage';
import { ExpensesPage } from './finance/ExpensesPage';
import { CatalogPage } from './finance/CatalogPage';
import { MemberDetailPage } from './finance/MemberDetailPage';
import { MembersPage } from './finance/MembersPage';
import { PaymentsPage } from './finance/PaymentsPage';
import { ReceiptPage } from './finance/ReceiptPage';
import { RenewalsPage } from './finance/RenewalsPage';
import { TrainerClientsPage } from './finance/TrainerClientsPage';
import { TrainerLoadPage } from './finance/TrainerLoadPage';
import { InquiriesPage } from './inquiries/InquiriesPage';
import { InquiryDetailPage } from './inquiries/InquiryDetailPage';
import { ModerationPage } from './moderation/ModerationPage';
import { OverviewPage } from './overview/OverviewPage';
import { RequestsPage } from './requests/RequestsPage';
import { RosterPage } from './roster/RosterPage';
import { ShiftSettingsPage } from './shift-settings/ShiftSettingsPage';
import { AppShell } from '../shell/AppShell';
import { Users } from './Users';

// Pages whose strings are in the lazily loaded `preview` namespace load with them.
const TeamPage = previewLazy(() => import('./team/TeamPage'));
const GymsPage = lazy(() => import('./gyms/GymsPage'));
const AbsencesPage = previewLazy(() => import('./absences/AbsencesPage'));
const AiCallsPage = previewLazy(() => import('./ai-calls/AiCallsPage'));
const StaffCheckInPage = previewLazy(() => import('./staffcode/StaffCheckInPage'));

// Charts and the report tables load only when the owner opens Reports.
const ReportsPage = lazy(() =>
  import('./reports/ReportsPage').then((m) => ({ default: m.ReportsPage })),
);
import { Profile } from '../pages/Profile';
import { previewLazy } from '../preview/previewLazy';
import { adminOwnerPreviewRoutes } from '../preview/adminRoutes';

/**
 * All owner/admin screens live behind this module, which the router loads with `lazy`,
 * so trainers and members never download it. Mounted at /admin/*.
 */
export function Component() {
  return (
    <Routes>
      {/* The desk kiosk: full screen, outside the app shell. */}
      <Route path="check-in-display" element={<CheckInDisplayPage />} />
      <Route
        path="staff-check-in"
        element={
          <Suspense fallback={<Loading />}>
            <StaffCheckInPage />
          </Suspense>
        }
      />
      <Route element={<AppShell />}>
        <Route path="overview" element={<OverviewPage />} />
        <Route path="roster" element={<RosterPage />} />
        <Route path="attendance" element={<AttendanceBoard />} />
        <Route path="moderation" element={<ModerationPage />} />
        <Route path="community" element={<CommunityPage />} />
        <Route path="community/posts/:id" element={<AdminPostDetail />} />
        <Route path="events" element={<EventsAdminPage />} />
        <Route path="users" element={<Users />} />
        <Route path="catalog" element={<CatalogPage />} />
        <Route path="members" element={<MembersPage />} />
        <Route path="members/:id" element={<MemberDetailPage />} />
        <Route path="renewals" element={<RenewalsPage />} />
        <Route path="payments" element={<PaymentsPage />} />
        <Route path="trainers" element={<TrainerLoadPage />} />
        <Route path="trainers/:id" element={<TrainerClientsPage />} />
        <Route path="payments/:id/receipt" element={<ReceiptPage />} />
        <Route path="inquiries" element={<InquiriesPage />} />
        <Route path="inquiries/:id" element={<InquiryDetailPage />} />
        <Route path="profile" element={<Profile />} />
        <Route
          path="team"
          element={
            <Suspense fallback={<Loading />}>
              <TeamPage />
            </Suspense>
          }
        />
        <Route
          path="absences"
          element={
            <Suspense fallback={<Loading />}>
              <AbsencesPage />
            </Suspense>
          }
        />
        <Route
          path="ai-calls"
          element={
            <Suspense fallback={<Loading />}>
              <AiCallsPage />
            </Suspense>
          }
        />
        {/* Owner only (decision 5) */}
        <Route
          element={
            <RequireRole roles={['owner']}>
              <Outlet />
            </RequireRole>
          }
        >
          <Route path="requests" element={<RequestsPage />} />
          <Route
            path="gyms"
            element={
              <Suspense fallback={<Loading />}>
                <GymsPage />
              </Suspense>
            }
          />
          <Route path="shift-settings" element={<ShiftSettingsPage />} />
          <Route path="expenses" element={<ExpensesPage />} />
          {adminOwnerPreviewRoutes()}
          <Route
            path="reports"
            element={
              <Suspense fallback={<Loading />}>
                <ReportsPage />
              </Suspense>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Route>
    </Routes>
  );
}
