import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { BarChart3, Flag, FileText, History, LayoutGrid, Map, Megaphone, Star, Store, Users } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { LoadingBlock } from '../components/Feedback';
import Seo from '../components/Seo';

export default function AdminLayout() {
  const { t } = useI18n();
  const { isAdmin } = useAuth();
  return (
    <div className="container dash admin-shell">
      <Seo title={t('admin.title')} noindex />
      <nav className="dash-nav" aria-label={t('admin.title')}>
        <NavLink to="/admin" end><BarChart3 size={18} /> {t('admin.dashboard')}</NavLink>
        <NavLink to="/admin/ads"><Megaphone size={18} /> {t('admin.ads')}</NavLink>
        <NavLink to="/admin/reports"><Flag size={18} /> {t('admin.reports')}</NavLink>
        <NavLink to="/admin/reviews"><Star size={18} /> {t('admin.reviews')}</NavLink>
        {isAdmin && (
          <>
            <NavLink to="/admin/users"><Users size={18} /> {t('admin.users')}</NavLink>
            <NavLink to="/admin/stores"><Store size={18} /> {t('admin.stores')}</NavLink>
            <NavLink to="/admin/categories"><LayoutGrid size={18} /> {t('admin.categories')}</NavLink>
            <NavLink to="/admin/locations"><Map size={18} /> {t('admin.locations')}</NavLink>
            <NavLink to="/admin/content"><FileText size={18} /> {t('admin.content')}</NavLink>
            <NavLink to="/admin/audit"><History size={18} /> {t('admin.audit')}</NavLink>
          </>
        )}
      </nav>
      <section>
        <Suspense fallback={<LoadingBlock />}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  );
}
