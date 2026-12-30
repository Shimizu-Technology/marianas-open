import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Play } from 'lucide-react';
import type { Event } from '../../services/api';
import { usePublicCopy } from '../../hooks/usePublicCopy';
import { eventPhase, getEventDetailsPath, hasEventResults } from '../../utils/events';
import { registrationHasClosed } from '../../utils/feeDeadline';
import { getRegistrationLinks } from '../../utils/registrationLinks';

type Tone = 'line' | 'ink';
const fill = (tone: Tone) => tone === 'line' ? 'btn-line' : 'btn-ink';

/**
 * Everything the site says about registering, and only before the event. Gi and No-Gi are separate ASJJF
 * registrations, so each keeps its own button. After the published closing day the links stay as quiet ones,
 * because ASJJF may extend it.
 */
export function Registration({ event, tone = 'line', className = '' }: { event: Event; tone?: Tone; className?: string }) {
  const { t } = usePublicCopy();
  if (eventPhase(event) !== 'upcoming') return null;
  const links = getRegistrationLinks(event);
  const closed = registrationHasClosed(event);
  const shown = (links.hasDirect
    ? [{ href: links.gi, open: 'calendar.registerGi', check: 'site.checkAsjjfGi' }, { href: links.nogi, open: 'calendar.registerNogi', check: 'site.checkAsjjfNogi' }]
    : [{ href: links.legacy, open: 'calendar.register', check: 'site.checkAsjjf' }]).filter(link => link.href);
  if (closed || !shown.length) {
    return (
      <div className={className}>
        <p className="text-lg font-extrabold">{t(closed ? 'site.registrationClosed' : 'event.registrationComingSoon')}</p>
        {shown.length > 0 && (
          <div className="flex flex-wrap gap-x-5">
            {shown.map(link => <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className="textlink">{t(link.check)}<ArrowUpRight size={17} aria-hidden="true" /></a>)}
          </div>
        )}
      </div>
    );
  }
  return (
    <div className={`flex flex-wrap gap-2 sm:gap-3 ${className}`}>
      {shown.map(link => (
        <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={`btn ${fill(tone)} grow px-3 sm:grow-0 sm:px-5.5`}>
          {t(link.open)}<ArrowUpRight size={18} aria-hidden="true" />
        </a>
      ))}
    </div>
  );
}

/** The stream, on event days when staff have switched it on. */
export function WatchNow({ event, tone = 'line' }: { event: Event; tone?: Tone }) {
  const { t } = usePublicCopy();
  if (eventPhase(event) !== 'live' || !event.live_stream_active) return null;
  return <Link to="/watch" className={`btn ${fill(tone)}`}><Play size={18} fill="currentColor" aria-hidden="true" />{t('watch.watchNow')}</Link>;
}

/** What a stop offers today: register, watch, or read the results. Then the way to its page. */
export function EventActions({ event, tone = 'line', className = '' }: { event: Event; tone?: Tone; className?: string }) {
  const { t } = usePublicCopy();
  const phase = eventPhase(event);
  const path = getEventDetailsPath(event);
  const details = <Link to={path} className="textlink">{t('calendar.details')}<ArrowRight size={18} aria-hidden="true" /></Link>;
  const row = (children: ReactNode) => <div className={`flex flex-wrap items-center gap-x-6 gap-y-1 ${className}`}>{children}</div>;
  if (phase === 'upcoming') return row(<><Registration event={event} tone={tone} className="w-full sm:w-auto" />{details}</>);
  if (phase === 'live') {
    return row(event.live_stream_active
      ? <><WatchNow event={event} tone={tone} />{details}</>
      : <Link to={path} className={`btn ${fill(tone)}`}>{t('journey.viewEvent')}<ArrowRight size={18} aria-hidden="true" /></Link>);
  }
  return row(<>
    {phase === 'completed' && hasEventResults(event) && <Link to={`/events/${event.slug}#results`} className={`btn ${fill(tone)}`}>{t('results.viewResults')}</Link>}
    {phase === 'completed' && event.results_count === 0 && <p className="font-bold">{t('season.resultsPending')}</p>}
    {details}
  </>);
}
