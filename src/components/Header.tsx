import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { Bell, Heart, LayoutDashboard, LogOut, Menu, MessageCircle, Plus, Settings, ShieldCheck, Store, User, X, Search } from 'lucide-react';
import Logo from './Logo';
import Avatar from './Avatar';
import { useI18n } from '../contexts/I18nContext';
import { useAuth } from '../contexts/AuthContext';
import { useCounts } from '../contexts/CountsContext';
import { useToast } from '../contexts/ToastContext';

export function LanguageSwitcher() {
  const { lang, setLang, t } = useI18n();
  return (
    <button className="lang-switch" onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')} aria-label={t('nav.language')} lang={lang === 'ar' ? 'en' : 'ar'}>
      {lang === 'ar' ? 'English' : 'العربية'}
    </button>
  );
}

export default function Header() {
  const { t } = useI18n();
  const { user, profile, isStaff, signOut } = useAuth();
  const { unreadMessages, unreadNotifications } = useCounts();
  const { notify } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
    setDrawer(false);
  }, [location.pathname]);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const logout = async () => {
    await signOut();
    notify(t('auth.loggedOut'));
    navigate('/');
  };

  const navLinks = (
    <>
      <NavLink to="/search">{t('nav.browse')}</NavLink>
      <NavLink to="/categories">{t('nav.categories')}</NavLink>
      <NavLink to="/stores">{t('nav.stores')}</NavLink>
    </>
  );

  return (
    <header className="site-header">
      <a href="#main" className="skip-link">{t('nav.skipToContent')}</a>
      <div className="container header-inner">
        <Logo />
        <nav className="main-nav desktop-only" aria-label="main">{navLinks}</nav>
        <div className="header-actions">
          <Link to="/search" className="icon-btn mobile-only" aria-label={t('common.search')}><Search size={20} /></Link>
          <span className="desktop-only"><LanguageSwitcher /></span>
          {user ? (
            <>
              <Link to="/account/messages" className="icon-btn desktop-only" aria-label={t('nav.messages')}>
                <MessageCircle size={20} />
                {unreadMessages > 0 && <span className="badge-count">{unreadMessages > 99 ? '99+' : unreadMessages}</span>}
              </Link>
              <Link to="/account/notifications" className="icon-btn" aria-label={t('nav.notifications')}>
                <Bell size={20} />
                {unreadNotifications > 0 && <span className="badge-count">{unreadNotifications > 99 ? '99+' : unreadNotifications}</span>}
              </Link>
              <div className="user-menu desktop-only" ref={menuRef}>
                <button className="icon-btn" onClick={() => setMenuOpen((o) => !o)} aria-expanded={menuOpen} aria-label={t('nav.account')}>
                  <Avatar name={profile?.full_name} url={profile?.avatar_url} />
                </button>
                {menuOpen && (
                  <div className="dropdown" role="menu">
                    <div className="small muted" style={{ padding: '6px 12px' }}>{profile?.full_name}</div>
                    <Link to="/account"><LayoutDashboard size={18} /> {t('nav.account')}</Link>
                    <Link to="/account/ads"><Store size={18} /> {t('account.myAds')}</Link>
                    <Link to="/account/favorites"><Heart size={18} /> {t('nav.favorites')}</Link>
                    <Link to="/account/settings"><Settings size={18} /> {t('account.settings')}</Link>
                    {isStaff && <Link to="/admin"><ShieldCheck size={18} /> {t('nav.admin')}</Link>}
                    <hr />
                    <button onClick={logout}><LogOut size={18} /> {t('nav.logout')}</button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <Link to="/login" className="btn btn-ghost btn-sm desktop-only">{t('nav.login')}</Link>
          )}
          <Link to="/sell" className="btn btn-gold btn-sm desktop-only"><Plus size={16} /> {t('nav.sell')}</Link>
          <button className="icon-btn mobile-only" onClick={() => setDrawer(true)} aria-label={t('nav.menu')}><Menu size={22} /></button>
        </div>
      </div>

      {/* Portal: the header's backdrop-filter would otherwise trap this fixed overlay inside the 72px header. */}
      {drawer && createPortal(
        <div className="mobile-drawer" onClick={(e) => e.target === e.currentTarget && setDrawer(false)}>
          <div className="mobile-drawer-panel" role="dialog" aria-label={t('nav.menu')}>
            <div className="mobile-drawer-head">
              <Logo />
              <button className="icon-btn" onClick={() => setDrawer(false)} aria-label={t('nav.close')}><X size={22} /></button>
            </div>
            <Link to="/sell" className="btn btn-gold btn-block" style={{ justifyContent: 'center', color: '#fff' }}><Plus size={18} /> {t('nav.sell')}</Link>
            <Link to="/search"><Search size={18} /> {t('nav.browse')}</Link>
            <Link to="/categories"><LayoutDashboard size={18} /> {t('nav.categories')}</Link>
            <Link to="/stores"><Store size={18} /> {t('nav.stores')}</Link>
            <hr style={{ width: '100%', border: 0, borderTop: '1px solid var(--line)' }} />
            {user ? (
              <>
                <Link to="/account"><User size={18} /> {t('nav.account')}</Link>
                <Link to="/account/messages"><MessageCircle size={18} /> {t('nav.messages')} {unreadMessages > 0 && <span className="pill pill-gold">{unreadMessages}</span>}</Link>
                <Link to="/account/favorites"><Heart size={18} /> {t('nav.favorites')}</Link>
                <Link to="/account/settings"><Settings size={18} /> {t('account.settings')}</Link>
                {isStaff && <Link to="/admin"><ShieldCheck size={18} /> {t('nav.admin')}</Link>}
                <button className="link" onClick={logout}><LogOut size={18} /> {t('nav.logout')}</button>
              </>
            ) : (
              <>
                <Link to="/login"><User size={18} /> {t('nav.login')}</Link>
                <Link to="/register"><Plus size={18} /> {t('nav.register')}</Link>
              </>
            )}
            <div style={{ marginTop: 'auto', paddingTop: 16 }}><LanguageSwitcher /></div>
          </div>
        </div>,
        document.body,
      )}
    </header>
  );
}
