import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';
import SEO from '../components/SEO';
import Belt from '../components/site/Belt';
import { MedalCounts, MedalTotals } from '../components/site/Medals';
import { BackLink, Busy, MatHeader } from '../components/site/ui';
import { api } from '../services/api';
import type { AcademyDetail } from '../services/api';
import { formatNumber } from '../utils/numbers';
import { beltName } from '../utils/labels';

const PAGE = 30;

export default function AcademyPage() {
  const { t, i18n } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const [academy, setAcademy] = useState<AcademyDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let active = true;
    setAcademy(null);
    setShown(PAGE);
    setError('');
    if (!slug) { setLoading(false); setError('academies.noSpecified'); return; }
    setLoading(true);
    api.getAcademy(slug)
      .then(data => { if (active) setAcademy(data); })
      .catch(() => { if (active) setError('academies.missing'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [slug]);

  const links = academy ? [
    { href: academy.website_url, label: t('common.website') },
    { href: academy.instagram_url, label: 'Instagram' },
    { href: academy.facebook_url, label: 'Facebook' },
  ].filter(link => link.href) : [];

  return (
    <>
      <SEO
        title={academy ? `${academy.name} — Team Profile` : 'Team Profile'}
        description={academy ? `Team profile and athlete roster for ${academy.name} at Marianas Open events.` : 'Academy team profile.'}
        path={slug ? `/teams/${slug}` : '/teams'}
        noindex
      />
      <MatHeader>
        <div className="wrap min-h-[22rem] pt-5 pb-10 lg:pt-8 lg:pb-14">
          <BackLink fallback="/teams" />
          {error && !loading && <h1 className="mt-6 text-3xl font-extrabold">{t(error)}</h1>}
          {academy && (
            <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-end">
              <div className="min-w-0">
                {academy.logo_url && <img src={academy.logo_url} alt="" width={96} height={96} className="mb-4 size-24 rounded bg-white object-contain p-2" />}
                <h1 className="text-[2.25rem] leading-[1.05] font-extrabold tracking-tight [overflow-wrap:anywhere] lg:text-6xl">{academy.name}</h1>
                <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-lg">
                  {academy.country_code && <CountryFlag code={academy.country_code} className="h-5 w-7" />}
                  {academy.location && <span>{academy.location}</span>}
                  <span>{t('academies.athletes', { count: academy.athletes.length })}</span>
                </p>
                {links.length > 0 && <p className="mt-2 flex flex-wrap gap-x-6">{links.map(link => <a key={link.label} href={link.href!} target="_blank" rel="noopener noreferrer" className="textlink">{link.label}<ArrowUpRight size={17} aria-hidden="true" /></a>)}</p>}
              </div>
              <MedalTotals gold={academy.gold} silver={academy.silver} bronze={academy.bronze} />
            </div>
          )}
        </div>
      </MatHeader>
      <section className="on-gi">
        {loading ? <Busy className="min-h-[60rem]" /> : academy && (
          <div className="wrap min-h-[24rem] pt-10 pb-16 lg:pt-14 lg:pb-24">
            {academy.description && <p className="mb-10 max-w-3xl text-xl leading-relaxed text-slate">{academy.description}</p>}
            {academy.athletes.length > 0 && (
              <>
                <h2 className="border-b-2 border-ink pb-3 text-2xl font-extrabold">{t('officialRankings.athletes')}</h2>
                <ul className="grid gap-x-12 md:grid-cols-2 xl:grid-cols-3">
                  {academy.athletes.slice(0, shown).map(athlete => (
                    <li key={athlete.id} className="border-b border-seam">
                      <Link to={`/competitors/${athlete.id}`} className="group flex h-full items-start gap-3.5 py-4">
                        {athlete.photo_url && <img src={athlete.photo_url} alt="" width={48} height={48} loading="lazy" className="size-12 shrink-0 rounded bg-tape object-cover" />}
                        <span className="min-w-0 flex-1">
                          <span className="flex items-start justify-between gap-3">
                            <span className="text-lg leading-tight font-bold underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{athlete.full_name}</span>
                            {athlete.country_code && <span className="mt-0.5"><CountryFlag code={athlete.country_code} className="h-4 w-6" /></span>}
                          </span>
                          <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
                            {athlete.belt_rank && <span className="inline-flex items-center gap-2 font-semibold"><Belt rank={athlete.belt_rank} />{beltName(athlete.belt_rank, t)}</span>}
                            <MedalCounts gold={athlete.gold} silver={athlete.silver} bronze={athlete.bronze} />
                          </span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                {academy.athletes.length > shown && (
                  <button type="button" onClick={() => setShown(count => count + PAGE)} className="btn btn-ink mt-8 w-full">
                    {t('academies.more', { shown: formatNumber(shown, i18n.language), total: formatNumber(academy.athletes.length, i18n.language) })}
                  </button>
                )}
              </>
            )}
          </div>
        )}
      </section>
    </>
  );
}
