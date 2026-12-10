import { Navigate, Outlet, Route, Routes } from 'react-router';
import { Placeholder } from '../components/Placeholder';
import { RequireRole } from '../components/RequireRole';
import { OverviewPage } from './overview/OverviewPage';
import { AttendanceBoard } from './attendance/AttendanceBoard';
import { RequestsPage } from './requests/RequestsPage';
import { RosterPage } from './roster/RosterPage';
import { ShiftSettingsPage } from './shift-settings/ShiftSettingsPage';
import { AppShell } from '../layouts/AppShell';
import { Users } from './Users';

/**
 * All owner/admin screens live behind this module, which the router loads with `lazy`,
 * so trainers and members never download it. Mounted at /admin/*.
 */
export function Component() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route path="overview" element={<OverviewPage />} />
        <Route path="roster" element={<RosterPage />} />
        <Route path="attendance" element={<AttendanceBoard />} />
        <Route path="moderation" element={<Placeholder titleKey="nav.moderation" />} />
        <Route path="users" element={<Users />} />
        {/* Owner only (decision 5) */}
        <Route
          element={
            <RequireRole roles={['owner']}>
              <Outlet />
            </RequireRole>
          }
        >
          <Route path="requests" element={<RequestsPage />} />
          <Route path="shift-settings" element={<ShiftSettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/admin/overview" replace />} />
      </Route>
    </Routes>
  );
}
