import { Link } from 'react-router-dom';
import Seo from '../components/Seo';
import CategoryIcon from '../components/CategoryIcon';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';

export default function Categories() {
  const { t, pick } = useI18n();
  const { categories, subcategoriesOf } = useRefData();
  return (
    <div className="container">
      <Seo title={t('nav.categories')} path="/categories" />
      <div className="page-head"><h1>{t('nav.categories')}</h1></div>
      <div className="store-grid">
        {categories.filter((c) => c.is_active).map((c) => (
          <div key={c.id} className="card">
            <Link to={`/category/${c.slug}`} className="row" style={{ marginBottom: 12 }}>
              <span className="cat-icon"><CategoryIcon name={c.icon} /></span>
              <h3 className="mb-0">{pick(c)}</h3>
            </Link>
            <div className="chips">
              {subcategoriesOf(c.id).map((s) => (
                <Link key={s.id} className="chip" to={`/category/${c.slug}?subcategory=${s.id}`}>{pick(s)}</Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
