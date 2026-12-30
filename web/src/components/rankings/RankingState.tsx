import { useTranslation } from 'react-i18next';

export default function RankingState({ state, retry }: {
  state: 'loading' | 'error' | 'pending' | 'unavailable' | 'empty' | 'noStanding' | 'unmatched';
  retry?: () => void;
}) {
  const { t } = useTranslation();
  return <div role={state === 'error' ? 'alert' : 'status'} className="py-8 text-lg">
    <p>{t(`officialRankings.${state}`)}</p>
    {state === 'error' && retry && <button type="button" onClick={retry} className="btn btn-ink mt-4">{t('officialRankings.retry')}</button>}
  </div>;
}
