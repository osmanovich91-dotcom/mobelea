/** Decorative hero illustration: a styled living-room vignette in brand colors (no stock photography). */
export default function HeroArt() {
  return (
    <svg className="hero-art" viewBox="0 0 440 440" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="hw" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#2f4c42" />
          <stop offset="1" stopColor="#1c2f29" />
        </linearGradient>
      </defs>
      <circle cx="220" cy="220" r="210" fill="url(#hw)" />
      <path d="M95 160 220 70l125 90v170H95z" fill="none" stroke="#C18B52" strokeWidth="6" strokeLinejoin="round" opacity=".9" />
      <rect x="300" y="110" width="8" height="120" rx="4" fill="#C18B52" opacity=".85" />
      <path d="M284 110h40l-8-26h-24z" fill="#E8DCC8" />
      <rect x="128" y="120" width="70" height="56" rx="6" fill="#E8DCC8" opacity=".18" stroke="#E8DCC8" strokeWidth="3" />
      <path d="M140 165l16-18 12 12 10-8 18 14" stroke="#E8DCC8" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".7" />
      <path d="M110 300v-42a26 26 0 0 1 52 0v12h116v-12a26 26 0 0 1 52 0v42z" fill="#E8DCC8" />
      <rect x="150" y="238" width="140" height="44" rx="14" fill="#E8DCC8" />
      <rect x="110" y="296" width="220" height="22" rx="8" fill="#d8c8ad" />
      <path d="M128 318v22M312 318v22" stroke="#C18B52" strokeWidth="7" strokeLinecap="round" />
      <ellipse cx="220" cy="356" rx="150" ry="10" fill="#000" opacity=".18" />
      <circle cx="196" cy="262" r="7" fill="#C18B52" opacity=".6" />
      <circle cx="244" cy="262" r="7" fill="#C18B52" opacity=".6" />
      <path d="M350 330c0-30 10-54 22-70 4 24-4 50-22 70zM352 330c-8-24-26-38-40-44 6 22 22 36 40 44z" fill="#7d9a7f" />
      <rect x="340" y="326" width="26" height="20" rx="4" fill="#C18B52" />
    </svg>
  );
}
