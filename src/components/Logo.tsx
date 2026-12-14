import { Link } from 'react-router-dom';
import logo from '../assets/logo.png';
import logoLight from '../assets/logo-light.png';
import chair from '../assets/chair.png';
import chairLight from '../assets/chair-light.png';

/** The red armchair from the Mobelea logo, on its own. */
export function LogoMark({ className = 'logo-mark', light = false }: { className?: string; light?: boolean }) {
  return <img className={className} src={light ? chairLight : chair} alt="" aria-hidden="true" />;
}

export default function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="logo" aria-label="Mobelea.com">
      <img src={light ? logoLight : logo} alt="Mobelea.com" width={153} height={56} />
    </Link>
  );
}
