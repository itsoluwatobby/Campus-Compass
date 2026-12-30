import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AuthActionPage } from './auth/AuthActionPage'
import { LoginPage } from './auth/LoginPage'
import { RequireRole } from './auth/RequireRole'
import { HomePage } from './features/public/HomePage'

const TenantLayout = lazy(() => import('./features/public/TenantLayout').then((m) => ({ default: m.TenantLayout })))
const TenantPage = lazy(() => import('./features/public/TenantPage').then((m) => ({ default: m.TenantPage })))
const LocationPage = lazy(() => import('./features/public/LocationPage').then((m) => ({ default: m.LocationPage })))
const BlogDetailPage = lazy(() =>
  import('./features/public/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })),
)
const AboutPage = lazy(() => import('./features/public/AboutPage').then((m) => ({ default: m.AboutPage })))
const TermsPage = lazy(() => import('./features/public/TermsPage').then((m) => ({ default: m.TermsPage })))
const OnboardingPage = lazy(() =>
  import('./features/public/OnboardingPage').then((m) => ({ default: m.OnboardingPage })),
)

const DashboardLayout = lazy(() =>
  import('./features/dashboard/DashboardLayout').then((m) => ({ default: m.DashboardLayout })),
)
const DashboardHome = lazy(() =>
  import('./features/dashboard/DashboardHome').then((m) => ({ default: m.DashboardHome })),
)
const TenantsPage = lazy(() =>
  import('./features/dashboard/superAdmin/TenantsPage').then((m) => ({ default: m.TenantsPage })),
)
const OnboardingRequestsPage = lazy(() =>
  import('./features/dashboard/superAdmin/OnboardingRequestsPage').then((m) => ({ default: m.OnboardingRequestsPage })),
)
const AuditLogPage = lazy(() =>
  import('./features/dashboard/superAdmin/AuditLogPage').then((m) => ({ default: m.AuditLogPage })),
)
const LocationsPage = lazy(() =>
  import('./features/dashboard/coordinator/LocationsPage').then((m) => ({ default: m.LocationsPage })),
)
const AppConfigPage = lazy(() =>
  import('./features/dashboard/coordinator/AppConfigPage').then((m) => ({ default: m.AppConfigPage })),
)
const BlogsPage = lazy(() =>
  import('./features/dashboard/coordinator/BlogsPage').then((m) => ({ default: m.BlogsPage })),
)
const ContactsPage = lazy(() =>
  import('./features/dashboard/coordinator/ContactsPage').then((m) => ({ default: m.ContactsPage })),
)
const RolesPage = lazy(() =>
  import('./features/dashboard/coordinator/RolesPage').then((m) => ({ default: m.RolesPage })),
)
const AnalyticsPage = lazy(() =>
  import('./features/dashboard/coordinator/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
)

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route
        path="/about"
        element={
          <Suspense fallback={<PageFallback />}>
            <AboutPage />
          </Suspense>
        }
      />
      <Route
        path="/terms"
        element={
          <Suspense fallback={<PageFallback />}>
            <TermsPage />
          </Suspense>
        }
      />
      <Route
        path="/get-listed"
        element={
          <Suspense fallback={<PageFallback />}>
            <OnboardingPage />
          </Suspense>
        }
      />
      <Route
        path="/t/:tenantSlug"
        element={
          <Suspense fallback={<PageFallback />}>
            <TenantLayout />
          </Suspense>
        }
      >
        <Route index element={<TenantPage />} />
        <Route path="blog/:blogSlug" element={<BlogDetailPage />} />
        <Route path=":locationSlug" element={<LocationPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/action" element={<AuthActionPage />} />

      <Route
        path="/dashboard"
        element={
          <RequireRole roles={['superAdmin', 'globalCoordinator', 'locationCoordinator']}>
            <Suspense fallback={<DashboardFallback />}>
              <DashboardLayout />
            </Suspense>
          </RequireRole>
        }
      >
        <Route index element={<DashboardHome />} />
        <Route
          path="super-admin/tenants"
          element={
            <RequireRole roles={['superAdmin']}>
              <TenantsPage />
            </RequireRole>
          }
        />
        <Route
          path="super-admin/onboarding-requests"
          element={
            <RequireRole roles={['superAdmin']}>
              <OnboardingRequestsPage />
            </RequireRole>
          }
        />
        <Route
          path="super-admin/audit-log"
          element={
            <RequireRole roles={['superAdmin']}>
              <AuditLogPage />
            </RequireRole>
          }
        />
        <Route
          path="locations"
          element={
            <RequireRole roles={['globalCoordinator', 'locationCoordinator']}>
              <LocationsPage />
            </RequireRole>
          }
        />
        <Route
          path="app-config"
          element={
            <RequireRole roles={['globalCoordinator']}>
              <AppConfigPage />
            </RequireRole>
          }
        />
        <Route
          path="blogs"
          element={
            <RequireRole roles={['globalCoordinator', 'locationCoordinator']}>
              <BlogsPage />
            </RequireRole>
          }
        />
        <Route
          path="contacts"
          element={
            <RequireRole roles={['globalCoordinator', 'locationCoordinator']}>
              <ContactsPage />
            </RequireRole>
          }
        />
        <Route
          path="roles"
          element={
            <RequireRole roles={['globalCoordinator']}>
              <RolesPage />
            </RequireRole>
          }
        />
        <Route
          path="analytics"
          element={
            <RequireRole roles={['globalCoordinator']}>
              <AnalyticsPage />
            </RequireRole>
          }
        />
      </Route>
    </Routes>
  )
}

function DashboardFallback() {
  return <div className="p-6 text-slate-400">Loading dashboard…</div>
}

function PageFallback() {
  return <div className="p-10 text-center text-slate-400">Loading…</div>
}

export default App
