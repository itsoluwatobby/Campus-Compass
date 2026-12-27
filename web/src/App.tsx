import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router'
import { AuthActionPage } from './auth/AuthActionPage'
import { LoginPage } from './auth/LoginPage'
import { RequireRole } from './auth/RequireRole'
import { HomePage } from './features/public/HomePage'

const TenantLayout = lazy(() => import('./features/public/TenantLayout').then((m) => ({ default: m.TenantLayout })))
const TenantPage = lazy(() => import('./features/public/TenantPage').then((m) => ({ default: m.TenantPage })))
const BranchPage = lazy(() => import('./features/public/BranchPage').then((m) => ({ default: m.BranchPage })))
const BlogDetailPage = lazy(() =>
  import('./features/public/BlogDetailPage').then((m) => ({ default: m.BlogDetailPage })),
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
const BranchesPage = lazy(() =>
  import('./features/dashboard/coordinator/BranchesPage').then((m) => ({ default: m.BranchesPage })),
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

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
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
        <Route path=":branchSlug" element={<BranchPage />} />
      </Route>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/auth/action" element={<AuthActionPage />} />

      <Route
        path="/dashboard"
        element={
          <RequireRole roles={['superAdmin', 'globalCoordinator', 'branchCoordinator']}>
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
          path="branches"
          element={
            <RequireRole roles={['globalCoordinator', 'branchCoordinator']}>
              <BranchesPage />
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
            <RequireRole roles={['globalCoordinator', 'branchCoordinator']}>
              <BlogsPage />
            </RequireRole>
          }
        />
        <Route
          path="contacts"
          element={
            <RequireRole roles={['globalCoordinator', 'branchCoordinator']}>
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
