import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2 } from 'lucide-react';
import SEO from '../components/SEO';
import SeasonReportView from '../components/reports/SeasonReportView';
import NotFoundPage from './NotFoundPage';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { api, ApiError, type SeasonReport } from '../services/api';
import { parseTextBlocks } from '../utils/textBlocks';

type LoadState = { key: string } & ({ status: 'ready'; report: SeasonReport } | { status: 'missing' } | { status: 'error' });

function describe(report: SeasonReport, subtitle: string, summary: string) {
  const first = parseTextBlocks(summary).find(block => block.type === 'paragraph');
  const text = subtitle || (first?.type === 'paragraph' ? first.text : '') || `${report.year} season report from the Marianas Open.`;
  return text.length > 160 ? `${text.slice(0, 157).trimEnd()}…` : text;
}

export default function SeasonReportPage() {
  const { year = '' } = useParams();
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<LoadState | null>(null);
  const key = `${year}:${attempt}`;

  useEffect(() => {
    let current = true;
    api.getSeasonReport(year)
      .then(({ season_report }) => { if (current) setLoaded({ key, status: 'ready', report: season_report }); })
      .catch(error => {
        if (current) setLoaded({ key, status: error instanceof ApiError && error.status === 404 ? 'missing' : 'error' });
      });
    return () => { current = false; };
  }, [year, key]);

  const state = loaded?.key === key ? loaded : { status: 'loading' as const };

  if (state.status === 'missing') return <NotFoundPage />;

  if (state.status === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <Loader2 className="h-8 w-8 animate-spin text-gold" aria-hidden="true" />
        <span className="sr-only">{t('common.loading')}</span>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 pt-16 text-center">
        <SEO title={`${year} Season Report`} path={`/reports/${year}`} noindex />
        <p className="max-w-md text-text-secondary" role="alert">{t('reports.loadError')}</p>
        <button type="button" onClick={() => setAttempt(value => value + 1)} className="mt-6 inline-flex min-h-11 items-center border border-gold-500/30 px-5 py-2 text-sm font-heading font-semibold text-gold-300 hover:bg-gold-500/10">
          {t('reports.retry')}
        </button>
      </div>
    );
  }

  const { report } = state;
  return (
    <>
      <SEO
        title={tf(report, 'title')}
        description={describe(report, tf(report, 'subtitle'), tf(report, 'summary'))}
        path={`/reports/${report.year}`}
        image={report.cover_image_url}
        type="article"
      />
      <SeasonReportView report={report} />
    </>
  );
}
