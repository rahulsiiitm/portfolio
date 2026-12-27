type ArtProps = { className?: string; style?: React.CSSProperties };

export function SantaHat({ className, style }: ArtProps) {
  return (
    <svg viewBox="0 0 132 108" className={className} style={style} aria-hidden="true">
      <defs>
        <linearGradient id="hat-red" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0525a" />
          <stop offset=".5" stopColor="#d62e37" />
          <stop offset="1" stopColor="#96161f" />
        </linearGradient>
        <linearGradient id="hat-fur" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" />
          <stop offset="1" stopColor="#cfdeec" />
        </linearGradient>
      </defs>
      <path d="M16 82C18 52 34 16 64 10c27-5 45 16 52 47-10-10-20-14-29-12 8 11 12 23 14 37Z" fill="url(#hat-red)" />
      <path d="M87 45c-8-9-19-13-31-10 13 1 24 9 31 21 5 8 9 17 11 26h3c-2-14-6-26-14-37Z" fill="#7d111a" opacity=".55" />
      <path d="M30 74c3-24 13-44 30-54" fill="none" stroke="#ff9aa0" strokeWidth="3" strokeLinecap="round" opacity=".5" />
      <g fill="url(#hat-fur)">
        <circle cx="117" cy="62" r="11" /><circle cx="109" cy="66" r="6" /><circle cx="124" cy="68" r="6" /><circle cx="116" cy="72" r="6.5" />
      </g>
      <path
        d="M10 84c-7 1-9 12-1 15 2 6 11 7 15 3 5 5 13 5 17 0 5 5 13 5 17 0 5 5 13 4 17-1 5 4 13 3 16-2 6 3 14 0 15-6 6-4 4-13-3-14-2-6-10-8-15-4-4-5-12-5-16-1-5-4-13-4-17 1-5-5-13-4-17 1-5-4-12-3-15 2-5-3-12-1-13 6Z"
        fill="url(#hat-fur)"
      />
      <path d="M20 98c8 3 20 3 30 1M62 98c10 1 22 0 32-4" stroke="#a9c0d6" strokeWidth="2" strokeLinecap="round" fill="none" opacity=".6" />
    </svg>
  );
}
