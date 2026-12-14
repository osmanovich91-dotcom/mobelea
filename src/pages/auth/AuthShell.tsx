import type { ReactNode } from 'react';
import { BadgeCheck, CircleDollarSign, MessageCircle } from 'lucide-react';
import { useI18n } from '../../contexts/I18nContext';
import Seo from '../../components/Seo';
import { LogoMark } from '../../components/Logo';

export default function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  const { t } = useI18n();
  return (
    <div className="auth-page">
      <Seo title={title} noindex />
      <div className="auth-art">
        <LogoMark className="logo-mark" light />
        <div>
          <h2>{t('brand.slogan')}</h2>
          <p>{t('home.heroSubtitle')}</p>
          <div className="stack-sm" style={{ marginTop: 24 }}>
            <span className="row"><CircleDollarSign size={18} color="var(--gold)" /> {t('home.why1Body')}</span>
            <span className="row"><BadgeCheck size={18} color="var(--gold)" /> {t('home.why2Body')}</span>
            <span className="row"><MessageCircle size={18} color="var(--gold)" /> {t('home.how3Body')}</span>
          </div>
        </div>
        <span className="small" style={{ opacity: 0.6 }}>Mobelea.com</span>
      </div>
      <div className="auth-form-wrap">
        <div className="auth-card">
          <h1 style={{ fontSize: '1.9rem' }}>{title}</h1>
          {subtitle && <p className="muted">{subtitle}</p>}
          {children}
        </div>
      </div>
    </div>
  );
}

export function FieldError({ msg }: { msg?: string }) {
  return msg ? <span className="error" role="alert">{msg}</span> : null;
}

export const isStrongPassword = (p: string) => p.length >= 8 && /[A-Za-z؀-ۿ]/.test(p) && /\d/.test(p);
export const isEmail = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
export const PENDING_EMAIL_KEY = 'mobelea.pendingEmail';
