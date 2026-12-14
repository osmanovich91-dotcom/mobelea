import { Link } from 'react-router-dom';

export function LogoMark({ className = 'logo-mark' }: { className?: string }) {
  // A house outline sheltering an armchair: "a new home for furniture"
  return (
    <svg className={className} viewBox="0 0 40 40" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#253D35" />
      <path d="M8 19 20 9l12 10" fill="none" stroke="#C18B52" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M13 22.5a2.5 2.5 0 0 1 5 0V25h4v-2.5a2.5 2.5 0 0 1 5 0V30H13z" fill="#E8DCC8" />
      <path d="M14.5 30v2.5M25.5 30v2.5" stroke="#E8DCC8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="logo" aria-label="Mobelea.com" style={light ? { color: '#fff' } : undefined}>
      <LogoMark />
      <span>
        Mobelea<small>.com</small>
      </span>
    </Link>
  );
}
