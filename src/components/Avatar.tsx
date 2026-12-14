import { publicUrl } from '../utils/storage';

export default function Avatar({ name, url, size = 'sm' }: { name?: string | null; url?: string | null; size?: 'sm' | 'md' | 'lg' }) {
  const src = publicUrl(url, 'avatars');
  const initials = (name ?? '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '?';
  const cls = `avatar${size === 'lg' ? ' avatar-lg' : size === 'md' ? ' avatar-md' : ''}`;
  return src ? <img className={cls} src={src} alt="" loading="lazy" /> : <span className={cls} aria-hidden="true">{initials}</span>;
}
