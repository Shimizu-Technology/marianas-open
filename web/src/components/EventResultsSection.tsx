import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight, Search } from 'lucide-react';
import CountryFlag from './CountryFlag';
import Belt from './site/Belt';
import DivisionName from './site/DivisionName';
import { MedalDot, Placement } from './site/Medals';
import { SectionTitle } from './site/ui';
import { api } from '../services/api';
import type { EventResultDivision, EventResultsSummary } from '../services/api';
import { useAcademyPaths } from '../hooks/useAcademyPaths';
import { beltName, weightName } from '../utils/labels';

const PAGE = 24;
const fold = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const BELTS = ['white', 'gray', 'yellow', 'orange', 'green', 'blue', 'purple', 'brown', 'black'];

/** A result without a linked athlete still has a page, found by the result itself. */
const athletePath = (result: { id: number; competitor_id: number | null }) => result.competitor_id ? `/competitors/${result.competitor_id}` : `/competitors/profile?result_id=${result.id}`;

function Division({ division, academyPath }: { division: EventResultDivision; academyPath: ReturnType<typeof useAcademyPaths> }) {
  const rows = [...division.results].sort((a, b) => a.placement - b.placement);
  return (
    <li className="min-w-0 pb-9">
      <h3 className="flex items-baseline gap-3 border-b-2 border-ink pb-2 text-lg leading-snug font-extrabold">
        <Belt rank={rows[0]?.belt_rank} />
        <span className="min-w-0 [overflow-wrap:anywhere]"><DivisionName name={division.division} /></span>
      </h3>
      <ol>
        {rows.map(result => {
          const team = academyPath(result.academy_id);
          return (
            <li key={result.id} className="flex items-center gap-3 border-b border-seam py-1">
              <Placement placement={result.placement} />
              <div className="min-w-0 flex-1 leading-snug">
                <Link to={athletePath(result)} className="flex min-h-11 items-end pb-1 font-bold underline-offset-4 [overflow-wrap:anywhere] hover:underline">{result.competitor_name}</Link>
                {result.academy && (team
                  ? <Link to={team} className="flex min-h-11 items-start pt-0.5 text-[0.9375rem] text-slate underline-offset-4 [overflow-wrap:anywhere] hover:underline">{result.academy}</Link>
                  : <p className="min-h-11 pt-0.5 text-[0.9375rem] text-slate [overflow-wrap:anywhere]">{result.academy}</p>)}
              </div>
              {result.country_code && <CountryFlag code={result.country_code} className="h-4 w-6" />}
            </li>
          );
        })}
      </ol>
    </li>
  );
}

interface EventResultsSectionProps {
  eventSlug: string;
  sourceUrls?: string[];
  importedAt?: string | null;
  onReady?: (eventSlug: string) => void;
}

