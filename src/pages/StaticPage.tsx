import { useParams } from 'react-router-dom';
import Seo from '../components/Seo';
import NotFound from './NotFound';
import { useI18n } from '../contexts/I18nContext';
import { useRefData } from '../contexts/ReferenceDataContext';

type PageKey = 'about' | 'terms' | 'privacy' | 'safety' | 'how-it-works' | 'contact';
const TITLE_KEYS: Record<PageKey, string> = {
  about: 'pages.about', terms: 'pages.terms', privacy: 'pages.privacy', safety: 'pages.safety', 'how-it-works': 'pages.howItWorks', contact: 'pages.contact',
};

/** Default page copy. Admins can replace any page from Admin → Website content (site_settings "page.<key>"). */
const DEFAULTS: Record<PageKey, { en: string; ar: string }> = {
  about: {
    en: 'Mobelea.com is a free customer-to-customer marketplace for new and used furniture in Egypt.\n\nWe connect people and furniture stores who want to sell with buyers who are looking for quality pieces at fair prices. Listings are free, there are no commissions, and buyers contact sellers directly.\n\nOur mission: Give Furniture a New Home.',
    ar: 'موبيليا سوق مجاني بين الأفراد لبيع وشراء الأثاث الجديد والمستعمل في مصر.\n\nنربط الأشخاص ومعارض الأثاث الراغبين في البيع بالمشترين الباحثين عن قطع جيدة بأسعار عادلة. النشر مجاني، بدون عمولات، والتواصل مباشر بين المشتري والبائع.\n\nرسالتنا: امنح الأثاث بيتًا جديدًا.',
  },
  'how-it-works': {
    en: '1. Create an account and verify your mobile number.\n2. Publish your furniture for free with photos, description, condition, price and location.\n3. Buyers search and filter by category, price, condition and location.\n4. Buyers contact you through Mobelea messages or WhatsApp.\n5. You arrange payment, pickup and delivery directly. Mobelea does not collect money or charge commissions.\n6. Mark your furniture as sold. It is removed from active listings.',
    ar: '1. أنشئ حسابًا ووثّق رقم موبايلك.\n2. انشر أثاثك مجانًا مع الصور والوصف والحالة والسعر والموقع.\n3. يبحث المشترون ويفلترون حسب القسم والسعر والحالة والموقع.\n4. يتواصل المشترون معك عبر رسائل موبيليا أو واتساب.\n5. تتفقان على الدفع والاستلام والتوصيل مباشرة. موبيليا لا تحصّل أموالًا ولا تأخذ عمولات.\n6. علّم الأثاث كمباع ليُزال من الإعلانات النشطة.',
  },
  safety: {
    en: '• Meet in a safe, public place, or bring someone with you.\n• Inspect the furniture carefully before paying.\n• Never pay in advance or send money to someone you have not met.\n• Never share verification codes sent to your phone.\n• Mobelea never asks for payments. Report any suspicious ad or message.',
    ar: '• قابل الطرف الآخر في مكان آمن وعام أو اصطحب أحدًا معك.\n• افحص الأثاث جيدًا قبل الدفع.\n• لا تدفع مقدمًا ولا ترسل أموالًا لشخص لم تقابله.\n• لا تشارك أكواد التحقق المرسلة إلى هاتفك.\n• موبيليا لا تطلب أي مدفوعات. أبلغ عن أي إعلان أو رسالة مشبوهة.',
  },
  terms: {
    en: 'By using Mobelea.com you agree to publish only furniture and home items you are entitled to sell, with accurate descriptions, photos and prices. Mobelea is a listing platform: transactions, payments and deliveries happen directly between buyers and sellers, and Mobelea is not a party to them. We may review, reject or remove any advertisement or account that breaks these rules. Prohibited content includes fraudulent offers, offensive material and non-furniture items.',
    ar: 'باستخدامك موبيليا فإنك توافق على نشر الأثاث ومستلزمات المنزل التي يحق لك بيعها فقط، مع وصف وصور وأسعار صحيحة. موبيليا منصة إعلانات: تتم الصفقات والمدفوعات والتوصيل مباشرة بين المشتري والبائع، وموبيليا ليست طرفًا فيها. يحق لنا مراجعة أو رفض أو حذف أي إعلان أو حساب يخالف هذه القواعد. يُمنع نشر العروض الاحتيالية أو المحتوى المسيء أو المنتجات غير المتعلقة بالأثاث.',
  },
  privacy: {
    en: 'We store the information needed to run the marketplace: your name, mobile number, optional email, profile details, advertisements and messages. Your mobile number is never shown publicly. If you enable WhatsApp contact, your WhatsApp number is revealed only to signed-in users who tap the WhatsApp button. Messages are visible only to conversation participants. We do not sell personal data.',
    ar: 'نحتفظ بالبيانات اللازمة لتشغيل السوق: الاسم ورقم الموبايل والبريد الاختياري وبيانات الملف الشخصي والإعلانات والرسائل. لا يظهر رقم موبايلك للعامة. إذا فعّلت التواصل عبر واتساب، يظهر رقمك فقط للمستخدمين المسجلين عند الضغط على زر واتساب. الرسائل مرئية فقط لأطراف المحادثة. لا نبيع البيانات الشخصية.',
  },
  contact: {
    en: 'Questions, feedback or a problem with an ad? Use the "Report" button on any ad or profile, or reach the Mobelea team using the contact details below.',
    ar: 'لديك سؤال أو اقتراح أو مشكلة في إعلان؟ استخدم زر "إبلاغ" في أي إعلان أو ملف، أو تواصل مع فريق موبيليا عبر البيانات أدناه.',
  },
};

export default function StaticPage() {
  const { page = '' } = useParams();
  const { t, lang } = useI18n();
  const { settings } = useRefData();
  if (!(page in DEFAULTS)) return <NotFound />;
  const key = page as PageKey;
  const custom = settings[`page.${key}`] as { en?: string; ar?: string } | undefined;
  const body = custom?.[lang] || DEFAULTS[key][lang];
  const contact = settings['contact'] as { email?: string; phone?: string; facebook?: string; instagram?: string } | undefined;
  return (
    <div className="container section">
      <Seo title={t(TITLE_KEYS[key])} path={`/page/${key}`} />
      <article className="prose">
        <h1>{t(TITLE_KEYS[key])}</h1>
        {body.split('\n\n').map((para, i) => <p key={i} style={{ whiteSpace: 'pre-line' }}>{para}</p>)}
        {key === 'contact' && contact && (
          <ul>
            {contact.email && <li>{t('common.email')}: <a href={`mailto:${contact.email}`}>{contact.email}</a></li>}
            {contact.phone && <li>{t('common.phone')}: <span dir="ltr">{contact.phone}</span></li>}
            {contact.facebook && <li><a href={contact.facebook} target="_blank" rel="noopener noreferrer">Facebook</a></li>}
            {contact.instagram && <li><a href={contact.instagram} target="_blank" rel="noopener noreferrer">Instagram</a></li>}
          </ul>
        )}
      </article>
    </div>
  );
}
