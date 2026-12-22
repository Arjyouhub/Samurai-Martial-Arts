import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import PortalLoginPage from './pages/PortalLoginPage';
import DashboardPage from './pages/DashboardPage';
import AdmissionPage from './pages/AdmissionPage';
import StudentsPage from './pages/StudentsPage';
import StudentProfilePage from './pages/StudentProfilePage';
import AttendancePage from './pages/AttendancePage';
import FeesPage from './pages/FeesPage';
import ReportsPage from './pages/ReportsPage';
import SuperAdminPage from './pages/SuperAdminPage';
import DeveloperPage from './pages/DeveloperPage';

function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-obsidian-950 text-gold-400">
        <div className="text-center">
          <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-gold-500 border-t-transparent" />
          <p className="mt-3 text-xs uppercase tracking-widest text-zinc-400">
            Entering Samurai Dojo...
          </p>
        </div>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
}

function PrivilegedRoute({ children, roles = ['superadmin', 'developer'] }) {
  const { admin } = useAuth();
  if (!roles.includes(admin?.role)) {
    return <Navigate to={admin?.role === 'developer' ? '/developer' : '/'} replace />;
  }
  return children;
}

function AcademyHomeRoute() {
  const { admin } = useAuth();
  if (admin?.role === 'developer') {
    return <Navigate to="/developer" replace />;
  }
  return <DashboardPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#17171d',
              color: '#f4f4f5',
              border: '1px solid rgba(212, 175, 55, 0.3)',
              fontSize: '13px',
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/super-admin/login" element={<PortalLoginPage portal="superadmin" />} />
          <Route path="/dev-portal/login" element={<PortalLoginPage portal="developer" />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AcademyHomeRoute />} />
            <Route
              path="admission"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <AdmissionPage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="students"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <StudentsPage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="students/:id"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <StudentProfilePage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="attendance"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <AttendancePage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="fees"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <FeesPage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="reports"
              element={
                <PrivilegedRoute roles={['admin', 'superadmin', 'staff']}>
                  <ReportsPage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="super-admin"
              element={
                <PrivilegedRoute roles={['superadmin']}>
                  <SuperAdminPage />
                </PrivilegedRoute>
              }
            />
            <Route
              path="developer"
              element={
                <PrivilegedRoute roles={['developer']}>
                  <DeveloperPage />
                </PrivilegedRoute>
              }
            />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
