import { BrowserRouter, Routes, Route, useLocation } from 'react-router-dom';
import { lazy, Suspense, useEffect, useRef, useState, useCallback } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import LiveStreamBanner from './components/LiveStreamBanner';
import AnnouncementBar from './components/AnnouncementBar';
import LoadingSpinner from './components/LoadingSpinner';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { PostHogPageView } from './providers/PostHogProvider';
import { OrganizationProvider } from './contexts/OrganizationContext';
import { EventsProvider } from './contexts/EventsContext';

const HomePage = lazy(() => import('./pages/HomePage'));
const EventDetailPage = lazy(() => import('./pages/EventDetailPage'));
const EventGalleryPage = lazy(() => import('./pages/EventGalleryPage'));
const CalendarPage = lazy(() => import('./pages/CalendarPage'));
const WatchPage = lazy(() => import('./pages/WatchPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const RankingsPage = lazy(() => import('./pages/RankingsPage'));
const CompetitorsPage = lazy(() => import('./pages/CompetitorsPage'));
const TeamsPage = lazy(() => import('./pages/TeamsPage'));
const TermsPage = lazy(() => import('./pages/TermsPage'));
const RulesPage = lazy(() => import('./pages/RulesPage'));
const PastEventsPage = lazy(() => import('./pages/PastEventsPage'));
const ImpactPage = lazy(() => import('./pages/ImpactPage'));
const SeasonReportsPage = lazy(() => import('./pages/SeasonReportsPage'));
const SeasonReportPage = lazy(() => import('./pages/SeasonReportPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

const CompetitorProfilePage = lazy(() => import('./pages/CompetitorProfilePage'));
const AcademyPage = lazy(() => import('./pages/AcademyPage'));

// Admin — lazy-loaded so public visitors do not download the CMS bundle.
const AdminAuthBoundary = lazy(() => import('./components/auth/AdminAuthBoundary'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminHelp = lazy(() => import('./pages/admin/AdminHelp'));
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'));
const EventsAdmin = lazy(() => import('./pages/admin/EventsAdmin'));
const SponsorsAdmin = lazy(() => import('./pages/admin/SponsorsAdmin'));
const VideosAdmin = lazy(() => import('./pages/admin/VideosAdmin'));
const UsersAdmin = lazy(() => import('./pages/admin/UsersAdmin'));
const ImagesAdmin = lazy(() => import('./pages/admin/ImagesAdmin'));
const SettingsAdmin = lazy(() => import('./pages/admin/SettingsAdmin'));
const ContentAdmin = lazy(() => import('./pages/admin/ContentAdmin'));
const CompetitorsAdmin = lazy(() => import('./pages/admin/CompetitorsAdmin'));
const AcademiesAdmin = lazy(() => import('./pages/admin/AcademiesAdmin'));
const AnnouncementsAdmin = lazy(() => import('./pages/admin/AnnouncementsAdmin'));
const ImpactAdmin = lazy(() => import('./pages/admin/ImpactAdmin'));
const SeasonReportsAdmin = lazy(() => import('./pages/admin/SeasonReportsAdmin'));
const SeasonReportPreview = lazy(() => import('./pages/admin/SeasonReportPreview'));
const EventResultsAdmin = lazy(() => import('./pages/admin/EventResultsAdmin'));
const AsjjfSyncAdmin = lazy(() => import('./pages/admin/AsjjfSyncAdmin'));
const PhotosAdmin = lazy(() => import('./pages/admin/PhotosAdmin'));

function BannerLayout({ children }: { children: React.ReactNode }) {
  const bannerRef = useRef<HTMLDivElement>(null);
  const [bannerHeight, setBannerHeight] = useState(0);

  const measure = useCallback(() => {
    if (bannerRef.current) {
      setBannerHeight(bannerRef.current.offsetHeight);
    }
  }, []);

  useEffect(() => {
    measure();
    const observer = new MutationObserver(measure);
    if (bannerRef.current) {
      observer.observe(bannerRef.current, { childList: true, subtree: true, attributes: true });
    }
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [measure]);

  return (
    <div className="min-h-svh bg-navy-900 text-text-primary">
      <Header />
      <div ref={bannerRef} className="fixed top-16 left-0 right-0 z-40 flex flex-col">
        <LiveStreamBanner />
        <AnnouncementBar />
      </div>
      {bannerHeight > 0 && <div style={{ height: bannerHeight }} />}
      {children}
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }, [pathname]);
  return null;
}

function PublicRoutes() {
  const { pathname } = useLocation();
  return (
    <Suspense fallback={<LoadingSpinner />}>
      <Routes key={pathname}>
        <Route path="/" element={<HomePage />} />
        <Route path="/event" element={<EventDetailPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/rankings" element={<RankingsPage />} />
        <Route path="/competitors" element={<CompetitorsPage />} />
        <Route path="/competitors/profile" element={<CompetitorProfilePage />} />
        <Route path="/competitors/:id" element={<CompetitorProfilePage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/teams/:slug" element={<AcademyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/rules" element={<RulesPage />} />
        <Route path="/watch" element={<WatchPage />} />
        <Route path="/events/past" element={<PastEventsPage />} />
        <Route path="/impact" element={<ImpactPage />} />
        <Route path="/reports" element={<SeasonReportsPage />} />
        <Route path="/reports/:year" element={<SeasonReportPage />} />
        <Route path="/events/:slug/gallery" element={<EventGalleryPage />} />
        <Route path="/events/:slug" element={<EventDetailPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <PostHogPageView />
      <ScrollToTop />
      <Routes>
        {/* Draft report preview — admin access, public chrome */}
        <Route
          path="/admin/reports/:id/preview"
          element={
            <Suspense fallback={<LoadingSpinner />}>
              <AdminAuthBoundary>
                <ProtectedRoute requiredRole="viewer">
                  <OrganizationProvider>
                    <EventsProvider>
                      <div className="ph-no-capture min-h-svh bg-navy-900 text-text-primary">
                        <Header />
                        <main><SeasonReportPreview /></main>
                        <Footer />
                      </div>
                    </EventsProvider>
                  </OrganizationProvider>
                </ProtectedRoute>
              </AdminAuthBoundary>
            </Suspense>
          }
        />

        {/* Admin routes — no Header/Footer */}
        <Route
          path="/admin/*"
          element={
            <Suspense fallback={<LoadingSpinner />}>
              <AdminAuthBoundary>
                <ProtectedRoute requiredRole="viewer">
                  <AdminLayout />
                </ProtectedRoute>
              </AdminAuthBoundary>
            </Suspense>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="help" element={<AdminHelp />} />
          <Route path="events" element={<EventsAdmin />} />
          <Route path="asjjf" element={<AsjjfSyncAdmin />} />
          <Route path="photos" element={<PhotosAdmin />} />
          <Route path="photos/:eventId" element={<PhotosAdmin />} />
          <Route path="events/:eventId/results" element={<EventResultsAdmin />} />
          <Route path="sponsors" element={<SponsorsAdmin />} />
          <Route path="videos" element={<VideosAdmin />} />
          <Route path="competitors" element={<CompetitorsAdmin />} />
          <Route path="academies" element={<AcademiesAdmin />} />
          <Route path="images" element={<ImagesAdmin />} />
          <Route
            path="users"
            element={(
              <ProtectedRoute requiredRole="admin">
                <UsersAdmin />
              </ProtectedRoute>
            )}
          />
          <Route path="announcements" element={<AnnouncementsAdmin />} />
          <Route path="impact" element={<ImpactAdmin />} />
          <Route path="reports" element={<SeasonReportsAdmin />} />
          <Route path="content" element={<ContentAdmin />} />
          <Route
            path="settings"
            element={(
              <ProtectedRoute requiredRole="admin">
                <SettingsAdmin />
              </ProtectedRoute>
            )}
          />
        </Route>

        {/* Public routes with Header/Footer */}
        <Route
          path="*"
          element={
            <OrganizationProvider>
              <EventsProvider>
                <BannerLayout>
                  <main>
                    <PublicRoutes />
                  </main>
                  <Footer />
                </BannerLayout>
              </EventsProvider>
            </OrganizationProvider>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
