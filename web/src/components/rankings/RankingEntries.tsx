import { formatNumber } from '../../utils/numbers';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import CountryFlag from '../CountryFlag';
import { MedalCounts } from '../site/Medals';
import type { OfficialRankingEntry } from '../../services/officialRankingsApi';

function EntryName({ entry, team }: { entry: OfficialRankingEntry; team: boolean }) {
  const name = entry.display_name || entry.name;
  const path = team ? (entry.academy_slug ? `/teams/${entry.academy_slug}` : null)
    : (entry.competitor_id ? `/competitors/${entry.competitor_id}` : null);
  return path ? <Link to={path} className="inline-flex min-h-11 items-center text-lg leading-snug font-bold underline-offset-4 [overflow-wrap:anywhere] hover:underline">{name}</Link>
    : <span className="text-lg leading-snug font-bold [overflow-wrap:anywhere]">{name}</span>;
}
function Flag({ entry }: { entry: OfficialRankingEntry }) {
  const code = entry.country_code || entry.raw_country_code;
  return code ? <CountryFlag code={code} className="h-4 w-6" /> : null;
}
function Academy({ entry }: { entry: OfficialRankingEntry }) {
  return entry.academy_slug ? <Link className="inline-flex min-h-11 items-center break-words underline-offset-4 hover:underline" to={`/teams/${entry.academy_slug}`}>{entry.academy_name}</Link> : <span className="break-words">{entry.academy_name || '—'}</span>;
}

export default function RankingEntries({ entries, team }: { entries: OfficialRankingEntry[]; team: boolean }) {
  const { t, i18n } = useTranslation();
  const place = (entry: OfficialRankingEntry) => `#${formatNumber(entry.position, i18n.language)}`;
  return <>
    <ol className="md:hidden">
      {entries.map(entry => <li key={entry.id} className="grid grid-cols-[3.75rem_1fr_auto] gap-x-2 border-b border-seam py-1.5">
        <span className="display pt-2.5 text-2xl tabular-nums" aria-label={t('officialRankings.position')}>{place(entry)}</span>
        <div className="min-w-0">
          <EntryName entry={entry} team={team} /> <Flag entry={entry} />
          {!team && <div className="leading-snug text-slate"><Academy entry={entry} /></div>}
          {!team && <MedalCounts all gold={entry.gold} silver={entry.silver} bronze={entry.bronze} className="mb-2 text-[0.9375rem]" />}
        </div>
        <div className="pt-2.5 text-right leading-tight">
          <span className="block text-lg font-extrabold tabular-nums">{formatNumber(entry.points, i18n.language)}</span>
          <span className="text-[0.9375rem] text-slate">{t('officialRankings.points')}</span>
        </div>
      </li>)}
    </ol>
    <table className="hidden w-full table-fixed text-left md:table">
      <thead className="border-b-2 border-ink text-[0.9375rem]"><tr className="[&>th]:py-3 [&>th]:pr-4 [&>th]:font-bold">
        <th className="w-28">{t('officialRankings.position')}</th>
        <th>{t(team ? 'officialRankings.team' : 'officialRankings.athlete')}</th>
        {!team && <th>{t('officialRankings.academy')}</th>}
        {!team && <th className="w-52">{t('officialRankings.medals')}</th>}
        <th className="w-28 text-right">{t('officialRankings.points')}</th>
      </tr></thead>
      <tbody>{entries.map(entry => <tr key={entry.id} className="border-b border-seam [&>td]:py-1.5 [&>td]:pr-4">
        <td className="display text-3xl tabular-nums">{place(entry)}</td>
        <td><EntryName entry={entry} team={team} /> <Flag entry={entry} /></td>
        {!team && <td className="text-slate"><Academy entry={entry} /></td>}
        {!team && <td><MedalCounts all gold={entry.gold} silver={entry.silver} bronze={entry.bronze} /></td>}
        <td className="text-right text-xl font-extrabold break-words tabular-nums">{formatNumber(entry.points, i18n.language)}</td>
      </tr>)}</tbody>
    </table>
  </>;
}
