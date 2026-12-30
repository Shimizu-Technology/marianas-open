import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import type { Event } from '../../services/api';
import { usePublicCopy } from '../../hooks/usePublicCopy';
import { useTranslatedField } from '../../hooks/useTranslatedField';
import { eventPhase, getEventCycleYear, getEventDetailsPath, selectHomeState } from '../../utils/events';
import { nameWithoutYear } from '../../utils/labels';
import MatDay from './MatDay';
import { MAT_SEAMS, matLabel } from './matShapes';
import { EventActions } from './EventActions';
import { PhaseLabel, Stars, useEventDates } from './ui';

/** The season on the competition mat: pick a stop and the yellow tiles are laid again as its date. */
export default function SeasonMat({ events, loading, error, retry }: { events: Event[]; loading: boolean; error?: string | null; retry?: () => void }) {
  const { t } = usePublicCopy();
  const { tf } = useTranslatedField();
  const dates = useEventDates();
  const numerals = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const state = useMemo(() => selectHomeState(events), [events]);
  const year = getEventCycleYear(events);
  const stops = useMemo(() => {
    const undated = events.filter(event => !event.date && eventPhase(event) === 'upcoming');
    const dated = state.nextEvent
      ? events.filter(event => event.date && Number(event.date.slice(0, 4)) === year).sort((a, b) => a.date.localeCompare(b.date))
      : [];
    return [...dated, ...undated];
  }, [events, state.nextEvent, year]);
  const next = state.nextEvent ?? stops[0] ?? null;
  const current = stops.find(event => event.slug === picked) ?? next;

  const across = stops.length === 2 || stops.length === 4 ? 2 : 3;
  const wide = stops.length > 6 ? Math.ceil(stops.length / 2) : stops.length;

  useEffect(() => {
    const node = numerals.current;
    if (!node) return;
    if (!('IntersectionObserver' in window)) { setSeen(true); return; }
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setSeen(true);
      observer.disconnect();
    }, { threshold: 0.25 });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Between seasons the mat keeps the last two digits of the year that just finished.
  const label = current ? matLabel(current.date, current.end_date) : state.seasonYear ? String(state.seasonYear % 100).padStart(2, '0') : '--';
  const month = current ? dates.monthParts(current) : [{ type: 'year', value: String(state.seasonYear ?? '') }];
  const monthText = month.map(part => part.value).join('');

  return (
    <section className="mat" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties} aria-busy={loading}>
      <div className="mat-floor season-mat" data-range={label.includes('–')}>
        {current && (
          <div className="season-mat-name" aria-live="polite">
            {stops.map(event => {
              const phase = eventPhase(event);
              const shown = event.slug === current.slug;
              return (
                <h2 key={event.slug} className={shown ? '' : 'invisible'} aria-hidden={!shown} inert={!shown}>
                  <span className="season-mat-label">{event.slug === next?.slug && phase === 'upcoming' ? t('season.nextEvent') : <PhaseLabel phase={phase} />}<span className="season-mat-dot" aria-hidden="true"> · </span></span>
                  <Link to={getEventDetailsPath(event)} className="underline-offset-4 hover:underline">{nameWithoutYear(tf(event, 'name'), event.date)}</Link>
                </h2>
              );
            })}
          </div>
        )}
        <p className="season-mat-month display" style={{ '--fit': Math.min(1, 12.5 / monthText.length) } as CSSProperties}>
          <span>{month.map((part, i) => part.type === 'year' ? <span key={i} className="text-line">{part.value}</span> : part.value)}</span>
        </p>
        <div ref={numerals} className="season-mat-day"><MatDay label={label} all={stops.map(event => matLabel(event.date, event.end_date))} laid={seen && !loading} /></div>

        <div className="season-mat-info" aria-live="polite">
          {current ? stops.map(event => {
            const shown = event.slug === current.slug;
            return (
              <div key={event.slug} className={shown ? '' : 'invisible'} aria-hidden={!shown} inert={!shown}>
                <p className="flex flex-wrap items-center gap-x-4 text-lg leading-snug font-bold">{dates.long(event)}<span className="text-line"><Stars count={event.asjjf_stars} /></span></p>
                <p className="text-lg leading-snug">{[tf(event, 'venue_name'), tf(event, 'city')].filter(Boolean).join(', ')}</p>
                <EventActions event={event} className="mt-4" />
              </div>
            );
          }) : loading ? <div className="h-64" /> : error && !events.length ? (
            <div role="alert">
              <h2 className="text-2xl font-extrabold">{t('eventDetail.loadErrorTitle')}</h2>
              <button type="button" onClick={retry} className="btn btn-line mt-5">{t('eventDetail.retry')}</button>
            </div>
          ) : (
            <div>
              <h2 className="text-[1.625rem] leading-tight font-extrabold lg:text-[2.125rem]">{state.seasonYear ? t('season.seasonComplete', { year: state.seasonYear }) : t('calendar.noUpcomingEvents')}</h2>
              <p className="mt-2 text-lg">{t('season.nextSeasonNote')}</p>
              <div className="mt-5 flex flex-wrap gap-3">
                {state.latestResults && <Link to={`/events/${state.latestResults.slug}#results`} className="btn btn-line">{t('season.latestResults')}</Link>}
                {state.latestGallery && <Link to={`/events/${state.latestGallery.slug}/gallery`} className="btn btn-outline">{t('season.latestGallery')}</Link>}
              </div>
            </div>
          )}
        </div>

        {stops.length > 1 && (
          <div className="season-mat-stops" data-across={across} style={{ '--across': across, '--wide': wide } as CSSProperties} role="group" aria-label={t('journey.title')}>
            {stops.map((event, i) => {
              const phase = eventPhase(event);
              return (
                <button key={event.slug} type="button" data-edge={i % wide === 0} aria-pressed={event.slug === current?.slug} onClick={() => setPicked(event.slug)} className="season-mat-stop">
                  <span className={`display block text-[1.0625rem] lg:text-[1.5rem] ${phase === 'cancelled' ? 'line-through' : ''}`}>
                    {event.date ? dates.short(event).replace(/\s*([–〜~])\s*(?=\d)/, '$1') : t('site.tba')}
                    {phase === 'live' && <span className="ml-2 inline-block size-2.5 rounded-full bg-red-live align-middle" aria-hidden="true" />}
                  </span>
                  <span className="block text-[0.9375rem] leading-tight font-semibold">
                    {tf(event, 'city')}
                    {phase === 'completed' && <Check size={16} strokeWidth={3.5} className="ml-1 inline align-[-0.15em] text-line" aria-hidden="true" />}
                  </span>
                  {phase !== 'upcoming' && <span className="sr-only">{t(`season.phase.${phase}`)}</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
