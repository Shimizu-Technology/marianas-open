import { useTranslation } from 'react-i18next';
import { formatNumber } from '../../utils/numbers';

const TONES: Record<number, string> = {
  1: 'bg-[#e0b53c] text-ink',
  2: 'bg-[#c3c9d4] text-ink',
  3: 'bg-[#a9632b] text-white',
};
const NAMES = ['competitorProfile.gold', 'competitorProfile.silver', 'competitorProfile.bronze'];

export function Placement({ placement }: { placement: number }) {
  return (
    <span className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full text-[0.9375rem] font-extrabold tabular-nums ${TONES[placement] ?? 'bg-tape text-ink'}`}>{placement}</span>
  );
}

export function MedalDot({ place, className = 'size-4' }: { place: number; className?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 rounded-full align-middle ${TONES[place]} ${className}`} />;
}

/** Gold, silver and bronze as small counts. With `all`, a missing count shows as a dash instead of being left out. */
export function MedalCounts({ gold, silver, bronze, all = false, className = '' }: { gold: number | null; silver: number | null; bronze: number | null; all?: boolean; className?: string }) {
  const { t, i18n } = useTranslation();
  return (
    <dl className={`flex flex-wrap items-center gap-x-3.5 gap-y-1 ${className}`}>
      {[gold, silver, bronze].map((count, i) => (all || !!count) && (
        <div key={i} className="flex items-center gap-1.5">
          <dt className="flex"><span className="sr-only">{t(NAMES[i])}</span><MedalDot place={i + 1} /></dt>
          <dd className="font-bold tabular-nums">{count == null ? '—' : formatNumber(count, i18n.language)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The same three counts, large, for the top of a profile. */
export function MedalTotals({ gold, silver, bronze }: { gold: number; silver: number; bronze: number }) {
  const { t, i18n } = useTranslation();
  return (
    <dl className="grid grid-cols-3 gap-x-4 sm:flex sm:gap-x-12">
      {[gold, silver, bronze].map((count, i) => (
        <div key={i} className="flex flex-col-reverse">
          <dt className="mt-1 flex items-center gap-2 font-semibold"><MedalDot place={i + 1} />{t(NAMES[i])}</dt>
          <dd className="display text-[clamp(2rem,10.5vw,3rem)] tabular-nums lg:text-7xl">{formatNumber(count, i18n.language)}</dd>
        </div>
      ))}
    </dl>
  );
}
