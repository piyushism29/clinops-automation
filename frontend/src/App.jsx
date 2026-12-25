import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { ProtectedRoute } from './routes/ProtectedRoute.jsx';
import { Layout } from './components/Layout.jsx';

import { LoginPage } from './pages/LoginPage.jsx';
import { DashboardPage } from './pages/DashboardPage.jsx';
import { PatientsPage } from './pages/PatientsPage.jsx';
import { AppointmentsPage } from './pages/AppointmentsPage.jsx';
import { MedicalRecordsPage } from './pages/MedicalRecordsPage.jsx';
import { UsersPage } from './pages/UsersPage.jsx';
import { AuditLogsPage } from './pages/AuditLogsPage.jsx';
import { SettingsPage } from './pages/SettingsPage.jsx';

function ProtectedPage({ children, allowedRoles }) {
  return (
    <ProtectedRoute allowedRoles={allowedRoles}>
      <Layout>{children}</Layout>
    </ProtectedRoute>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedPage>
                  <DashboardPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/patients"
              element={
                <ProtectedPage allowedRoles={['ADMIN', 'DOCTOR', 'RECEPTIONIST']}>
                  <PatientsPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/appointments"
              element={
                <ProtectedPage allowedRoles={['ADMIN', 'DOCTOR', 'RECEPTIONIST']}>
                  <AppointmentsPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/medical-records"
              element={
                <ProtectedPage allowedRoles={['DOCTOR']}>
                  <MedicalRecordsPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/users"
              element={
                <ProtectedPage allowedRoles={['ADMIN']}>
                  <UsersPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/audit-logs"
              element={
                <ProtectedPage allowedRoles={['ADMIN']}>
                  <AuditLogsPage />
                </ProtectedPage>
              }
            />
            <Route
              path="/settings"
              element={
                <ProtectedPage allowedRoles={['ADMIN']}>
                  <SettingsPage />
                </ProtectedPage>
              }
            />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