export default function EventResultsSection({ eventSlug, sourceUrls, onReady }: EventResultsSectionProps) {
  const { t } = useTranslation();
  const [results, setResults] = useState<EventResultDivision[]>([]);
  const [summary, setSummary] = useState<EventResultsSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [search, setSearch] = useState('');
  const [belt, setBelt] = useState('');
  const [gender, setGender] = useState('');
  const [weight, setWeight] = useState('');
  const [shown, setShown] = useState(PAGE);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(false);
    Promise.all([
      api.getEventResults(eventSlug),
      api.getEventResultsSummary(eventSlug).catch(() => null),
    ]).then(([res, sum]) => {
      if (cancelled) return;
      setResults(res);
      setSummary(sum);
    }).catch(() => { if (!cancelled) setError(true); }).finally(() => {
      if (cancelled) return;
      setLoading(false);
      onReady?.(eventSlug);
    });
    return () => { cancelled = true; };
  }, [eventSlug, onReady]);

  const options = useMemo(() => {
    const rows = results.flatMap(division => division.results);
    const unique = (values: (string | null | undefined)[]) => [...new Set(values.filter((value): value is string => !!value))].sort();
    return {
      belts: unique(rows.map(row => row.belt_rank)).sort((a, b) => BELTS.indexOf(a) - BELTS.indexOf(b)),
      genders: unique(rows.map(row => row.gender)),
      weights: unique(rows.map(row => row.weight_class)),
    };
  }, [results]);

  const filtered = useMemo(() => {
    const words = fold(search).split(/\s+/).filter(Boolean);
    if (!words.length && !belt && !gender && !weight) return results;
    return results.map(division => ({
      ...division,
      results: division.results.filter(row => {
        const text = fold(`${row.competitor_name} ${row.academy ?? ''}`);
        return words.every(word => text.includes(word))
          && (!belt || row.belt_rank === belt) && (!gender || row.gender === gender) && (!weight || row.weight_class === weight);
      }),
    })).filter(division => division.results.length > 0);
  }, [results, search, belt, gender, weight]);

  const label = (value: string) => value.replace(/[_-]+/g, ' ').replace(/^\w/, char => char.toUpperCase());
  // The summary only names its academies, so their numbers come from the results themselves.
  const academyIds = useMemo(() => new Map(results.flatMap(division => division.results).flatMap(row => row.academy_id
    ? [[row.raw_academy, row.academy_id] as const, [row.academy, row.academy_id] as const] : [])), [results]);
  const academyPath = useAcademyPaths([...academyIds.values()]);
  const pick = (change: () => void) => { change(); setShown(PAGE); };

  if (loading) return <div className="on-gi min-h-[60rem]" role="status" aria-label={t('common.loading')} />;

  if (error || results.length === 0) {
    return (
      <section className="on-gi band">
        <div className="wrap">
          <SectionTitle>{t('results.title')}</SectionTitle>
          <p className="mt-5 max-w-2xl text-lg text-slate">{t(error ? 'season.resultsUnavailable' : 'results.noResults')}</p>
          <Sources urls={sourceUrls} />
        </div>
      </section>
    );
  }

  const stats = summary && [
    { label: t('site.placings'), value: summary.total_results },
    { label: t('results.divisions'), value: summary.divisions },
    { label: t('results.countries'), value: summary.countries },
    { label: t('results.academies'), value: summary.academies },
  ];
  const golds = Object.entries(summary?.belt_breakdown ?? {}).filter(([, count]) => count > 0).sort(([a], [b]) => BELTS.indexOf(b) - BELTS.indexOf(a));
  const mostGolds = Math.max(1, ...golds.map(([, count]) => count));

  return (
    <section className="on-gi band">
      <div className="wrap">
        <SectionTitle>{t('results.title')}</SectionTitle>
        {stats && (
          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-4 sm:flex sm:gap-x-12">
            {stats.map(stat => (
              <div key={stat.label} className="flex flex-col-reverse justify-end">
                <dt className="font-semibold text-slate">{stat.label}</dt>
                <dd className="display text-[2rem] tabular-nums lg:text-[2.75rem]">{stat.value}</dd>
              </div>
            ))}
          </dl>
        )}

        <div className="mt-9 grid grid-cols-2 gap-2 lg:grid-cols-[2fr_1fr_1fr_1.2fr] lg:gap-3">
          <label className="relative col-span-2 block lg:col-span-1">
            <span className="sr-only">{t('results.searchPlaceholder')}</span>
            <Search size={21} className="absolute top-1/2 left-4 -translate-y-1/2" aria-hidden="true" />
            <input type="search" value={search} onChange={event => pick(() => setSearch(event.target.value))} placeholder={t('results.searchPlaceholder')} className="field border-ink pl-12" />
          </label>
          <select aria-label={t('results.allBelts')} value={belt} onChange={event => pick(() => setBelt(event.target.value))} className="field">
            <option value="">{t('results.allBelts')}</option>
            {options.belts.map(value => <option key={value} value={value}>{beltName(value, t)}</option>)}
          </select>
          <select aria-label={t('results.allGenders')} value={gender} onChange={event => pick(() => setGender(event.target.value))} className="field">
            <option value="">{t('results.allGenders')}</option>
            {options.genders.map(value => <option key={value} value={value}>{t(`results.${value}`, label(value))}</option>)}
          </select>
          <select aria-label={t('results.allWeights')} value={weight} onChange={event => pick(() => setWeight(event.target.value))} className="field col-span-2 lg:col-span-1">
            <option value="">{t('results.allWeights')}</option>
            {options.weights.map(value => <option key={value} value={value}>{weightName(value, t)}</option>)}
          </select>
        </div>
        <p className="mt-3 text-slate" role="status">{t('results.divisions')}: <strong className="text-ink">{filtered.length}</strong></p>

        <div className="mt-8 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_20rem] xl:grid-cols-[1fr_22rem]">
          <div className="min-w-0">
            {filtered.length === 0 ? <p className="py-6 text-xl font-bold">{t('results.noMatchingResults')}</p> : (
              <ul className="grid items-start gap-x-10 md:grid-cols-2">{filtered.slice(0, shown).map(division => <Division key={division.division} division={division} academyPath={academyPath} />)}</ul>
            )}
            {filtered.length > shown && <button type="button" onClick={() => setShown(count => count + PAGE)} className="btn btn-ink w-full">{t('season.loadMore')} ({filtered.length - shown})</button>}
            <Sources urls={sourceUrls} />
          </div>

          {summary && (
            <aside className="space-y-12">
              {!!summary.top_academies?.length && (
                <div>
                  <h3 className="text-2xl font-extrabold">{t('results.topAcademies')}</h3>
                  <table className="mt-4 w-full text-left">
                    <thead><tr className="border-b-2 border-ink text-[0.9375rem]">
                      <th className="sr-only">{t('results.academies')}</th>
                      {[1, 2, 3].map(place => <th key={place} className="w-10 pb-2 text-center"><span className="sr-only">{t(['results.gold', 'results.silver', 'results.bronze'][place - 1])}</span><MedalDot place={place} /></th>)}
                    </tr></thead>
                    <tbody>{summary.top_academies.slice(0, 10).map(academy => (
                      <tr key={academy.name} className="border-b border-seam">
                        <td className="pr-3 leading-snug font-bold [overflow-wrap:anywhere]">{academyPath(academyIds.get(academy.name))
                          ? <Link to={academyPath(academyIds.get(academy.name))!} className="flex min-h-11 items-center underline-offset-4 hover:underline">{academy.name}</Link>
                          : <span className="flex min-h-11 items-center">{academy.name}</span>}</td>
                        {[academy.gold, academy.silver, academy.bronze].map((count, i) => <td key={i} className="text-center tabular-nums">{count}</td>)}
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              )}
              {golds.length > 0 && (
                <div>
                  <h3 className="text-2xl font-extrabold">{t('site.goldsByBelt')}</h3>
                  <ul className="mt-4 space-y-3">{golds.map(([rank, count]) => (
                    <li key={rank} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3">
                      <span className="font-semibold">{beltName(rank, t)}</span>
                      <span className="h-4 rounded-sm border border-ink/25" style={{ width: `${(count / mostGolds) * 100}%`, background: { white: '#fff', blue: '#1f57c4', purple: '#6b32b0', brown: '#6f4423', black: '#14161c' }[rank] ?? '#9aa0ab' }} />
                      <span className="text-right font-bold tabular-nums">{count}</span>
                    </li>
                  ))}</ul>
                </div>
              )}
            </aside>
          )}
        </div>
      </div>
    </section>
  );
}

function Sources({ urls }: { urls?: string[] }) {
  const { t } = useTranslation();
  if (!urls?.length) return null;
  return (
    <p className="mt-6 flex flex-wrap items-center gap-x-5 text-slate">
      <span>{t('results.sourcedFrom')}</span>
      {urls.map((url, i) => <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="textlink text-ink">ASJJF.org{urls.length > 1 ? ` (${i + 1})` : ''}<ArrowUpRight size={17} aria-hidden="true" /></a>)}
    </p>
  );
}
