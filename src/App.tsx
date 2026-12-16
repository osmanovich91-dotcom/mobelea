import { lazy, type ReactNode } from 'react';
import { createBrowserRouter, createHashRouter, Outlet, RouterProvider } from 'react-router-dom';
import { I18nProvider } from './contexts/I18nContext';
import { ToastProvider } from './contexts/ToastContext';
import { AuthProvider } from './contexts/AuthContext';
import { ReferenceDataProvider } from './contexts/ReferenceDataContext';
import { FavoritesProvider } from './contexts/FavoritesContext';
import { CountsProvider } from './contexts/CountsContext';
import { isSupabaseConfigured } from './lib/supabase';
import MainLayout from './layouts/MainLayout';
import RequireAuth from './components/RequireAuth';
import RouteError from './components/RouteError';
import Home from './pages/Home';
import NotFound from './pages/NotFound';

// Route-level code splitting: everything except the home page loads on demand.
const Search = lazy(() => import('./pages/Search'));
const Categories = lazy(() => import('./pages/Categories'));
const AdDetail = lazy(() => import('./pages/AdDetail'));
const SellerProfile = lazy(() => import('./pages/SellerProfile'));
const StorePage = lazy(() => import('./pages/StorePage'));
const Stores = lazy(() => import('./pages/Stores'));
const StaticPage = lazy(() => import('./pages/StaticPage'));

const Login = lazy(() => import('./pages/auth/Login'));
const Register = lazy(() => import('./pages/auth/Register'));
const VerifyPhone = lazy(() => import('./pages/auth/VerifyPhone'));
const ForgotPassword = lazy(() => import('./pages/auth/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/auth/ResetPassword'));

const AccountLayout = lazy(() => import('./layouts/AccountLayout'));
const Overview = lazy(() => import('./pages/account/Overview'));
const Profile = lazy(() => import('./pages/account/Profile'));
const MyAds = lazy(() => import('./pages/account/MyAds'));
const AdForm = lazy(() => import('./pages/account/AdForm'));
const Favorites = lazy(() => import('./pages/account/Favorites'));
const Messages = lazy(() => import('./pages/account/Messages'));
const MyStore = lazy(() => import('./pages/account/MyStore'));
const Notifications = lazy(() => import('./pages/account/Notifications'));
const Settings = lazy(() => import('./pages/account/Settings'));

const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminAds = lazy(() => import('./pages/admin/AdminAds'));
const AdminUsers = lazy(() => import('./pages/admin/AdminUsers'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports'));
const AdminReviews = lazy(() => import('./pages/admin/AdminReviews'));
const AdminStores = lazy(() => import('./pages/admin/AdminStores'));
const AdminCategories = lazy(() => import('./pages/admin/AdminReference').then((m) => ({ default: m.AdminCategories })));
const AdminLocations = lazy(() => import('./pages/admin/AdminReference').then((m) => ({ default: m.AdminLocations })));
const AdminContent = lazy(() => import('./pages/admin/AdminContent'));
const AdminAudit = lazy(() => import('./pages/admin/AdminAudit'));

/** Providers live inside the router so they can use navigation hooks. */
function Root() {
  return (
    <I18nProvider>
      <ToastProvider>
        <AuthProvider>
          <ReferenceDataProvider>
            <FavoritesProvider>
              <CountsProvider>
                <Outlet />
              </CountsProvider>
            </FavoritesProvider>
          </ReferenceDataProvider>
        </AuthProvider>
      </ToastProvider>
    </I18nProvider>
  );
}

const authed = (el: ReactNode) => <RequireAuth>{el}</RequireAuth>;
const verified = (el: ReactNode) => <RequireAuth verified>{el}</RequireAuth>;
const admin = (el: ReactNode) => <RequireAuth staff admin>{el}</RequireAuth>;

// The single-file build (npm run build:single) opens from disk, where only hash URLs work.
const createRouter = import.meta.env.VITE_HASH_ROUTER === 'true' ? createHashRouter : createBrowserRouter;

const router = createRouter([
  {
    element: <Root />,
    errorElement: <RouteError />,
    children: [
      {
        element: <MainLayout />,
        children: [
          { index: true, element: <Home /> },
          { path: 'search', element: <Search /> },
          { path: 'category/:slug', element: <Search /> },
          { path: 'categories', element: <Categories /> },
          { path: 'ad/:id/:slug?', element: <AdDetail /> },
          { path: 'seller/:id', element: <SellerProfile /> },
          { path: 'stores', element: <Stores /> },
          { path: 'store/:slug', element: <StorePage /> },
          { path: 'page/:page', element: <StaticPage /> },

          { path: 'login', element: <Login /> },
          { path: 'register', element: <Register /> },
          { path: 'verify-phone', element: <VerifyPhone /> },
          { path: 'forgot-password', element: <ForgotPassword /> },
          { path: 'reset-password', element: <ResetPassword /> },

          { path: 'sell', element: verified(<AdForm />) },
          {
            path: 'account',
            element: authed(<AccountLayout />),
            children: [
              { index: true, element: <Overview /> },
              { path: 'profile', element: <Profile /> },
              { path: 'ads', element: <MyAds /> },
              { path: 'ads/:id/edit', element: verified(<AdForm />) },
              { path: 'favorites', element: <Favorites /> },
              { path: 'messages', element: <Messages /> },
              { path: 'messages/:id', element: <Messages /> },
              { path: 'store', element: <MyStore /> },
              { path: 'notifications', element: <Notifications /> },
              { path: 'settings', element: <Settings /> },
            ],
          },
          {
            path: 'admin',
            element: <RequireAuth staff><AdminLayout /></RequireAuth>,
            children: [
              { index: true, element: <Dashboard /> },
              { path: 'ads', element: <AdminAds /> },
              { path: 'reports', element: <AdminReports /> },
              { path: 'reviews', element: <AdminReviews /> },
              { path: 'users', element: admin(<AdminUsers />) },
              { path: 'stores', element: admin(<AdminStores />) },
              { path: 'categories', element: admin(<AdminCategories />) },
              { path: 'locations', element: admin(<AdminLocations />) },
              { path: 'content', element: admin(<AdminContent />) },
              { path: 'audit', element: admin(<AdminAudit />) },
            ],
          },
          { path: '*', element: <NotFound /> },
        ],
      },
    ],
  },
]);

function ConfigError() {
  return (
    <div style={{ padding: 40, fontFamily: 'system-ui', maxWidth: 640, margin: '0 auto' }}>
      <h1>Mobelea is not configured</h1>
      <p>Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> (see <code>.env.example</code>) and restart the dev server.</p>
    </div>
  );
}

export default function App() {
  return isSupabaseConfigured ? <RouterProvider router={router} /> : <ConfigError />;
}
