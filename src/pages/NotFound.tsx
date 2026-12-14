import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import { useI18n } from '../contexts/I18nContext';

export default function NotFound() {
  const { t } = useI18n();
  return (
    <div className="container section center">
      <Seo title={t('notFound.title')} noindex />
      <p style={{ fontSize: '4rem', fontFamily: 'Fraunces, serif', color: 'var(--beige)', margin: 0 }}>404</p>
      <h1>{t('notFound.title')}</h1>
      <p className="muted">{t('notFound.body')}</p>
      <Link className="btn btn-primary" to="/">{t('notFound.home')}</Link>
    </div>
  );
}
