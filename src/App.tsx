import { lazy, Suspense } from 'react';
import { BrowserRouter, Link, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/context/AuthContext';
import { SeasonProvider } from '@/context/SeasonContext';
import { PublicLayout } from '@/components/layout/PublicLayout';
import { AdminLayout } from '@/components/layout/AdminLayout';
import { AdminGuard } from '@/components/admin/AdminGuard';
import { SkeletonBlock } from '@/components/ui/LoadingSkeleton';

// Public Pages
import { HomePage } from '@/pages/public/HomePage';
import { StandingsPage } from '@/pages/public/StandingsPage';
import { LiveScoreboardPage } from '@/pages/public/LiveScoreboardPage';
import { FixturesPage } from '@/pages/public/FixturesPage';
import { MatchDetailPage } from '@/pages/public/MatchDetailPage';
import { TeamsPage } from '@/pages/public/TeamsPage';
import { TeamDetailPage } from '@/pages/public/TeamDetailPage';
import { PlayersPage } from '@/pages/public/PlayersPage';
import { GalleryPage } from '@/pages/public/GalleryPage';
import { AboutPage } from '@/pages/public/AboutPage';

// Lazy-loaded Admin Pages (keeps public bundle small and fast)
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminTeamsPage = lazy(() =>
  import('@/pages/admin/AdminTeamsPage').then((m) => ({ default: m.AdminTeamsPage }))
);
const AdminPlayersPage = lazy(() =>
  import('@/pages/admin/AdminPlayersPage').then((m) => ({ default: m.AdminPlayersPage }))
);
const AdminFixturesPage = lazy(() =>
  import('@/pages/admin/AdminFixturesPage').then((m) => ({ default: m.AdminFixturesPage }))
);
const AdminLiveControlPage = lazy(() =>
  import('@/pages/admin/AdminLiveControlPage').then((m) => ({ default: m.AdminLiveControlPage }))
);
const AdminResultsPage = lazy(() =>
  import('@/pages/admin/AdminResultsPage').then((m) => ({ default: m.AdminResultsPage }))
);
const AdminStandingsPage = lazy(() =>
  import('@/pages/admin/AdminStandingsPage').then((m) => ({ default: m.AdminStandingsPage }))
);
const AdminGalleryPage = lazy(() =>
  import('@/pages/admin/AdminGalleryPage').then((m) => ({ default: m.AdminGalleryPage }))
);
const AdminTournamentSettingsPage = lazy(() =>
  import('@/pages/admin/AdminTournamentSettingsPage').then((m) => ({
    default: m.AdminTournamentSettingsPage,
  }))
);
const AdminSettingsPage = lazy(() =>
  import('@/pages/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage }))
);

function AdminRouteLoader() {
  return (
    <div className="space-y-4">
      <SkeletonBlock className="h-12 w-64" />
      <SkeletonBlock className="h-64" />
    </div>
  );
}

function NotFoundPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 py-24 text-center space-y-4">
      <div className="font-display font-extrabold text-6xl text-[#B7F34A]">404</div>
      <h1 className="font-display font-bold text-3xl uppercase">PAGE NOT FOUND</h1>
      <p className="text-sm text-[#9CA3AF]">The requested page does not exist.</p>
      <Link to="/" className="kpl-btn-primary text-sm">
        RETURN HOME
      </Link>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SeasonProvider>
          <Routes>
            {/* Public Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/standings" element={<StandingsPage />} />
              <Route path="/live" element={<LiveScoreboardPage />} />
              <Route path="/fixtures" element={<FixturesPage />} />
              <Route path="/matches/:id" element={<MatchDetailPage />} />
              <Route path="/teams" element={<TeamsPage />} />
              <Route path="/teams/:slug" element={<TeamDetailPage />} />
              <Route path="/players" element={<PlayersPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>

            {/* Protected Admin Dashboard */}
            <Route
              path="/admin"
              element={
                <AdminGuard>
                  <AdminLayout />
                </AdminGuard>
              }
            >
              <Route
                index
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminDashboardPage />
                  </Suspense>
                }
              />
              <Route
                path="teams"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminTeamsPage />
                  </Suspense>
                }
              />
              <Route
                path="players"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminPlayersPage />
                  </Suspense>
                }
              />
              <Route
                path="fixtures"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminFixturesPage />
                  </Suspense>
                }
              />
              <Route
                path="live"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminLiveControlPage />
                  </Suspense>
                }
              />
              <Route
                path="results"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminResultsPage />
                  </Suspense>
                }
              />
              <Route
                path="standings"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminStandingsPage />
                  </Suspense>
                }
              />
              <Route
                path="gallery"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminGalleryPage />
                  </Suspense>
                }
              />
              <Route
                path="settings"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminTournamentSettingsPage />
                  </Suspense>
                }
              />
              <Route
                path="admin-settings"
                element={
                  <Suspense fallback={<AdminRouteLoader />}>
                    <AdminSettingsPage />
                  </Suspense>
                }
              />
            </Route>
          </Routes>
        </SeasonProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
