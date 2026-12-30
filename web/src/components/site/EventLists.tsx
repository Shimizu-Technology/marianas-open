import { useMemo } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import type { Event } from '../../services/api';
import { usePublicCopy } from '../../hooks/usePublicCopy';
import { useTranslatedField } from '../../hooks/useTranslatedField';
import { eventPhase, hasEventResults } from '../../utils/events';
import { ownPicture, resolveMediaUrl } from '../../utils/images';
import MatDay from './MatDay';
import { MAT_SEAMS, matLabel } from './matShapes';
import { EventActions } from './EventActions';
import { PhaseLabel, Stars, useEventDates } from './ui';

/** One stop of the season: the date first, then where, then the two registrations. */
export function StopRow({ event }: { event: Event }) {
  const { tf } = useTranslatedField();
  const dates = useEventDates();
  const phase = eventPhase(event);
  const cancelled = phase === 'cancelled';
  const poster = resolveMediaUrl(event.poster_image_url);
  const path = `/events/${event.slug}`;
  const place = [tf(event, 'venue_name'), tf(event, 'city'), tf(event, 'country')].filter(Boolean);
  return (
    <li className="border-b-2 border-ink py-8 first:border-t-2 lg:py-10">
      <div className={`grid gap-x-5 lg:grid-cols-[17rem_1fr_9rem] lg:gap-x-12 ${poster ? 'grid-cols-[1fr_6.5rem]' : ''}`}>
        <p className={`display lg:text-[2.375rem] ${event.date ? 'text-[2.25rem]' : 'text-[1.5rem] lg:text-[1.75rem]'} ${cancelled ? 'text-slate line-through' : ''}`}>{dates.short(event)}</p>
        <div className="mt-2 min-w-0 lg:mt-0">
          {(phase !== 'upcoming' || !!event.asjjf_stars) && (
            <p className="mb-1 flex flex-wrap items-center gap-x-4 gap-y-1">
              {phase !== 'upcoming' && <PhaseLabel phase={phase} />}
              <Stars count={event.asjjf_stars} />
            </p>
          )}
          <h2 className="text-2xl leading-tight font-extrabold lg:text-[2rem]"><Link to={path} className="underline-offset-4 hover:underline">{tf(event, 'name')}</Link></h2>
          {event.date && <p className="mt-2 font-semibold">{dates.long(event)}</p>}
          <p className="leading-snug text-slate">{[...new Set(place)].join(', ')}</p>
        </div>
        {poster && (
          <Link to={path} tabIndex={-1} aria-hidden="true" className="col-start-2 row-span-2 row-start-1 lg:col-start-3">
            <img src={poster} alt="" width={144} height={216} loading="lazy" className="aspect-[2/3] w-full object-contain object-top" />
          </Link>
        )}
        <EventActions event={event} tone="ink" className={`lg:col-span-1 lg:col-start-2 ${poster ? 'col-span-2' : ''} ${cancelled ? '' : 'mt-5'}`} />
      </div>
    </li>
  );
}

/** Finished events, newest year first. Undated ones fall under their season. */
export function usePastByYear(events: Event[]) {
  return useMemo(() => {
    const years = new Map<number, Event[]>();
    events.filter(event => eventPhase(event) === 'completed')
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .forEach(event => {
        const year = (event.date ? Number(event.date.slice(0, 4)) : event.season_year) || 0;
        years.set(year, [...(years.get(year) ?? []), event]);
      });
    return [...years].map(([year, list]) => ({ year, events: list })).sort((a, b) => b.year - a.year);
  }, [events]);
}

export function PastYears({ years, photos = false }: { years: ReturnType<typeof usePastByYear>; photos?: boolean }) {
  const { t } = usePublicCopy();
  return (
    <div className="space-y-14 lg:space-y-20">
      {years.map(({ year, events }) => (
        <section key={year} className="grid gap-x-12 lg:grid-cols-[15rem_1fr]">
          <h2 className={year ? 'display text-[3.25rem] lg:text-[4.5rem]' : 'text-2xl font-extrabold'}>{year || t('event.date')}</h2>
          <ul className={photos ? 'mt-5 grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:mt-2 xl:grid-cols-3' : 'mt-3 border-t-2 border-ink lg:mt-3'}>
            {events.map(event => photos ? <PastCard key={event.id} event={event} /> : <PastRow key={event.id} event={event} />)}
          </ul>
        </section>
      ))}
    </div>
  );
}

function resultsNote(event: Event) {
  return hasEventResults(event) ? 'results.viewResults' : event.results_count === 0 ? 'season.resultsPending' : 'season.resultsUnavailableShort';
}

function PastRow({ event }: { event: Event }) {
  const { t } = usePublicCopy();
  const { tf } = useTranslatedField();
  const dates = useEventDates();
  return (
    <li className="border-b border-seam">
      <Link to={`/events/${event.slug}`} className="group grid gap-x-8 py-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <span>
          <span className="block text-xl leading-tight font-extrabold underline-offset-4 group-hover:underline">{tf(event, 'name')}</span>
          <span className="mt-1 block leading-snug text-slate"><span>{dates.long(event)}</span>{tf(event, 'city') && <span> · {tf(event, 'city')}</span>}</span>
        </span>
        <span className="mt-1 inline-flex min-h-8 items-center gap-2 font-bold">{t(resultsNote(event))}<ArrowRight size={18} aria-hidden="true" /></span>
      </Link>
    </li>
  );
}

function PastCard({ event }: { event: Event }) {
  const { t } = usePublicCopy();
  const { tf } = useTranslatedField();
  const dates = useEventDates();
  const photo = ownPicture(event);
  return (
    <li>
      <Link to={`/events/${event.slug}`} className="group block">
        {photo ? <img src={photo.src} alt="" width={600} height={400} loading="lazy" decoding="async" className={`aspect-[3/2] w-full bg-ink ${photo.poster ? 'object-contain' : 'object-cover'}`} /> : (
          <span className="mat block" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties}><span className="mat-floor card-mat block"><MatDay label={matLabel(event.date, event.end_date)} laid /></span></span>
        )}
        <span className="mt-3 block text-xl leading-tight font-extrabold underline-offset-4 group-hover:underline">{tf(event, 'name')}</span>
        <span className="mt-1.5 block font-semibold">{dates.long(event)}</span>
        <span className="block leading-snug text-slate">{[tf(event, 'venue_name'), tf(event, 'city')].filter(Boolean).join(', ')}</span>
        <span className="mt-1 inline-flex min-h-8 items-center gap-2 font-bold">{t(resultsNote(event))}<ArrowRight size={18} aria-hidden="true" /></span>
      </Link>
    </li>
  );
}
