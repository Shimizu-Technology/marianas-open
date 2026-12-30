import { useState, useEffect } from 'react';
import { useSearchParams, useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';
import SEO from '../components/SEO';
import CompetitorStandings from '../components/rankings/CompetitorStandings';
import Belt from '../components/site/Belt';
import DivisionName from '../components/site/DivisionName';
import { MedalTotals, Placement } from '../components/site/Medals';
import { BackLink, Busy } from '../components/site/ui';
import { api } from '../services/api';
import type { CompetitorProfile, CompetitorDetail } from '../services/api';
import { getDateLocale, parseDateLocalSafe } from '../utils/dateLocale';
import { beltName } from '../utils/labels';

const PLACES = ['', 'competitorProfile.gold', 'competitorProfile.silver', 'competitorProfile.bronze'];

type UnifiedProfile = {
  name: string;
  academy: string | null;
  academy_slug: string | null;
  country_code: string | null;
  belt_rank: string | null;
  photo_url: string | null;
  bio: string | null;
  instagram_url: string | null;
  youtube_url: string | null;
  gold: number;
  silver: number;
  bronze: number;
  events_competed: number;
  results: { event_id?: number; event_name: string; event_slug: string; event_date: string; division: string; placement: number; belt_rank: string }[];
};

function fromCompetitorDetail(d: CompetitorDetail): UnifiedProfile {
  return {
    name: d.full_name,
    academy: d.academy,
    academy_slug: d.academy_slug,
    country_code: d.country_code,
    belt_rank: d.belt_rank,
    photo_url: d.photo_url,
    bio: d.bio,
    instagram_url: d.instagram_url,
    youtube_url: d.youtube_url,
    gold: d.gold_medals,
    silver: d.silver_medals,
    bronze: d.bronze_medals,
    events_competed: d.events_competed,
    results: d.results,
  };
}

function fromCompetitorProfile(p: CompetitorProfile): UnifiedProfile {
  return {
    name: p.competitor_name,
    academy: p.academy,
    academy_slug: null,
    country_code: p.country_code,
    belt_rank: null,
    photo_url: null,
    bio: null,
    instagram_url: null,
    youtube_url: null,
    gold: p.gold,
    silver: p.silver,
    bronze: p.bronze,
    events_competed: p.events_competed,
    results: p.results,
  };
}

export default function CompetitorProfilePage() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const name = searchParams.get('name') || '';
  const resultId = searchParams.get('result_id') || '';
  const [profile, setProfile] = useState<UnifiedProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setProfile(null);
    setError('');
    setLoading(true);
    const request = id ? api.getCompetitor(Number(id)).then(fromCompetitorDetail)
      : name || resultId ? api.getCompetitorProfile(name, resultId || undefined).then(fromCompetitorProfile)
        : Promise.reject(new Error('Missing competitor'));
    request.then(data => { if (active) setProfile(data); })
      .catch(() => { if (active) setError(t('competitorProfile.noResults')); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [id, name, resultId, t]);

  const seoPath = id ? `/competitors/${id}` : resultId ? `/competitors/profile?result_id=${encodeURIComponent(resultId)}` : name ? `/competitors/profile?name=${encodeURIComponent(name)}` : '/competitors/profile';

  const links = profile ? [
    { href: profile.instagram_url, label: 'Instagram' },
    { href: profile.youtube_url, label: 'YouTube' },
  ].filter(link => link.href) : [];

  return (
    <>
      <SEO
        title={profile ? `${profile.name} Profile` : 'Competitor Profile'}
        description={profile ? `Competitive history and results for ${profile.name} at Marianas Open events.` : 'Competitor profile and event results.'}
        path={seoPath}
        image="/images/podium-2.webp"
        noindex
      />
      <header className="on-ink">
        <div className="wrap min-h-[24rem] pt-5 pb-10 lg:pt-8 lg:pb-14">
          <BackLink fallback="/competitors" />
          {error && !loading && <h1 className="mt-6 text-3xl font-extrabold">{error}</h1>}
          {profile && !loading && (
            <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div className="flex min-w-0 flex-col gap-5 sm:flex-row sm:items-end lg:gap-8">
                {profile.photo_url && <img src={profile.photo_url} alt={profile.name} width={176} height={176} className="size-36 shrink-0 rounded bg-ink-2 object-cover lg:size-44" />}
                <div className="min-w-0">
                  <h1 className="text-[2.25rem] leading-[1.05] font-extrabold tracking-tight [overflow-wrap:anywhere] lg:text-6xl">{profile.name}</h1>
                  {profile.academy && (
                    <p className="mt-3 text-xl font-semibold">
                      {profile.academy_slug ? <Link to={`/teams/${profile.academy_slug}`} className="inline-flex min-h-11 items-center underline decoration-2 underline-offset-4 hover:text-line">{profile.academy}</Link> : profile.academy}
                    </p>
                  )}
                  <p className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-lg text-mist">
                    {profile.country_code && <CountryFlag code={profile.country_code} className="h-5 w-7" />}
                    {profile.belt_rank && <span className="inline-flex items-center gap-2"><Belt rank={profile.belt_rank} />{beltName(profile.belt_rank, t)}</span>}
                    <span>{t('site.eventCount', { count: profile.events_competed })}</span>
                  </p>
                  {links.length > 0 && <p className="mt-1 flex flex-wrap gap-x-6">{links.map(link => <a key={link.label} href={link.href!} target="_blank" rel="noopener noreferrer" className="textlink">{link.label}<ArrowUpRight size={17} aria-hidden="true" /></a>)}</p>}
                </div>
              </div>
              <MedalTotals gold={profile.gold} silver={profile.silver} bronze={profile.bronze} />
            </div>
          )}
        </div>
      </header>
      <section className="on-gi">
        {loading ? <Busy className="min-h-[50rem]" /> : profile && (
          <div className="wrap grid gap-14 pt-10 pb-16 lg:grid-cols-[1fr_24rem] lg:gap-16 lg:pt-14 lg:pb-24">
            <div className="min-w-0">
              {profile.bio && <p className="mb-10 max-w-3xl text-xl leading-relaxed text-slate">{profile.bio}</p>}
              <h2 className="border-b-2 border-ink pb-3 text-2xl font-extrabold">{t('officialRankings.medalHistory')}</h2>
              <ol>
                {profile.results.map((result, i) => (
                  <li key={`${result.event_slug}-${result.division}-${i}`} className="flex items-start gap-3.5 border-b border-seam py-4">
                    <Placement placement={result.placement} />
                    <div className="min-w-0 flex-1 leading-snug">
                      <p className="text-lg font-bold"><DivisionName name={result.division} /></p>
                      <Link to={`/events/${result.event_slug}`} className="flex min-h-11 items-center font-semibold underline underline-offset-4 hover:text-mat">{result.event_name}</Link>
                      {result.event_date && <p className="text-slate">{parseDateLocalSafe(result.event_date).toLocaleDateString(getDateLocale(i18n.language), { year: 'numeric', month: 'long', day: 'numeric' })}</p>}
                    </div>
                    <span className="shrink-0 pt-0.5 text-right font-semibold">{PLACES[result.placement] ? t(PLACES[result.placement]) : `#${result.placement}`}</span>
                  </li>
                ))}
              </ol>
            </div>
            <CompetitorStandings competitorId={id ? Number(id) : undefined} divisions={profile.results.map(result => result.division)} />
          </div>
        )}
      </section>
    </>
  );
}
