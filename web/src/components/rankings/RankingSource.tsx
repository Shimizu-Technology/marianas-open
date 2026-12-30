import { getDateLocale } from '../../utils/dateLocale';
import { useTranslation } from 'react-i18next';
import { ArrowUpRight } from 'lucide-react';
import type { OfficialRankingList } from '../../services/officialRankingsApi';

export default function RankingSource({ list, syncedAt = list.last_synced_at }: { list: OfficialRankingList; syncedAt?: string | null }) {
  const { t, i18n } = useTranslation();
  const date = syncedAt ? new Date(syncedAt) : null;
  return <div className="flex flex-wrap items-center gap-x-5 text-[0.9375rem]">
    <a href={list.source_url} target="_blank" rel="noopener noreferrer" className="textlink">
      {t('officialRankings.source')} <ArrowUpRight size={17} aria-hidden="true" />
    </a>
    <span>{date && !Number.isNaN(date.getTime())
      ? t('officialRankings.lastSync', { date: date.toLocaleString(getDateLocale(i18n.language)) })
      : t('officialRankings.neverSynced')}</span>
  </div>;
}
