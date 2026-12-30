import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Search } from 'lucide-react';
import CountryFlag from '../components/CountryFlag';
import SEO from '../components/SEO';
import Belt from '../components/site/Belt';
import { MedalCounts } from '../components/site/Medals';
import { Busy, LoadProblem, PageHead } from '../components/site/ui';
import { api } from '../services/api';
import type { Competitor } from '../services/api';
import { beltName } from '../utils/labels';
import { formatNumber } from '../utils/numbers';

const COUNTRY_CODE_KEYS: Record<string, string> = {
  JP: 'countries.japan', KR: 'countries.southKorea', BR: 'countries.brazil', US: 'countries.unitedStates',
  PH: 'countries.philippines', GU: 'countries.guam', TW: 'countries.taiwan', HK: 'countries.hongKong',
  MP: 'countries.nMarianIslands', CN: 'countries.china', FR: 'countries.france', GB: 'countries.unitedKingdom',
  CA: 'countries.canada', AU: 'countries.australia', PW: 'countries.palau', FM: 'countries.micronesia',
};

function CompetitorRow({ competitor }: { competitor: Competitor }) {
  const { t } = useTranslation();
  const code = competitor.country_code;
  return (
    <li className="border-b border-seam">
      <Link to={`/competitors/${competitor.id}`} className="group flex h-full items-start gap-3.5 py-4">
        {competitor.photo_url && <img src={competitor.photo_url} alt="" width={64} height={64} loading="lazy" className="size-16 shrink-0 rounded bg-tape object-cover" />}
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="text-lg leading-tight font-bold underline-offset-4 [overflow-wrap:anywhere] group-hover:underline">{competitor.first_name} {competitor.last_name}</span>
            {code && <span className="mt-0.5"><CountryFlag code={code} className="h-4 w-6" label={COUNTRY_CODE_KEYS[code] ? t(COUNTRY_CODE_KEYS[code]) : code} /></span>}
          </span>
          {competitor.nickname && <span className="block text-slate">&ldquo;{competitor.nickname}&rdquo;</span>}
          {competitor.academy && <span className="block leading-snug text-slate [overflow-wrap:anywhere]">{competitor.academy}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9375rem]">
            {competitor.belt_rank && <span className="inline-flex items-center gap-2 font-semibold"><Belt rank={competitor.belt_rank} />{beltName(competitor.belt_rank, t)}</span>}
            <MedalCounts gold={competitor.gold_medals} silver={competitor.silver_medals} bronze={competitor.bronze_medals} />
            <span className="text-slate">{t('site.eventCount', { count: competitor.events_competed })}</span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function CompetitorsPage() {
  const { t, i18n } = useTranslation();
  const [competitors, setCompetitors] = useState<Competitor[]>([]);
  const [total, setTotal] = useState(0);
  const [everyone, setEveryone] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [beltFilter, setBeltFilter] = useState('');
  const [countryFilter, setCountryFilter] = useState('');
  const [countries, setCountries] = useState<string[]>([]);
  const searchTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(0);

  useEffect(() => () => clearTimeout(searchTimer.current), []);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => setSearch(value), 350);
  };

  const fetchCompetitors = useCallback(async (nextPage: number, append = false) => {
    // Only the newest request may fill the list, so a slow answer can't replace the filters picked after it.
    const request = ++latest.current;
    const setter = append ? setLoadingMore : setLoading;
    setter(true);
    setFailed(false);
    try {
      const params: Record<string, string> = { page: String(nextPage) };
      if (search) params.search = search;
      if (beltFilter) params.belt_rank = beltFilter;
      if (countryFilter) params.country_code = countryFilter;
      const data = await api.getCompetitors(params);
      if (request !== latest.current) return;
      setCompetitors(shown => append ? [...shown, ...data.competitors] : data.competitors);
      setTotal(data.total);
      if (!search && !beltFilter && !countryFilter) setEveryone(data.total);
      setPage(nextPage);
      if (data.available_countries) setCountries(data.available_countries);
    } catch {
      if (request === latest.current) setFailed(true);
    } finally {
      if (request === latest.current) { setLoading(false); setLoadingMore(false); }
    }
  }, [search, beltFilter, countryFilter]);

  useEffect(() => { void fetchCompetitors(1); }, [fetchCompetitors]);

  // From the first letter typed until the new list is in, the old one must not grow.
  const replacing = loading || searchInput !== search;
  const hasFilters = !!(search || beltFilter || countryFilter);
  const clear = () => { clearTimeout(searchTimer.current); setSearchInput(''); setSearch(''); setBeltFilter(''); setCountryFilter(''); };

  return (
    <>
      <SEO
        title="Competitors"
        description="Explore athlete profiles, academies, records, and medal results from Marianas Open competitors."
        path="/competitors"
        image="/images/action-match-2.webp"
        structuredData={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Marianas Open Competitors',
            url: 'https://marianasopen.com/competitors',
            description: 'Competitor directory and athlete profiles for Marianas Open.',
          },
        ]}
      />
      <PageHead tone="on-tape" title={t('competitors.title')} intro={everyone > 0 ? t('site.athleteTotal', { count: everyone, formatted: formatNumber(everyone, i18n.language) }) : t('competitors.subtitle')}>
        <div className="mt-7 grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr] lg:gap-3">
          <label className="relative col-span-2 block lg:col-span-1">
            <span className="sr-only">{t('competitors.searchPlaceholder')}</span>
            <Search size={21} className="absolute top-1/2 left-4 -translate-y-1/2" aria-hidden="true" />
            <input type="search" value={searchInput} onChange={event => handleSearchChange(event.target.value)} placeholder={t('competitors.searchPlaceholder')} className="field border-ink pl-12" />
          </label>
          <select aria-label={t('competitors.allBelts')} value={beltFilter} onChange={event => setBeltFilter(event.target.value)} className="field">
            <option value="">{t('competitors.allBelts')}</option>
            {['white', 'blue', 'purple', 'brown', 'black'].map(belt => <option key={belt} value={belt}>{t(`watch.belt.${belt}`)}</option>)}
          </select>
          <select aria-label={t('competitors.allCountries')} value={countryFilter} onChange={event => setCountryFilter(event.target.value)} className="field">
            <option value="">{t('competitors.allCountries')}</option>
            {countries.map(code => <option key={code} value={code}>{COUNTRY_CODE_KEYS[code] ? t(COUNTRY_CODE_KEYS[code]) : code}</option>)}
          </select>
        </div>
        {hasFilters && (
          <p className="mt-2 flex flex-wrap items-center gap-x-5">
            <span role="status">{formatNumber(total, i18n.language)} {t('competitors.results')}</span>
            <button type="button" onClick={clear} className="textlink">{t('competitors.clearFilters')}</button>
          </p>
        )}
      </PageHead>

      <section className="on-gi" aria-busy={loading}>
        {loading && !competitors.length ? <Busy className="min-h-[80rem]" /> : (
          <div className="wrap min-h-[40rem] pt-4 pb-16 lg:pt-8 lg:pb-24">
            {failed ? <LoadProblem retry={() => void fetchCompetitors(1)} /> : competitors.length === 0 ? (
              <p className="py-10 text-xl font-bold">{t('competitors.noResults')}</p>
            ) : (
              <>
                <ul className="grid gap-x-12 md:grid-cols-2 xl:grid-cols-3">{competitors.map(competitor => <CompetitorRow key={competitor.id} competitor={competitor} />)}</ul>
                {competitors.length < total && (
                  <button type="button" onClick={() => void fetchCompetitors(page + 1, true)} disabled={replacing || loadingMore} className="btn btn-ink mt-8 w-full disabled:opacity-60">
                    {t('academies.more', { shown: formatNumber(competitors.length, i18n.language), total: formatNumber(total, i18n.language) })}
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
