import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, FileText, Loader2 } from 'lucide-react';
import SEO from '../components/SEO';
import ScrollReveal from '../components/ScrollReveal';
import ImageWithShimmer from '../components/ImageWithShimmer';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { api, type SeasonReportSummary } from '../services/api';
import { resolveMediaUrl } from '../utils/images';

export default function SeasonReportsPage() {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const [reports, setReports] = useState<SeasonReportSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.getSeasonReports()
      .then(({ season_reports }) => { if (current) setReports(season_reports); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, []);

  return (
    <div className="mx-auto min-h-[70vh] max-w-6xl px-4 pb-24 pt-28 sm:px-6 sm:pt-32">
      <SEO
        title="Season Reports"
        description="Each Marianas Open season's tournaments, community programs and attendance, as reported by the Marianas Sports Jiu-Jitsu Federation."
        path="/reports"
      />
      <ScrollReveal>
        <p className="mb-4 inline-flex items-center gap-2 text-xs font-heading font-semibold uppercase tracking-[0.2em] text-gold-400">
          <FileText size={14} aria-hidden="true" />
          {t('reports.badge')}
        </p>
        <h1 className="font-heading text-4xl font-black uppercase leading-tight sm:text-5xl">{t('reports.indexTitle')}</h1>
        <p className="mt-4 max-w-2xl text-text-secondary sm:text-lg">{t('reports.indexDescription')}</p>
      </ScrollReveal>

      <div className="mt-12" aria-busy={!reports && !failed}>
        {failed ? (
          <p className="text-text-secondary" role="alert">{t('reports.loadError')}</p>
        ) : !reports ? (
          <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-gold" aria-label={t('common.loading')} /></div>
        ) : reports.length === 0 ? (
          <p className="text-text-secondary">{t('reports.empty')}</p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {reports.map(report => {
              const cover = resolveMediaUrl(report.cover_image_url);
              return (
                <li key={report.id}>
                  <Link to={`/reports/${report.year}`} className="group relative flex min-h-64 flex-col justify-end overflow-hidden border border-white/10 bg-surface p-6 transition-colors hover:border-gold-500/40 sm:p-8">
                    {cover && (
                      <div className="absolute inset-0" aria-hidden="true">
                        <ImageWithShimmer src={cover} alt="" className="h-full w-full object-cover opacity-40 transition-opacity duration-300 group-hover:opacity-50" loading="lazy" />
                        <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/70 to-transparent" />
                      </div>
                    )}
                    <div className="relative">
                      <p className="font-heading text-5xl font-black text-gold-500/90 tabular-nums">{report.year}</p>
                      <h2 className="mt-2 font-heading text-2xl font-bold uppercase leading-tight text-text-primary">{tf(report, 'title')}</h2>
                      {report.subtitle && <p className="mt-2 text-sm text-text-secondary">{tf(report, 'subtitle')}</p>}
                      <span className="mt-5 inline-flex items-center gap-2 text-sm font-heading font-semibold uppercase tracking-wider text-gold-400">
                        {t('reports.readReport')}
                        <ArrowRight size={14} className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
