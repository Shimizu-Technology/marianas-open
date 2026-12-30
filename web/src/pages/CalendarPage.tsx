import { useState, useCallback, useMemo } from 'react';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { motion, useReducedMotion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { Star, MapPin, Calendar, ArrowRight, ExternalLink, Trophy, Clock } from 'lucide-react';
import ScrollReveal from '../components/ScrollReveal';
import SocialShare from '../components/SocialShare';
import QRShare from '../components/QRShare';
import LoadingSpinner from '../components/LoadingSpinner';
import RegistrationNotice from '../components/RegistrationNotice';
import SEO from '../components/SEO';
import { useEvents, useOrganization } from '../hooks/useApi';
import type { Event } from '../services/api';
import { getDateLocale, parseDateLocalSafe } from '../utils/dateLocale';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { resolveMediaUrl, normalizeExternalUrl } from '../utils/images';
import { getRegistrationLinks } from '../utils/registrationLinks';
import { cycleHasMainEvent, eventPhase, getEventCycleYear } from '../utils/events';

// Qualifying series posters are now driven by events with poster_image_url set.

export default function CalendarPage() {
  const { t, i18n } = usePublicCopy();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();
  const { events, loading } = useEvents();
  const { org, loading: orgLoading } = useOrganization();
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');
  const cycleYear = getEventCycleYear(events);
  const cycleEventCount = cycleYear === null
    ? events.length
    : events.filter(event => Number(event.date.slice(0, 4)) === cycleYear).length;

  const upcomingEvents = useMemo(() => events.filter(e => ['upcoming', 'live'].includes(eventPhase(e))), [events]);
  const cancelledEvents = useMemo(() => events.filter(e => e.status === 'cancelled'), [events]);
  const posterEvents = useMemo(() =>
    events
      .filter(e => e.poster_image_url && !e.is_main_event && eventPhase(e) !== 'cancelled' && Number(e.date.slice(0, 4)) === cycleYear && upcomingEvents.length > 0)
      .sort((a, b) => parseDateLocalSafe(a.date).getTime() - parseDateLocalSafe(b.date).getTime()),
  [events, cycleYear, upcomingEvents.length]);
  const pastEvents = useMemo(() => events.filter(e => eventPhase(e) === 'completed'), [events]);
  const pastEventsByYear = useMemo(() => {
    const grouped: Record<number, typeof pastEvents> = {};
    pastEvents.forEach(e => {
      const year = e.date ? parseDateLocalSafe(e.date).getFullYear() : e.season_year || 0;
      if (!grouped[year]) grouped[year] = [];
      grouped[year].push(e);
    });
    return Object.entries(grouped)
      .map(([year, evts]) => ({ year: Number(year), events: evts }))
      .sort((a, b) => b.year - a.year);
  }, [pastEvents]);

  const formatEventDate = useCallback((dateStr: string, dateEndStr?: string | null) => {
    if (!dateStr) return t('event.date');
    const locale = getDateLocale(i18n.language);

    const main = parseDateLocalSafe(dateStr).toLocaleDateString(locale, { month: 'long', day: 'numeric', year: 'numeric' });
    if (dateEndStr) {
      return new Intl.DateTimeFormat(locale, { month: 'long', day: 'numeric', year: 'numeric' }).formatRange(parseDateLocalSafe(dateStr), parseDateLocalSafe(dateEndStr));
    }
    return main;
  }, [i18n.language, t]);

  if (loading || (upcomingEvents.length === 0 && orgLoading)) {
    return (
      <div className="min-h-screen pt-20">
        <LoadingSpinner />
      </div>
    );
  }

  const latestGallery = [...pastEvents].sort((a, b) => b.date.localeCompare(a.date)).find(event => event.gallery_images_count > 0);
  const followLinks = [
    { href: normalizeExternalUrl(org?.instagram_url), name: 'Instagram' },
    { href: normalizeExternalUrl(org?.youtube_url), name: 'YouTube' },
  ].filter(link => link.href);

  return (
    <div className="min-h-screen pt-20">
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
      {/* Hero */}
      <section className="relative py-20 sm:py-28 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-navy-800 to-navy-900" />
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 text-center">
          <motion.div
            initial={shouldReduceMotion ? {} : { opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            <h1 className="text-4xl sm:text-6xl lg:text-7xl font-heading font-black uppercase leading-[0.9] mb-6">
              {cycleYear
                ? t('calendar.titleDynamic', { year: cycleYear, defaultValue: 'Guam Pro Series {{year}}' })
                : t('calendar.title')}
            </h1>
            <p className="text-text-secondary text-lg max-w-xl mx-auto mb-6">
              {cycleEventCount > 0
                ? cycleHasMainEvent(events, cycleYear)
                  ? t('calendar.subtitleDynamic', {
                      count: cycleEventCount,
                      defaultValue: '{{count}} events across Asia-Pacific. One championship in Guam.',
                    })
                  : t('calendar.subtitleSeriesDynamic', {
                      count: cycleEventCount,
                      defaultValue: '{{count}} events across Asia-Pacific.',
                    })
                : t('calendar.subtitle')}
            </p>
            <div className="flex items-center justify-center gap-3">
              <SocialShare shareText={t('share.defaultText')} />
              <QRShare />
            </div>
          </motion.div>
        </div>
      </section>

      {/* Event Cards */}
      <section className="py-16 sm:py-24 bg-surface">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* Tabs */}
          <div className="flex items-center gap-1 mb-8 border-b border-white/5">
            <button
              onClick={() => setActiveTab('upcoming')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-heading font-bold uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'upcoming'
                  ? 'border-gold-500 text-gold-500'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              <Clock size={14} />
              {t('calendar.upcoming', 'Upcoming')}
            </button>
            <button
              onClick={() => setActiveTab('past')}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-heading font-bold uppercase tracking-wider transition-all border-b-2 ${
                activeTab === 'past'
                  ? 'border-gold-500 text-gold-500'
                  : 'border-transparent text-text-muted hover:text-text-secondary'
              }`}
            >
              <Trophy size={14} />
              {t('calendar.pastResults', 'Past Results')}
            </button>
          </div>

          {activeTab === 'past' ? (
            /* Past events grouped by year */
            <div className="space-y-10">
              {pastEventsByYear.length === 0 ? (
                <div className="text-center py-16 text-text-muted text-sm">
                  {t('calendar.noPastEvents', 'No past events yet.')}
                </div>
              ) : pastEventsByYear.map(({ year, events: yearEvents }) => (
                <div key={year}>
                  <h3 className="font-heading text-xl font-bold text-text-primary mb-4 border-b border-white/5 pb-2">{year || t('event.date')}</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {yearEvents.map((event, i) => (
                      <ScrollReveal key={event.id} delay={i * 0.08}>
                        <EventCard event={event} formatDate={formatEventDate} t={t} isPast />
                      </ScrollReveal>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
          <div className="space-y-8">
            {upcomingEvents.length === 0 ? (
              <div className="border border-white/5 bg-navy-900/50 px-6 py-14 text-center">
                <Calendar className="mx-auto mb-4 h-8 w-8 text-gold-500" />
                <h2 className="font-heading text-xl font-bold uppercase text-text-primary">
                  {t('calendar.noUpcomingEvents', 'No upcoming events announced')}
                </h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-text-secondary">
                  {t('calendar.noUpcomingEventsDescription', 'The next event cycle will appear here as soon as the organizers publish it.')}
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <Link to="/events/past" className="inline-flex min-h-11 items-center border border-gold-500/30 px-5 py-3 text-sm text-gold-300 hover:bg-gold-500/10">{t('calendar.pastResults')}</Link>
                  {latestGallery && <Link to={`/events/${latestGallery.slug}/gallery`} className="inline-flex min-h-11 items-center border border-gold-500/30 px-5 py-3 text-sm text-gold-300 hover:bg-gold-500/10">{t('season.latestGallery')}</Link>}
                </div>
                {followLinks.length > 0 && <div className="mt-4 flex flex-wrap justify-center gap-3">{followLinks.map(link => <a key={link.name} href={link.href!} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 px-4 py-2 text-sm text-text-secondary hover:text-gold-300">{t('season.followOn', { platform: link.name })}<ExternalLink size={14} /></a>)}</div>}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {upcomingEvents.map((event, i) => (
                  <ScrollReveal key={event.id} delay={i * 0.08}>
                    <EventCard event={event} formatDate={formatEventDate} t={t} />
                  </ScrollReveal>
                ))}
              </div>
            )}
            {cancelledEvents.length > 0 && (
              <div>
                <h3 className="text-sm font-heading font-semibold text-text-muted uppercase tracking-wider mb-3">{t('common.cancelled')}</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {cancelledEvents.map((event, i) => (
                    <ScrollReveal key={event.id} delay={i * 0.08}>
                      <EventCard event={event} formatDate={formatEventDate} t={t} />
                    </ScrollReveal>
                  ))}
                </div>
              </div>
            )}
          </div>
          )}
        </div>
      </section>

      {/* Road to the Open — poster strip (driven by events with poster images) */}
      {posterEvents.length > 0 && (
        <section className="py-20 border-t border-white/5">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <ScrollReveal>
              <div className="flex items-center gap-4 mb-10">
                <img
                  src="/images/logos/road-to-open-logo-white.png"
                  alt="Road to the Open"
                  className="h-8 object-contain opacity-80"
                />
                <div className="flex-1 h-px bg-white/5" />
                <p className="text-xs font-heading uppercase tracking-[0.25em] text-text-muted">
                  {t('calendar.roadToOpen', 'Qualifying Series')}
                </p>
              </div>
            </ScrollReveal>

            <div className={`grid grid-cols-1 gap-4 ${posterEvents.length === 1 ? 'sm:grid-cols-1 max-w-sm' : posterEvents.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
              {posterEvents.map((event, i) => {
                const isPastPoster = eventPhase(event) === 'completed';
                const posterSrc = resolveMediaUrl(event.poster_image_url);
                const registrationLinks = getRegistrationLinks(event);

                return (
                  <ScrollReveal key={event.id} delay={i * 0.1}>
                    <div
                      role="link"
                      tabIndex={0}
                      onClick={() => navigate(`/events/${event.slug}`)}
                      onKeyDown={(e) => { if (e.key === 'Enter') navigate(`/events/${event.slug}`); }}
                      className={`group relative block overflow-hidden border transition-colors duration-300 cursor-pointer ${
                        isPastPoster
                          ? 'border-white/10 hover:border-white/20 opacity-80'
                          : 'border-white/5 hover:border-gold-500/20'
                      }`}
                    >
                      <div className="relative aspect-[3/4] overflow-hidden">
                        {posterSrc && (
                          <img
                            src={posterSrc}
                            alt={event.name}
                            className={`w-full h-full object-cover transition-transform duration-500 ${isPastPoster ? 'grayscale-[20%]' : 'group-hover:scale-105'}`}
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-navy-900/95 via-navy-900/30 to-transparent" />
                        {isPastPoster && (
                          <div className="absolute top-3 right-3 px-2 py-1 text-[10px] font-bold uppercase tracking-wider bg-white/10 border border-white/20 text-text-secondary">
                            {t('calendar.completed', 'Completed')}
                          </div>
                        )}
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 p-5">
                        <h3 className="font-heading font-bold text-sm uppercase tracking-wider text-text-primary mb-1">
                          {event.name}
                        </h3>
                        <p className="text-xs text-text-muted flex items-center gap-1.5">
                          <Calendar size={10} className="text-gold-500 shrink-0" />
                          {formatEventDate(event.date, event.end_date)}
                        </p>
                        <p className="text-xs text-text-muted flex items-center gap-1.5 mt-0.5">
                          <MapPin size={10} className="text-gold-500 shrink-0" />
                          {event.venue_name || `${event.city}, ${event.country}`}
                        </p>
                        <RegistrationNotice event={event} className="mt-2 min-h-11 text-xs" />
                        {registrationLinks.hasAny && !isPastPoster && (
                          <div className="mt-2 flex flex-wrap gap-2">
                            {registrationLinks.hasDirect ? (
                              <>
                                {registrationLinks.gi && (
                                  <a
                                    href={registrationLinks.gi}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex min-h-11 items-center gap-1 text-xs text-gold-400 font-heading uppercase tracking-wider hover:text-gold-300"
                                  >
                                    Gi <ExternalLink size={8} />
                                  </a>
                                )}
                                {registrationLinks.nogi && (
                                  <a
                                    href={registrationLinks.nogi}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={(e) => e.stopPropagation()}
                                    className="inline-flex min-h-11 items-center gap-1 text-xs text-gold-400 font-heading uppercase tracking-wider hover:text-gold-300"
                                  >
                                    No-Gi <ExternalLink size={8} />
                                  </a>
                                )}
                              </>
                            ) : (
                              <a
                                href={registrationLinks.legacy}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="inline-flex min-h-11 items-center gap-1 text-xs text-gold-400 font-heading uppercase tracking-wider hover:text-gold-300"
                              >
                                {t('calendar.register')} <ExternalLink size={8} />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  </ScrollReveal>
                );
              })}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}

function EventCard({ event, formatDate, t, isPast }: {
  event: Event;
  formatDate: (d: string, e?: string | null) => string;
  t: ReturnType<typeof import('react-i18next').useTranslation>['t'];
  isPast?: boolean;
}) {
  const { tf } = useTranslatedField();
  const isLive = eventPhase(event) === 'live';
  const isCancelled = event.status === 'cancelled';
  const registrationLinks = getRegistrationLinks(event);
  const detailsPath = `/events/${event.slug}`;

  return (
    <div
      className={`group p-6 border transition-all duration-300 h-full flex flex-col ${
        isCancelled
          ? 'bg-navy-900/50 border-red-500/10 opacity-60'
          : isLive
            ? 'bg-navy-900 border-red-500/30 hover:border-red-500/50 ring-1 ring-red-500/10'
            : event.is_main_event && !isPast
              ? 'bg-gradient-to-br from-gold-500/10 to-transparent border-gold-500/20 hover:border-gold-500/30'
              : 'bg-navy-900 border-white/5 hover:border-gold-500/30'
      }`}
    >
      <Link to={detailsPath} className="block flex-1">
        <div className="flex items-center justify-between mb-4">
          <span className="text-xs font-heading font-bold uppercase tracking-widest text-text-muted bg-navy-800 px-2 py-1 border border-white/5">
            {event.country_code}
          </span>
          <div className="flex items-center gap-2">
            {isLive && (
              <span className="flex items-center gap-1.5 px-2 py-0.5 text-[10px] font-bold uppercase bg-red-500/15 text-red-400 border border-red-500/30 animate-pulse">
                <span className="w-1.5 h-1.5 rounded-full bg-red-400" />
                {t('season.phase.live')}
              </span>
            )}
            {isCancelled && (
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-red-500/10 text-red-400/70 border border-red-500/15">
                {t('season.phase.cancelled')}
              </span>
            )}
            {isPast && !isCancelled && (
              <span className="px-2 py-0.5 text-[10px] font-bold uppercase bg-white/5 text-text-muted border border-white/10">
                {t('calendar.completed', 'Completed')}
              </span>
            )}
            <div className="flex gap-0.5">
              {Array.from({ length: event.asjjf_stars ?? 0 }).map((_, j) => (
                <Star key={j} size={12} className="fill-gold-500 text-gold-500" />
              ))}
            </div>
          </div>
        </div>

        <h3 className={`font-heading font-bold text-lg mb-2 group-hover:text-gold-400 transition-colors ${
          isCancelled ? 'text-text-muted line-through' :
          event.is_main_event && !isPast ? 'text-gold-500' : 'text-text-primary'
        }`}>
          {tf(event, 'name')}
        </h3>

        <div className="space-y-2 text-sm text-text-secondary mb-6">
          <div className="flex items-center gap-2">
            <Calendar size={14} className="text-text-muted shrink-0" />
            {formatDate(event.date, event.end_date)}
          </div>
          <div className="flex items-center gap-2">
            <MapPin size={14} className="text-text-muted shrink-0" />
            {tf(event, 'venue_name')}
          </div>
        </div>
      </Link>

      {!isPast && !isCancelled && (
        <div className="flex flex-col gap-2">
          <RegistrationNotice event={event} className="min-h-11 text-sm" />
          {registrationLinks.hasAny && (
            registrationLinks.hasDirect ? (
              <>
                {registrationLinks.gi && (
                  <a
                    href={registrationLinks.gi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-heading font-bold uppercase tracking-wider transition-colors ${
                      event.is_main_event
                        ? 'bg-gold-500 text-navy-900 hover:bg-gold-400'
                        : 'bg-navy-700 text-text-primary hover:bg-navy-600'
                    }`}
                  >
                    {t('calendar.registerGi', 'Register (Gi)')}
                    <ExternalLink size={12} />
                  </a>
                )}
                {registrationLinks.nogi && (
                  <a
                    href={registrationLinks.nogi}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-heading font-bold uppercase tracking-wider transition-colors ${
                      event.is_main_event
                        ? 'bg-gold-500/80 text-navy-900 hover:bg-gold-400'
                        : 'bg-navy-800 text-text-primary hover:bg-navy-700'
                    }`}
                  >
                    {t('calendar.registerNogi', 'Register (No-Gi)')}
                    <ExternalLink size={12} />
                  </a>
                )}
              </>
            ) : (
              <a
                href={registrationLinks.legacy}
                target="_blank"
                rel="noopener noreferrer"
                className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-heading font-bold uppercase tracking-wider transition-colors ${
                  event.is_main_event
                    ? 'bg-gold-500 text-navy-900 hover:bg-gold-400'
                    : 'bg-navy-700 text-text-primary hover:bg-navy-600'
                }`}
              >
                {t('calendar.register')}
                <ExternalLink size={12} />
              </a>
            )
          )}
          <Link
            to={detailsPath}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-gold-500/30 text-gold-500 text-sm font-heading font-bold uppercase tracking-wider hover:bg-gold-500/10 transition-colors"
          >
            {t('calendar.details')}
            <ArrowRight size={12} />
          </Link>
        </div>
      )}

      {isPast && !isCancelled && (
        <Link
          to={detailsPath}
          className="flex items-center gap-1 text-xs text-gold-500/70 group-hover:text-gold-400 transition-colors"
        >
          <span className="font-heading uppercase tracking-wider">{t('pastEvents.viewDetails', 'View Details')}</span>
          <ArrowRight size={12} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      )}
    </div>
  );
}
