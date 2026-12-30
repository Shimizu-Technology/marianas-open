const COLORS: Record<string, string> = {
  white: '#ffffff', gray: '#9aa0ab', grey: '#9aa0ab', yellow: '#f2cf1d', orange: '#ee7d1a', green: '#1f8a4c',
  blue: '#1f57c4', purple: '#6b32b0', brown: '#6f4423', black: '#14161c',
};

/** A small belt in its real colour with the rank bar near the end. Decorative: the rank is always written beside it. */
export default function Belt({ rank, className = '' }: { rank: string | null | undefined; className?: string }) {
  const color = COLORS[(rank ?? '').toLowerCase().replace(/\s+belt$/, '')];
  if (!color) return null;
  const black = color === COLORS.black;
  return (
    <svg viewBox="0 0 40 12" aria-hidden="true" className={`inline-block h-3 w-10 shrink-0 ${className}`}>
      <rect x=".5" y=".5" width="39" height="11" rx="1.5" fill={color} stroke="#0b1233" strokeOpacity={color === '#ffffff' ? 0.45 : 0.15} />
      <rect x="25" y=".5" width="9" height="11" fill={black ? '#c4232b' : '#14161c'} />
    </svg>
  );
}
