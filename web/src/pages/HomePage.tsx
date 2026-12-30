import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import SEO from '../components/SEO';
import SeasonMat from '../components/site/SeasonMat';
import { SectionTitle, SitePhoto, Unbroken, fitWords } from '../components/site/ui';
import { FeaturedSponsorBar, SponsorTiers, SponsorPlacementsError } from '../components/SponsorPlacements';
import { useEvents } from '../hooks/useApi';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { usePublicLinks } from '../hooks/usePublicLinks';
import { useResultCounts } from '../hooks/useResultCounts';
import { useSeasonReportStatus } from '../hooks/useSeasonReportStatus';
import { useSiteContent } from '../hooks/useSiteContent';
import { useSponsorPlacements } from '../hooks/useSponsorPlacements';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { getCurrentMainEvent, selectHomeState } from '../utils/events';
import { getOrganizationSchema, getWebsiteSchema } from '../lib/seo';

const ORG_PARTNERS = [
  { key: 'asjjf', name: 'ASJJF', label: 'Asian Sport Jiu-Jitsu Federation', src: '/images/logos/asjjf-logo.png', url: 'https://asjjf.org' },
  { key: 'msjjf', name: 'MSJJF', label: 'Marianas Sport Jiu-Jitsu Federation', src: '/images/logos/msjjf-logo-white.png', url: 'https://marianasopen.com' },
  { key: 'copademarianas', name: 'Copa de Marianas', label: 'International Championship', src: '/images/logos/copa-seal-logo.png', url: 'https://asjjf.org/main/eventInfo/1837' },
  { key: 'roadtotheopen', name: 'Road to the Open', label: 'Annual Pro Series', src: '/images/logos/road-to-open-logo-white.png', url: 'https://marianasopen.com/calendar' },
] as const;

