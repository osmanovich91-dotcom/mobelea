import { Link } from 'react-router-dom';
import Logo from './Logo';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';

export default function Footer() {
  const { t, pick } = useI18n();
  const { categories } = useRefData();
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div>
            <Logo light />
            <p style={{ marginTop: 14 }}>{t('footer.tagline')}</p>
            <p className="small" style={{ color: 'var(--beige)' }}>{t('brand.slogan')}</p>
          </div>
          <div>
            <h4>{t('footer.marketplace')}</h4>
            <ul>
              {categories.filter((c) => c.is_active).slice(0, 6).map((c) => (
                <li key={c.id}><Link to={`/category/${c.slug}`}>{pick(c)}</Link></li>
              ))}
            </ul>
          </div>
          <div>
            <h4>{t('footer.company')}</h4>
            <ul>
              <li><Link to="/page/about">{t('pages.about')}</Link></li>
              <li><Link to="/page/how-it-works">{t('pages.howItWorks')}</Link></li>
              <li><Link to="/stores">{t('nav.stores')}</Link></li>
              <li><Link to="/sell">{t('nav.sell')}</Link></li>
            </ul>
          </div>
          <div>
            <h4>{t('footer.help')}</h4>
            <ul>
              <li><Link to="/page/safety">{t('pages.safety')}</Link></li>
              <li><Link to="/page/terms">{t('pages.terms')}</Link></li>
              <li><Link to="/page/privacy">{t('pages.privacy')}</Link></li>
              <li><Link to="/page/contact">{t('pages.contact')}</Link></li>
            </ul>
          </div>
        </div>
        <div className="footer-bottom">
          <span>{t('footer.rights', { year: new Date().getFullYear() })}</span>
          <span>{t('footer.noFees')}</span>
        </div>
      </div>
    </footer>
  );
}
