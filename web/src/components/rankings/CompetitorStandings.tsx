import { formatNumber } from '../../utils/numbers';
import { useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { divisionLabel } from './divisionLabel';
import { officialRankingsApi } from '../../services/officialRankingsApi';
import { useRankingRequest } from './useRankingRequest';
import RankingState from './RankingState';
import RankingSource from './RankingSource';

/** "[GI] Female Purple Adult 18 Light" as a ranking division. The newest result of each discipline, so the link stays right if standings fail. */
function rankingDivisions(names: string[]) {
  const found = new Map<string, { discipline: 'gi' | 'nogi'; gender: string; belt: string; age: string }>();
  for (const name of names) {
    const match = name.match(/^\[(NO-?GI|GI)\]\s+(male|female)\s+([a-z]+)\s+((?:adult|master|juvenile|kid)\s+\d+)\b/i);
    if (!match) continue;
    const discipline = /no/i.test(match[1]) ? 'nogi' : 'gi';
    if (!found.has(discipline)) found.set(discipline, { discipline, gender: match[2], belt: match[3], age: match[4] });
  }
  return [...found.values()];
}

export default function CompetitorStandings({ competitorId, divisions = [] }: { competitorId?: number; divisions?: string[] }) {
  const { t, i18n } = useTranslation();
  const request = useCallback((signal: AbortSignal) => officialRankingsApi.getStandings(competitorId!, signal), [competitorId]);
  const standings = useRankingRequest(competitorId ? request : null);
  return <section>
    <div className="border-b-2 border-ink pb-3">
      <h2 className="text-2xl font-extrabold">{standings.data ? t('officialRankings.profileTitle', { year: standings.data.season_year }) : t('officialRankings.currentStandings')}</h2>
    </div>
    {!competitorId ? <RankingState state="unmatched" />
      : standings.loading ? <RankingState state="loading" />
        : standings.error ? <>
          <RankingState state="error" retry={standings.retry} />
          {rankingDivisions(divisions).map(({ discipline, gender, age, belt }) => (
            <Link key={discipline} to={`/rankings?${new URLSearchParams({ discipline, kind: 'individual', gender, age, belt })}`} className="flex min-h-11 items-center font-bold underline decoration-2 underline-offset-4 hover:text-mat">
              {t('site.seeDivision', { division: [t(`officialRankings.${discipline}`), ...[gender, age, belt].map(value => divisionLabel(value, t))].join(' · ') })}
            </Link>
          ))}
        </>
          : !standings.data?.standings.length ? <RankingState state="noStanding" />
            : <ul className="divide-y divide-seam">{standings.data.standings.map(standing => {
              const { list, division } = standing;
              const query = new URLSearchParams({ season: String(list.season_year), discipline: list.discipline, kind: 'individual', category: list.category, division_id: String(division.id), gender: division.gender, age: division.age_group, belt: division.belt });
              return <li key={`${list.id}-${division.id}`} className="py-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-slate">{t(`officialRankings.${list.discipline}`)}</p>
                    <Link to={`/rankings?${query}`} className="flex min-h-11 items-center text-lg font-bold break-words underline decoration-2 underline-offset-4 hover:text-mat">
                      {[division.gender, division.age_group, division.belt].map(value => divisionLabel(value, t)).join(' · ')}
                    </Link>
                  </div>
                  <dl className="flex shrink-0 gap-5 text-right">
                    <div><dt className="text-[0.9375rem] text-slate">{t('officialRankings.position')}</dt><dd className="text-2xl font-extrabold tabular-nums">#{formatNumber(standing.position, i18n.language)}</dd></div>
                    <div><dt className="text-[0.9375rem] text-slate">{t('officialRankings.points')}</dt><dd className="text-2xl font-extrabold tabular-nums">{formatNumber(standing.points, i18n.language)}</dd></div>
                  </dl>
                </div>
                <div className="text-slate"><RankingSource list={list} syncedAt={division.last_synced_at} /></div>
              </li>;
            })}</ul>}
  </section>;
}
