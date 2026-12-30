import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';
import SEO from '../components/SEO';
import { MedalCounts } from '../components/site/Medals';
import { Busy, LoadProblem, PageHead } from '../components/site/ui';
import { api } from '../services/api';
import type { Academy } from '../services/api';
import { formatNumber } from '../utils/numbers';

function AcademyRow({ academy }: { academy: Academy }) {
  const { t } = useTranslation();
  return (
    <li className="border-b border-seam">
      <Link to={`/teams/${academy.slug}`} className="group flex h-full items-start gap-4 py-4">
        {academy.logo_url && <img src={academy.logo_url} alt="" width={56} height={56} loading="lazy" className="size-14 shrink-0 object-contain" />}
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="text-lg leading-tight font-bold underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{academy.name}</span>
            {academy.country_code && <span className="mt-0.5"><CountryFlag code={academy.country_code} className="h-4 w-6" /></span>}
          </span>
          <span className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
            <MedalCounts gold={academy.gold} silver={academy.silver} bronze={academy.bronze} />
            <span className="text-slate">{t('academies.athletes', { count: academy.athletes })}</span>
            <span className="text-slate">{t('site.eventCount', { count: academy.events_competed })}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function TeamsPage() {
  const { t, i18n } = useTranslation();
  const [academies, setAcademies] = useState<Academy[]>([]);
  const [total, setTotal] = useState(0);
  const [everyone, setEveryone] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const fetchAcademies = useCallback(async (nextPage: number, append = false) => {
    const request = ++latest.current;
    const setter = append ? setLoadingMore : setLoading;
    setter(true);
    setFailed(false);
    try {
      const params: Record<string, string> = { page: String(nextPage) };
      if (search) params.search = search;
      const data = await api.getAcademies(params);
      if (request !== latest.current) return;
      setAcademies(shown => append ? [...shown, ...data.academies] : data.academies);
      setTotal(data.total);
      if (!search) setEveryone(data.total);
      setPage(nextPage);
    } catch {
      if (request === latest.current) setFailed(true);
    } finally {
      if (request === latest.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [search]);

  useEffect(() => { void fetchAcademies(1); }, [fetchAcademies]);

  // From the first letter typed until the new list is in, the old one must not grow.
  const replacing = loading || searchInput !== search;

  return (
    <>
      <SEO
        title="Teams & Academies"
        description="Explore BJJ academies and teams competing in Marianas Open tournaments."
        path="/teams"
      />
      <PageHead tone="on-tape" title={t('academies.title')} intro={everyone > 0 ? t('academies.summary', { count: everyone }) : t('common.loading')}>
        <label className="relative mt-7 block max-w-xl">
          <span className="sr-only">{t('academies.search')}</span>
          <Search size={21} className="absolute top-1/2 left-4 -translate-y-1/2" aria-hidden="true" />
          <input type="search" value={searchInput} onChange={event => {
            const { value } = event.target;
            setSearchInput(value);
            clearTimeout(searchTimer.current);
            searchTimer.current = setTimeout(() => setSearch(value), 350);
          }} placeholder={t('academies.search')} className="field border-ink pl-12" />
        </label>
      </PageHead>
      <section className="on-gi" aria-busy={loading}>
        {loading && !academies.length ? <Busy className="min-h-[80rem]" /> : (
          <div className="wrap min-h-[40rem] pt-4 pb-16 lg:pt-8 lg:pb-24">
            {failed ? <LoadProblem retry={() => void fetchAcademies(1)} /> : academies.length === 0 ? (
              <p className="py-10 text-xl font-bold">{t('academies.empty')}</p>
            ) : (
              <>
                <ul className="grid gap-x-12 md:grid-cols-2 xl:grid-cols-3">{academies.map(academy => <AcademyRow key={academy.id} academy={academy} />)}</ul>
                {academies.length < total && (
                  <button type="button" onClick={() => void fetchAcademies(page + 1, true)} disabled={replacing || loadingMore} className="btn btn-ink mt-8 w-full disabled:opacity-60">
                    {t('academies.more', { shown: formatNumber(academies.length, i18n.language), total: formatNumber(total, i18n.language) })}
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