export default function HomePage() {
  const { t } = usePublicCopy();
  const { t: sc } = useSiteContent();
  const { tf } = useTranslatedField();
  const publicLink = usePublicLinks();
  const { events: published, loading, error, retry } = useEvents();
  const { events } = useResultCounts(published);
  const { placements, error: placementsError, retry: retryPlacements } = useSponsorPlacements();
  const { latest: report } = useSeasonReportStatus();

  const { latestResults } = selectHomeState(events);
  const mainEvent = getCurrentMainEvent(events);
  const photosEvent = events.find(event => event.slug === 'marianas-open-2026' && event.gallery_images_count > 0);
  const titleTop = sc('hero_title_line1', t('hero.title').split(' ').slice(0, -1).join(' '));
  const titleBottom = sc('hero_title_line2', t('hero.title').split(' ').slice(-1)[0]);
  const stats = [
    { value: sc('stat_competitors', t('stats.competitors')), label: sc('stat_competitors_label', t('stats.competitorsLabel')) },
    { value: sc('stat_countries', t('stats.countries')), label: sc('stat_countries_label', t('stats.countriesLabel')) },
    { value: sc('stat_prize_pool', t('stats.prizePool')), label: sc('stat_prize_pool_label', t('stats.prizePoolLabel')) },
    { value: sc('spectators_value', t('home.spectatorsValue')), label: sc('spectators_label', t('home.spectators')) },
    { value: sc('economic_impact_value', t('home.economicImpactValue')), label: sc('economic_impact_label', t('home.economicImpact')) },
    { value: sc('stat_established', t('stats.since')), label: sc('stat_established_label', t('stats.sinceLabel')) },
  ];

  return (
    <>
      <SEO
        title="International Brazilian Jiu-Jitsu Championship"
        description={sc('hero_description', "Marianas Open is Guam's premier international Brazilian Jiu-Jitsu championship, featuring qualifier events across Asia-Pacific and a grand championship in Guam.")}
        path="/"
        image="/images/hero-podium.jpg"
        structuredData={[getWebsiteSchema(), getOrganizationSchema()]}
      />

      <section className="hero on-ink on-photo">
        <picture>
          <source media="(min-width: 40rem)" srcSet={[960, 1440, 2000].map(w => `/images/site/win-wide-${w}.webp ${w}w`).join(', ')} sizes="(min-width: 64rem) 70vw, 100vw" />
          <img src="/images/site/win-tall-800.webp" srcSet={[480, 800, 1160].map(w => `/images/site/win-tall-${w}.webp ${w}w`).join(', ')} sizes="100vw" width={1160} height={1449} alt={t('site.heroAlt')} fetchPriority="high" className="hero-photo" />
        </picture>
        <div className="hero-shade" aria-hidden="true" />
        <div className="wrap hero-copy">
          <div className="hero-words">
            {mainEvent?.asjjf_stars === 5 && <p className="font-bold text-line">{sc('hero_badge', t('hero.asjjfBadge'))}</p>}
            <p className="text-lg leading-snug font-semibold lg:text-2xl">{sc('hero_subtitle', t('hero.subtitle'))}</p>
            <h1 className="hero-title display" style={{ '--fit': fitWords(`${titleTop} ${titleBottom}`, 9.6) } as CSSProperties}>
              <span className="block"><Unbroken text={titleTop} /></span>
              <span className="block"><Unbroken text={titleBottom} /></span>
            </h1>
            <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-1 lg:mt-8">
              <Link to={mainEvent ? '/event' : '/calendar'} className="btn btn-line">{mainEvent ? t('hero.cta') : t('hero.learnMore')}<ArrowRight size={19} aria-hidden="true" /></Link>
              <Link to={mainEvent ? '/calendar' : '/events/past'} className="textlink">{mainEvent ? t('hero.learnMore') : t('nav.pastEvents')}</Link>
            </div>
          </div>
        </div>
      </section>

      <SeasonMat events={events} loading={loading} error={error} retry={retry} />
      <FeaturedSponsorBar placements={placements} />

      <section className="on-gi band">
        <div className="wrap grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:gap-20">
          <div>
            <SectionTitle>{sc('featured_title', t('home.featuredTitle'))}</SectionTitle>
            <p className="mt-6 max-w-xl text-xl leading-relaxed text-slate">{sc('featured_desc', t('home.featuredDesc'))}</p>
            <Link to="/about" className="textlink mt-4">{t('nav.about')}<ArrowRight size={18} aria-hidden="true" /></Link>
          </div>
          <dl className="grid grid-cols-2 content-start gap-x-8">
            {stats.map(stat => (
              <div key={stat.label} className="flex flex-col-reverse justify-end border-t-2 border-ink pt-3 pb-7">
                <dt className="leading-snug font-semibold text-slate">{stat.label}</dt>
                <dd className="display text-[clamp(2rem,1.4rem+2.2vw,3.25rem)]">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="on-ink lg:grid lg:grid-cols-2">
        <SitePhoto name="flags" alt={t('site.flagsAlt')} sizes="(min-width: 64rem) 50vw, 100vw" className="aspect-[3/2] w-full lg:aspect-auto lg:h-full lg:max-h-[46rem]" />
        <div className="wrap flex flex-col justify-center py-12 lg:max-w-none lg:px-16 lg:py-20">
          <h2 className="display text-[clamp(1.75rem,1.2rem+2vw,3rem)]">{sc('international_reach_title', t('home.internationalReach'))}</h2>
          <p className="mt-4 max-w-lg text-lg text-mist">{sc('international_reach_desc', t('home.internationalReachDesc'))}</p>
          <ul className="mt-8 border-t border-ink-3">
            {[
              latestResults && { to: `/events/${latestResults.slug}#results`, label: t('season.latestResults'), note: tf(latestResults, 'name') },
              { to: '/rankings', label: t('nav.rankings') },
              { to: '/competitors', label: t('nav.competitors') },
              { to: '/teams', label: t('nav.teams') },
            ].filter(row => !!row).map(row => (
              <li key={row.to} className="border-b border-ink-3">
                <Link to={row.to} className="group flex min-h-16 items-center justify-between gap-4 py-3 hover:text-line">
                  <span>
                    <span className="block text-2xl leading-tight font-extrabold">{row.label}</span>
                    {'note' in row && <span className="block text-mist">{row.note}</span>}
                  </span>
                  <ArrowRight size={24} className="shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {photosEvent && (
        <Link to={`/events/${photosEvent.slug}/gallery`} className="group block bg-ink">
          <div className="grid grid-cols-2 gap-1 lg:grid-cols-[2fr_1fr_1fr]">
            <SitePhoto name="standup" alt="" sizes="(min-width: 64rem) 50vw, 100vw" className="col-span-2 aspect-[3/2] w-full lg:col-span-1 lg:aspect-auto lg:h-[30rem]" />
            <SitePhoto name="guard" alt="" sizes="(min-width: 64rem) 25vw, 50vw" className="aspect-square w-full lg:aspect-auto lg:h-[30rem]" />
            <SitePhoto name="control" alt="" sizes="(min-width: 64rem) 25vw, 50vw" className="aspect-square w-full lg:aspect-auto lg:h-[30rem]" />
          </div>
          <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-1 py-6 text-white">
            <p className="text-xl font-extrabold">{tf(photosEvent, 'name')}</p>
            <p className="textlink">{t('season.viewGallery')} ({t('season.photoCount', { count: photosEvent.gallery_images_count })})<ArrowRight size={18} aria-hidden="true" /></p>
          </div>
        </Link>
      )}

      {report && (
        <section className="on-line">
          <div className="wrap flex flex-col gap-6 py-12 sm:flex-row sm:items-center sm:justify-between lg:py-16">
            <SectionTitle className="max-w-3xl">{t('reports.homeTitle', { year: report.year })}</SectionTitle>
            <Link to={`/reports/${report.year}`} className="btn btn-ink shrink-0">{t('reports.readReport')}<ArrowRight size={19} aria-hidden="true" /></Link>
          </div>
        </section>
      )}

      <section className="on-gi band">
        <div className="wrap">
          <SectionTitle>{t('home.sponsorsSectionHeading')}</SectionTitle>
          <p className="mt-4 max-w-2xl text-lg text-slate">{t('home.sponsorsIntro')}</p>
          <div className="mt-10">
            {placementsError && <SponsorPlacementsError retry={retryPlacements} />}
            <SponsorTiers placements={placements} />
          </div>
        </div>
      </section>

      <section className="on-ink-2 band">
        <div className="wrap">
          <div className="grid gap-4 lg:grid-cols-2 lg:gap-16">
            <SectionTitle>{t('home.partnersTitle')}</SectionTitle>
            <p className="text-lg text-mist">{t('home.partnersDesc')}</p>
          </div>
          <ul className="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            {ORG_PARTNERS.map(partner => (
              <li key={partner.key}>
                <a href={publicLink(`partner_${partner.key}_url`, partner.url)} target="_blank" rel="noopener noreferrer" className="group flex flex-col items-center text-center">
                  <img src={partner.src} alt={partner.name} width={160} height={112} loading="lazy" className="h-28 w-40 object-contain" />
                  <span className="mt-3 leading-snug font-semibold group-hover:underline">{sc(`partner_${partner.key}_label`, partner.key === 'copademarianas' ? t('home.partnerChampionship') : partner.key === 'roadtotheopen' ? t('home.partnerSeries') : partner.label)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
