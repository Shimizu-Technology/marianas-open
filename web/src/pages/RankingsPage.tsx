import { useCallback, useState } from 'react';
import { ArrowUpRight, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { divisionLabel } from '../components/rankings/divisionLabel';
import { useSearchParams } from 'react-router-dom';
import SEO from '../components/SEO';
import { officialRankingsApi } from '../services/officialRankingsApi';
import { useRankingRequest } from '../components/rankings/useRankingRequest';
import DivisionPicker, { selectDivision } from '../components/rankings/DivisionPicker';
import RankingState from '../components/rankings/RankingState';
import { getDateLocale } from '../utils/dateLocale';
import RankingEntries from '../components/rankings/RankingEntries';
import { PageHead } from '../components/site/ui';

export default function RankingsPage() {
  const { t, i18n } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  const [filters, setFilters] = useSearchParams();
  const catalog = useRankingRequest(useCallback((signal: AbortSignal) => officialRankingsApi.getLists(signal), []));
  const seasons = catalog.data?.seasons ?? [];
  const requestedYear = Number(filters.get('season'));
  const season = seasons.includes(requestedYear) ? requestedYear : catalog.data?.current_season;
  const discipline = filters.get('discipline') === 'nogi' ? 'nogi' : 'gi';
  const kind = filters.get('kind') === 'team' ? 'team' : 'individual';
  const lists = catalog.data?.lists.filter(l => l.season_year === season && l.discipline === discipline && l.kind === kind) ?? [];
  const categories = [...new Set(lists.filter(l => l.status === 'available').map(l => l.category))];
  const category = categories.includes(filters.get('category') as 'adult' | 'kids') ? filters.get('category')! : categories.includes('adult') ? 'adult' : categories[0];
  const list = lists.find(l => l.category === category) ?? lists.find(l => l.category === 'adult') ?? lists[0];
  const listId = Number(list?.id);
  const listAvailable = list?.status === 'available';
  const divisionRequest = useCallback((signal: AbortSignal) => officialRankingsApi.getDivisions(listId, signal), [listId]);
  const divisions = useRankingRequest(listAvailable && kind === 'individual' ? divisionRequest : null);
  const division = selectDivision(divisions.data?.divisions ?? [], filters);
  const divisionId = Number(division?.id);
  const parsedPage = Number(filters.get('page') || 1);
  const page = Number.isSafeInteger(parsedPage) && parsedPage > 0 ? parsedPage : 1;
  const entryRequest = useCallback((signal: AbortSignal) => officialRankingsApi.getEntries(listId, kind === 'individual' ? divisionId : undefined, page, signal), [listId, kind, divisionId, page]);
  const entries = useRankingRequest(listAvailable && (kind === 'team' || division?.status === 'available') ? entryRequest : null);

  function update(values: Record<string, string>) {
    const next = new URLSearchParams(filters);
    // Write resolved defaults too, so copied links and back navigation retain context.
    if (season) next.set('season', String(season));
    next.set('discipline', discipline);
    next.set('kind', kind);
    if (list) next.set('category', list.category);
    if (division) {
      next.set('gender', division.gender); next.set('age', division.age_group); next.set('belt', division.belt);
    }
    if (!('page' in values)) next.delete('page');
    if (!('division_id' in values) && !('page' in values)) next.delete('division_id');
    Object.entries(values).forEach(([key, value]) => next.set(key, value));
    setFilters(next);
  }

  const selection = [t(`officialRankings.${discipline}`), t(`officialRankings.${kind}`), ...(kind === 'team' ? (list ? [t(`officialRankings.${list.category}`)] : [])
    : division ? [division.gender, division.age_group, division.belt].map(value => divisionLabel(value, t)) : [])];
  const synced = kind === 'individual' && division ? division.last_synced_at : list?.last_synced_at;
  const syncedAt = synced ? new Date(synced) : null;
  const state = catalog.loading ? 'loading' : catalog.error ? 'error'
    : !list ? 'unavailable' : list.status !== 'available' ? list.status
      : divisions.loading ? 'loading' : divisions.error ? 'error'
        : kind === 'individual' && !division ? 'empty'
          : kind === 'individual' && division?.status !== 'available' ? division!.status
            : entries.loading ? 'loading' : entries.error ? 'error' : !entries.data?.entries.length ? 'empty' : null;
  const retry = catalog.error ? catalog.retry : divisions.error ? divisions.retry : entries.retry;

  return <>
    <SEO title={t('officialRankings.seoTitle')} description={t('officialRankings.subtitle')} path="/rankings" image="/images/podium-1.webp" />
    <PageHead tone="mat" title={t('site.rankingsTitle')}>
      <p className="mt-3 flex min-h-11 flex-wrap items-center gap-x-5 text-[0.9375rem] font-semibold">
        {season && <span>{t('site.rankingsCredit', { year: season })}</span>}
        {list && <a href={list.source_url} target="_blank" rel="noopener noreferrer" className="textlink">{t('officialRankings.source')}<ArrowUpRight size={17} aria-hidden="true" /></a>}
      </p>
    </PageHead>
    {catalog.data && <section aria-label={t('officialRankings.filters')} className="on-tape">
      <div className="wrap py-3 lg:py-7">
        <button type="button" aria-expanded={choosing} aria-controls="ranking-filters" onClick={() => setChoosing(open => !open)} className="flex min-h-12 w-full items-center gap-3 text-left leading-snug lg:hidden">
          <span className="min-w-0 flex-1 font-extrabold">{selection.join('\u00a0· ')}</span>
          <span className="flex shrink-0 items-center gap-1.5 font-bold underline decoration-2 underline-offset-4">{t('site.changeFilters')}<ChevronDown size={18} aria-hidden="true" className={choosing ? 'rotate-180' : ''} /></span>
        </button>
        <div id="ranking-filters" className={`${choosing ? 'grid' : 'hidden'} gap-4 pt-3 pb-4 lg:grid lg:items-end lg:gap-5 lg:p-0 ${kind === 'individual' ? 'lg:grid-cols-[7rem_10rem_16rem_1fr]' : 'lg:grid-cols-[7rem_10rem_16rem_16rem]'}`}>
          <label className="font-semibold"><span className="mb-1.5 block">{t('officialRankings.season')}</span>
            <select value={season ?? ''} onChange={e => update({ season: e.target.value })} className="field">
              {seasons.map(year => <option key={year} value={year}>{year}</option>)}
            </select>
          </label>
          {([
            { key: 'discipline', value: discipline, options: ['gi', 'nogi'] },
            { key: 'kind', value: kind, options: ['individual', 'team'] },
          ] as const).map(control => <fieldset key={control.key} className="min-w-0"><legend className="mb-1.5 font-semibold">{t(`officialRankings.${control.key}`)}</legend>
            <div className="choices bg-white">{control.options.map(option => <button key={option} type="button" aria-pressed={option === control.value} onClick={() => update({ [control.key]: option })}>{t(`officialRankings.${option}`)}</button>)}</div>
          </fieldset>)}
          {kind === 'team' && categories.length > 1 && <fieldset className="min-w-0"><legend className="mb-1.5 font-semibold">{t('officialRankings.category')}</legend>
            <div className="choices bg-white">{categories.map(value => <button key={value} type="button" aria-pressed={value === list?.category} onClick={() => update({ category: value })}>{t(`officialRankings.${value}`)}</button>)}</div>
          </fieldset>}
          {kind === 'individual' && division && <DivisionPicker divisions={divisions.data!.divisions} selected={division} onChange={update} />}
        </div>
      </div>
    </section>}
    <section aria-label={t('officialRankings.standings')} aria-busy={state === 'loading'} className="on-gi">
      <div className="wrap min-h-[36rem] pt-4 pb-16 lg:pt-10 lg:pb-24">
        <h2 className={`border-b-2 border-ink pb-3 text-2xl leading-tight font-extrabold md:border-0 md:pb-2 ${list ? '' : 'sr-only'}`}><span className="sr-only lg:not-sr-only">{list ? selection.join(' · ') : t('officialRankings.standings')}</span></h2>
        {state ? <RankingState state={state} retry={retry} /> : <RankingEntries entries={entries.data!.entries} team={kind === 'team'} />}
        {!entries.error && entries.data && (page > 1 || page * entries.data.per_page < entries.data.total) && <nav aria-label={t('officialRankings.pagination')} className="mt-6 flex items-center justify-between gap-3">
          <button type="button" className="btn btn-ink disabled:invisible" disabled={page <= 1} onClick={() => update({ page: String(page - 1) })}>{t('officialRankings.previous')}</button>
          <span className="font-semibold">{t('officialRankings.page', { page })}</span>
          <button type="button" className="btn btn-ink disabled:invisible" disabled={page * entries.data.per_page >= entries.data.total} onClick={() => update({ page: String(page + 1) })}>{t('officialRankings.next')}</button>
        </nav>}
        {list && <div className="mt-10 max-w-2xl text-[0.9375rem] text-slate">
          <p>{t('officialRankings.subtitle')}</p>
          <p className="mt-1">{syncedAt && !Number.isNaN(syncedAt.getTime()) ? t('officialRankings.lastSync', { date: syncedAt.toLocaleString(getDateLocale(i18n.language)) }) : t('officialRankings.neverSynced')}</p>
        </div>}
      </div>
    </section>
  </>;
}
