import { MotionConfig } from 'motion/react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AuthProvider } from './auth/AuthContext'
import { RequireRole, RoleRedirect } from './auth/RouteGuards'
import { ToastProvider } from './components/ui/Toast'
import { AdminBookingsPage } from './features/admin/AdminBookingsPage'
import { AdminDashboardPage } from './features/admin/AdminDashboardPage'
import { AdminHelpersPage } from './features/admin/AdminHelpersPage'
import { AdminLayout } from './features/admin/AdminLayout'
import { AdminReportsPage } from './features/admin/AdminReportsPage'
import { AdminResidentsPage } from './features/admin/AdminResidentsPage'
import { AdminSettingsPage } from './features/admin/AdminSettingsPage'
import { LoginPage } from './features/auth/LoginPage'
import { HelperActiveWorkPage } from './features/helper/HelperActiveWorkPage'
import { HelperHistoryPage } from './features/helper/HelperHistoryPage'
import { HelperHomePage } from './features/helper/HelperHomePage'
import { HelperLayout } from './features/helper/HelperLayout'
import { HelperProfilePage } from './features/helper/HelperProfilePage'
import { HelperRequestsPage } from './features/helper/HelperRequestsPage'
import { ResidentBookingsPage } from './features/resident/ResidentBookingsPage'
import { ResidentHomePage } from './features/resident/ResidentHomePage'
import { ResidentLayout } from './features/resident/ResidentLayout'
import { ResidentNotificationsPage } from './features/resident/ResidentNotificationsPage'
import { ResidentProfilePage } from './features/resident/ResidentProfilePage'
import { I18nProvider } from './i18n/I18nContext'

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <I18nProvider>
        <ToastProvider>
          <AuthProvider>
            <BrowserRouter>
              <Routes>
                <Route path="/" element={<RoleRedirect />} />
                <Route path="/login" element={<LoginPage />} />

                {/* Resident Routes */}
                <Route element={<RequireRole role="resident" />}>
                  <Route path="/resident" element={<ResidentLayout />}>
                    <Route index element={<ResidentHomePage />} />
                    <Route path="bookings" element={<ResidentBookingsPage />} />
                    <Route path="notifications" element={<ResidentNotificationsPage />} />
                    <Route path="profile" element={<ResidentProfilePage />} />
                  </Route>
                </Route>

                {/* Helper Routes */}
                <Route element={<RequireRole role="helper" />}>
                  <Route path="/helper" element={<HelperLayout />}>
                    <Route index element={<HelperHomePage />} />
                    <Route path="requests" element={<HelperRequestsPage />} />
                    <Route path="active" element={<HelperActiveWorkPage />} />
                    <Route path="history" element={<HelperHistoryPage />} />
                    <Route path="profile" element={<HelperProfilePage />} />
                  </Route>
                </Route>

                {/* Society Admin Routes */}
                <Route element={<RequireRole role="admin" />}>
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminDashboardPage />} />
                    <Route path="residents" element={<AdminResidentsPage />} />
                    <Route path="helpers" element={<AdminHelpersPage />} />
                    <Route path="bookings" element={<AdminBookingsPage />} />
                    <Route path="reports" element={<AdminReportsPage />} />
                    <Route path="settings" element={<AdminSettingsPage />} />
                  </Route>
                </Route>

                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </BrowserRouter>
          </AuthProvider>
        </ToastProvider>
      </I18nProvider>
    </MotionConfig>
  )
}

export default App
