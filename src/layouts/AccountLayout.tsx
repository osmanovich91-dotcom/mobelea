import { Suspense } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Bell, Heart, LayoutDashboard, List, MessageCircle, Plus, Settings, Store, User } from 'lucide-react';
import { useI18n } from '../contexts/I18nContext';
import { useCounts } from '../contexts/CountsContext';
import { LoadingBlock } from '../components/Feedback';

export default function AccountLayout() {
  const { t } = useI18n();
  const { unreadMessages, unreadNotifications } = useCounts();
  return (
    <div className="container dash">
      <nav className="dash-nav" aria-label={t('account.title')}>
        <NavLink to="/account" end><LayoutDashboard size={18} /> {t('account.overview')}</NavLink>
        <NavLink to="/account/profile"><User size={18} /> {t('account.profile')}</NavLink>
        <NavLink to="/account/ads"><List size={18} /> {t('account.myAds')}</NavLink>
        <NavLink to="/sell"><Plus size={18} /> {t('account.addAd')}</NavLink>
        <NavLink to="/account/favorites"><Heart size={18} /> {t('account.favorites')}</NavLink>
        <NavLink to="/account/messages"><MessageCircle size={18} /> {t('account.messages')}
          {unreadMessages > 0 && <span className="badge-inline">{unreadMessages}</span>}</NavLink>
        <NavLink to="/account/store"><Store size={18} /> {t('account.store')}</NavLink>
        <NavLink to="/account/notifications"><Bell size={18} /> {t('account.notifications')}
          {unreadNotifications > 0 && <span className="badge-inline">{unreadNotifications}</span>}</NavLink>
        <NavLink to="/account/settings"><Settings size={18} /> {t('account.settings')}</NavLink>
      </nav>
      <section>
        <Suspense fallback={<LoadingBlock />}>
          <Outlet />
        </Suspense>
      </section>
    </div>
  );
}
