import type { CSSProperties, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowUpRight, Star } from 'lucide-react';
import type { Event } from '../../services/api';
import { usePublicCopy } from '../../hooks/usePublicCopy';
import { getDateLocale, parseDateLocalSafe } from '../../utils/dateLocale';
import { getRegistrationLinks } from '../../utils/registrationLinks';
import { eventPhase } from '../../utils/events';
import type { EventPhase } from '../../utils/events';
import { feesHaveEnded } from '../../utils/feeDeadline';

/** Shrinks display type just enough for its longest word, in any of the seven languages, to stay on one line. */
export function fitWords(text: string, roomFor: number) {
  const width = (word: string) => [...word].reduce((sum, char) => sum + (/[\u1100-\uffef]/.test(char) ? 1.35 : /[MWmw]/.test(char) ? 1.25 : /[Iil.,'!-]/.test(char) ? 0.55 : 1), 0);
  const longest = Math.max(1, ...text.split(/[\s-]+/).map(word => /[\u3040-\u30ff\u4e00-\u9fff]/.test(word) ? Math.min(width(word), roomFor) : width(word)));
  return Math.min(1, roomFor / longest);
}

type Dated = Pick<Event, 'date' | 'end_date'>;

/** Venue calendar dates in the reader's language, as a real range when an event runs over several days. */
export function useEventDates() {
  const { t, i18n } = usePublicCopy();
  const locale = getDateLocale(i18n.language);
  const parts = (event: Dated, options: Intl.DateTimeFormatOptions) => {
    if (!event.date) return [{ type: 'literal', value: t('event.date') }];
    const formatter = new Intl.DateTimeFormat(locale, options);
    const start = parseDateLocalSafe(event.date);
    if (!event.end_date || event.end_date === event.date) return formatter.formatToParts(start);
    const end = parseDateLocalSafe(event.end_date);
    if (!/^(ja|zh)/.test(locale)) return formatter.formatRangeToParts(start, end);
    // Browsers fall back to 04/24～04/25 here, unlike the 4月24日 beside it, so the range is joined by hand.
    const sameYear = start.getFullYear() === end.getFullYear();
    const sameMonth = sameYear && start.getMonth() === end.getMonth();
    if (sameMonth && !options.day) return formatter.formatToParts(start);
    const tail = formatter.formatToParts(end);
    const from = tail.findIndex(part => part.type === (sameMonth ? 'day' : sameYear ? 'month' : 'year'));
    return [...formatter.formatToParts(start), { type: 'literal', value: locale.startsWith('ja') ? '〜' : '至' }, ...tail.slice(Math.max(0, from))];
  };
  const format = (event: Dated, options: Intl.DateTimeFormatOptions) => parts(event, options).map(part => part.value).join('');
  return {
    long: (event: Dated) => format(event, { year: 'numeric', month: 'long', day: 'numeric' }),
    short: (event: Dated) => format(event, { month: 'short', day: 'numeric' }),
    monthParts: (event: Dated) => parts(event, { month: 'long', year: 'numeric' }),
  };
}

/** One local photo at three widths. The box keeps its shape, so nothing moves when the picture arrives. */
export function SitePhoto({ name, alt, className = '', sizes = '100vw', eager = false }: {
  name: 'guard' | 'control' | 'flags' | 'standup'; alt: string; className?: string; sizes?: string; eager?: boolean;
}) {
  return (
    <img
      src={`/images/site/${name}-800.webp`}
      srcSet={[480, 800, 1280].map(width => `/images/site/${name}-${width}.webp ${width}w`).join(', ')}
      sizes={sizes}
      width={1280}
      height={853}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      className={`block bg-ink-2 object-cover ${className}`}
    />
  );
}

export function Stars({ count, className = '' }: { count: number | null | undefined; className?: string }) {
  const { t } = usePublicCopy();
  if (!count) return null;
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} title={t('event.asjjfRankDynamic', { count })}>
      <span className="sr-only">{t('event.asjjfRankDynamic', { count })}</span>
      {Array.from({ length: count }, (_, i) => <Star key={i} size={16} fill="currentColor" strokeWidth={0} aria-hidden="true" />)}
    </span>
  );
}

export function PhaseLabel({ phase, className = '' }: { phase: EventPhase; className?: string }) {
  const { t } = usePublicCopy();
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${className}`}>
      {phase === 'live' && <span className="size-2.5 rounded-full bg-red-live" aria-hidden="true" />}
      {t(`season.phase.${phase}`)}
    </span>
  );
}

/** Gi and No-Gi are separate ASJJF registrations, so each keeps its own button. */
export function RegisterButtons({ event, tone = 'line', className = '' }: { event: Event; tone?: 'line' | 'ink'; className?: string }) {
  const { t } = usePublicCopy();
  const links = getRegistrationLinks(event);
  const buttons = links.hasDirect
    ? [{ href: links.gi, label: t('calendar.registerGi') }, { href: links.nogi, label: t('calendar.registerNogi') }]
    : [{ href: links.legacy, label: t('calendar.register') }];
  const visible = buttons.filter(link => link.href);
  if (event.registration_not_open || !visible.length) {
    if (eventPhase(event) === 'live') return null;
    return <p className={`font-bold ${className}`}>{t(feesHaveEnded(event) ? 'site.registrationClosed' : 'event.registrationComingSoon')}</p>;
  }
  return (
    <div className={`flex flex-wrap gap-2 sm:gap-3 ${className}`}>
      {visible.map(link => (
        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={`btn ${tone === 'line' ? 'btn-line' : 'btn-ink'} grow px-3 sm:grow-0 sm:px-5.5`}>
          {link.label}<ArrowUpRight size={18} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

/** Keeps hyphenated names such as Jiu-Jitsu together when a big headline wraps. */
export function Unbroken({ text }: { text: string }) {
  return text.split(/(\s+)/).map((word, i): ReactNode => word.includes('-') && word.length < 14 ? <span key={i} className="whitespace-nowrap">{word}</span> : word);
}

export function SectionTitle({ children, className = '', as: Tag = 'h2' }: { children: string; className?: string; as?: 'h1' | 'h2' | 'h3' }) {
  return (
    <Tag className={`display section-title ${className}`} style={{ '--fit': fitWords(children, 11.5) } as CSSProperties}><Unbroken text={children} /></Tag>
  );
}

/** Dark opening with a photo above the words on phones and beside them on wide screens. */
export function PhotoOpening({ src, srcSet, sizes, alt = '', children }: { src?: string; srcSet?: string; sizes?: string; alt?: string; children: ReactNode }) {
  return (
    <section className="photo-open on-ink">
      <div className="photo-open-frame">{src && <img src={src} srcSet={srcSet} sizes={sizes ?? '(min-width: 64rem) 52vw, 100vw'} alt={alt} fetchPriority="high" />}</div>
      <div>{children}</div>
    </section>
  );
}

/** The opening of an inside page: a poster title, a line about the page, then whatever the reader came to use. */
export function PageHead({ title, intro, tone = 'on-gi', children }: { title: string; intro?: ReactNode; tone?: string; children?: ReactNode }) {
  return (
    <header className={tone}>
      <div className="wrap pt-10 pb-8 lg:pt-16 lg:pb-12">
        <h1 className="display page-title max-w-[19em]" style={{ '--fit': fitWords(title, 8.8) } as CSSProperties}><Unbroken text={title} /></h1>
        {intro && <div className={`mt-4 max-w-2xl text-lg leading-snug lg:text-xl ${tone === 'on-gi' || tone === 'on-tape' ? 'text-slate' : ''}`}>{intro}</div>}
        {children}
      </div>
    </header>
  );
}

/** Holds the page's shape while the first answer is on its way. */
export function Busy({ className = 'min-h-[40rem]' }: { className?: string }) {
  const { t } = usePublicCopy();
  return <div role="status" className={`wrap py-10 text-slate ${className}`}>{t('common.loading')}</div>;
}

export function LoadProblem({ message, retry }: { message?: string; retry?: () => void }) {
  const { t } = usePublicCopy();
  return (
    <div role="alert" className="py-10">
      <p className="text-xl font-bold">{message ?? t('site.loadProblem')}</p>
      {retry && <button type="button" onClick={retry} className="btn btn-ink mt-5">{t('eventDetail.retry')}</button>}
    </div>
  );
}

/** Goes back to where the reader was, or to a sensible page when they arrived straight here. */
export function BackLink({ fallback, className = '' }: { fallback: string; className?: string }) {
  const { t } = usePublicCopy();
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate(fallback)} className={`inline-flex min-h-11 items-center gap-2 font-bold hover:underline ${className}`}>
      <ArrowLeft size={18} aria-hidden="true" />{t('common.back')}
    </button>
  );
}
