// src/App.tsx
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ThemeToggle } from './components/ThemeToggle';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AdminRoute } from './components/AdminRoute';
import { EmployerRoute } from './components/EmployerRoute';
import { TopBar } from './components/TopBar';
import { Login } from './pages/Login';
import { LandingPage } from './pages/LandingPage';
import { PublicInfoPage } from './pages/PublicInfoPage';
import { Dashboard } from './pages/Dashboard';
import { Skills } from './pages/Skills';
import { Jobs } from './pages/Jobs';
import { Applications } from './pages/Applications';
import { Profile } from './pages/Profile';
import { AdminDashboard } from './pages/AdminDashboard';
import { AdminUsers } from './pages/AdminUsers';
import { AdminApplications } from './pages/AdminApplications';
import { AdminVerifications } from './pages/AdminVerifications';
import { AdminActivity } from './pages/AdminActivity';
import { AdminAnalytics } from './pages/AdminAnalytics';
import { AdminSupportMessages } from './pages/AdminSupportMessages';
import { EmployerDashboard } from './pages/EmployerDashboard';
import { EmployerJobs } from './pages/EmployerJobs';
import { EmployerApplications } from './pages/EmployerApplications';
import { EmployerTalentSearch } from './pages/EmployerTalentSearch';
import { StudentOffers } from './pages/StudentOffers';
import { SkillDevelopment } from './pages/SkillDevelopment';
import { MyWork } from './pages/MyWork';
import { MyJob } from './pages/MyJob';
import { EmployerWorkers } from './pages/EmployerWorkers';

function HomeRedirect() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
      </div>
    );
  }

  // Not logged in → go to the public landing page
  if (!user) return <Navigate to="/welcome" replace />;

  if (user.role === 'admin') return <Navigate to="/admin" replace />;
  if (user.role === 'employer') return <Navigate to="/employer" replace />;
  
  // Default for students
  return <Dashboard />;
}

function TopBarWrapper() {
  const location = useLocation();
  // Public pages use their own layout and controls.
  if (['/privacy', '/terms', '/contact'].includes(location.pathname)) return null;
  if (location.pathname === '/login' || location.pathname === '/welcome') {
    // Public pages only get the theme toggle
    return (
      <div className="public-theme-toggle fixed top-5 right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md dark:border-slate-700 dark:bg-slate-900">
        <ThemeToggle />
      </div>
    );
  }
  return <TopBar />;
}

function App() {
  return (
    <ThemeProvider>
    <AuthProvider>
      <BrowserRouter>
        <TopBarWrapper />
        <Routes>
          {/* PUBLIC ROUTES */}
          <Route path="/welcome" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/privacy" element={<PublicInfoPage />} />
          <Route path="/terms" element={<PublicInfoPage />} />
          <Route path="/contact" element={<PublicInfoPage />} />

          {/* ROOT: Smart redirect based on auth/role */}
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <HomeRedirect />
              </ProtectedRoute>
            }
          />

          {/* STUDENT ROUTES */}
          <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/skills" element={<ProtectedRoute><Skills /></ProtectedRoute>} />
          <Route path="/development" element={<ProtectedRoute><SkillDevelopment /></ProtectedRoute>} />
          <Route path="/jobs" element={<ProtectedRoute><Jobs /></ProtectedRoute>} />
          <Route path="/applications" element={<ProtectedRoute><Applications /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/offers" element={<ProtectedRoute><StudentOffers /></ProtectedRoute>} />
          <Route path="/job" element={<ProtectedRoute><MyJob /></ProtectedRoute>} />
          <Route path="/work" element={<ProtectedRoute><MyWork /></ProtectedRoute>} />

          {/* EMPLOYER ROUTES */}
          <Route path="/employer" element={<EmployerRoute><EmployerDashboard /></EmployerRoute>} />
          <Route path="/employer/jobs" element={<EmployerRoute><EmployerJobs /></EmployerRoute>} />
          <Route path="/employer/applications" element={<EmployerRoute><EmployerApplications /></EmployerRoute>} />
          <Route path="/employer/workers" element={<EmployerRoute><EmployerWorkers /></EmployerRoute>} />
          <Route path="/employer/profile" element={<EmployerRoute><Profile /></EmployerRoute>} />
          <Route path="/employer/talent" element={<EmployerRoute><EmployerTalentSearch /></EmployerRoute>} />

          {/* ADMIN ROUTES */}
          <Route path="/admin" element={<AdminRoute><AdminDashboard /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminUsers /></AdminRoute>} />
          <Route path="/admin/applications" element={<AdminRoute><AdminApplications /></AdminRoute>} />
          <Route path="/admin/support" element={<AdminRoute><AdminSupportMessages /></AdminRoute>} />
          <Route path="/admin/verifications" element={<AdminRoute><AdminVerifications /></AdminRoute>} />
          <Route path="/admin/activity" element={<AdminRoute><AdminActivity /></AdminRoute>} />
          <Route path="/admin/analytics" element={<AdminRoute><AdminAnalytics /></AdminRoute>} />
          <Route path="/admin/profile" element={<AdminRoute><Profile /></AdminRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;