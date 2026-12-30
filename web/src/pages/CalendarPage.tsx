import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight } from 'lucide-react';
import SocialShare from '../components/SocialShare';
import QRShare from '../components/QRShare';
import SEO from '../components/SEO';
import { PastYears, StopRow, usePastByYear } from '../components/site/EventLists';
import { Busy, LoadProblem, PageHead } from '../components/site/ui';
import { useEvents, useOrganization } from '../hooks/useApi';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { useResultCounts } from '../hooks/useResultCounts';
import { normalizeExternalUrl } from '../utils/images';
import { cycleHasMainEvent, eventPhase, getEventCycleYear } from '../utils/events';

export default function CalendarPage() {
  const { t } = usePublicCopy();
  const { events: published, loading, error, retry } = useEvents();
  const { events } = useResultCounts(published);
  const { org, loading: orgLoading } = useOrganization();
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  const cycleYear = getEventCycleYear(events);
  const cycleCount = cycleYear === null ? events.length : events.filter(event => Number(event.date.slice(0, 4)) === cycleYear).length;
  // Live first, then by date; a stop without a date goes last.
  const upcoming = useMemo(() => events.filter(event => ['upcoming', 'live'].includes(eventPhase(event)))
    .sort((a, b) => Number(eventPhase(b) === 'live') - Number(eventPhase(a) === 'live') || (a.date || '9999').localeCompare(b.date || '9999')), [events]);
  const cancelled = events.filter(event => event.status === 'cancelled');
  const past = usePastByYear(events);
  const busy = loading || (upcoming.length === 0 && orgLoading);
  const latestGallery = past.flatMap(({ events: list }) => list).find(event => event.gallery_images_count > 0);
  const followLinks = [
    { href: normalizeExternalUrl(org?.instagram_url), name: 'Instagram' },
    { href: normalizeExternalUrl(org?.youtube_url), name: 'YouTube' },
  ].filter(link => link.href);

  return (
    <>
      <SEO
        title="Event Calendar"
        description="Browse the Guam Marianas Pro Series, upcoming qualifier events across Asia-Pacific, and past results from Marianas Open tournaments."
        path="/calendar"
        image="/images/hero-podium.jpg"
        structuredData={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Marianas Open Event Calendar',
            url: 'https://marianasopen.com/calendar',
            description: 'Upcoming and past Marianas Open events, qualifiers, and championships.',
          },
        ]}
      />
      <PageHead
        tone="on-line"
        title={cycleYear ? t('calendar.titleDynamic', { year: cycleYear, defaultValue: 'Guam Pro Series {{year}}' }) : t('nav.calendar')}
        intro={cycleCount > 0 && (cycleHasMainEvent(events, cycleYear)
          ? t('calendar.subtitleDynamic', { count: cycleCount, defaultValue: '{{count}} events across Asia-Pacific. One championship in Guam.' })
          : t('calendar.subtitleSeriesDynamic', { count: cycleCount, defaultValue: '{{count}} events across Asia-Pacific.' }))}
      >
        <div className="choices mt-7 max-w-md">
          <button type="button" aria-pressed={tab === 'upcoming'} onClick={() => setTab('upcoming')}>{t('calendar.upcoming', 'Upcoming')}</button>
          <button type="button" aria-pressed={tab === 'past'} onClick={() => setTab('past')}>{t('calendar.pastResults', 'Past Results')}</button>
        </div>
      </PageHead>

      <section className="on-gi">
        {busy ? <Busy className="min-h-[60rem]" /> : (
          <div className="wrap pt-8 pb-16 lg:pt-12 lg:pb-24">
            {error && !events.length ? <LoadProblem message={t('eventDetail.loadErrorTitle')} retry={retry} /> : tab === 'past' ? (
              past.length ? <PastYears years={past} /> : <p className="text-lg">{t('calendar.noPastEvents', 'No past events yet.')}</p>
            ) : (
              <>
                {upcoming.length > 0 ? <ul>{upcoming.map(event => <StopRow key={event.id} event={event} />)}</ul> : (
                  <div className="max-w-2xl">
                    <h2 className="text-3xl leading-tight font-extrabold">{t('calendar.noUpcomingEvents', 'No upcoming events announced')}</h2>
                    <p className="mt-3 text-lg text-slate">{t('calendar.noUpcomingEventsDescription', 'The next event cycle will appear here as soon as the organizers publish it.')}</p>
                    <div className="mt-6 flex flex-wrap gap-3">
                      <button type="button" onClick={() => setTab('past')} className="btn btn-ink">{t('calendar.pastResults')}</button>
                      {latestGallery && <Link to={`/events/${latestGallery.slug}/gallery`} className="btn btn-outline">{t('season.latestGallery')}</Link>}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-6">{followLinks.map(link => <a key={link.name} href={link.href!} target="_blank" rel="noopener noreferrer" className="textlink">{t('season.followOn', { platform: link.name })}<ArrowUpRight size={18} aria-hidden="true" /></a>)}</div>
                  </div>
                )}
                {cancelled.length > 0 && (
                  <div className="mt-12">
                    <h2 className="mb-4 text-2xl font-extrabold">{t('common.cancelled')}</h2>
                    <ul>{cancelled.map(event => <StopRow key={event.id} event={event} />)}</ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      <section className="on-ink-2">
        <div className="wrap grid items-center gap-x-16 gap-y-6 py-12 lg:grid-cols-[auto_1fr_auto] lg:py-16">
          <img src="/images/logos/road-to-open-logo-white.png" alt="Road to the Open" width={208} height={96} loading="lazy" className="h-20 w-52 object-contain object-left" />
          <div className="max-w-xl">
            <h2 className="text-2xl leading-tight font-extrabold">{t('journey.title')}</h2>
            <p className="mt-1.5 text-lg text-mist">{t(cycleHasMainEvent(events, cycleYear) ? 'journey.subtitle' : 'journey.subtitleSeries')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2"><SocialShare shareText={t('share.defaultText')} /><QRShare /></div>
        </div>
      </section>
    </>
  );
}
