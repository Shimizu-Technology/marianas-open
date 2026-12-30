import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight } from 'lucide-react';
import SEO from '../components/SEO';
import { Busy, PageHead } from '../components/site/ui';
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
    <>
      <SEO
        title="Season Reports"
        description="Each Marianas Open season's tournaments, community programs and attendance, as reported by the Marianas Sports Jiu-Jitsu Federation."
        path="/reports"
      />
      <PageHead tone="on-ink" title={t('reports.indexTitle')} intro={t('reports.indexDescription')} />
      <section className="on-gi" aria-busy={!reports && !failed}>
        {!reports && !failed ? <Busy /> : (
          <div className="wrap min-h-[24rem] pt-10 pb-16 lg:pt-16 lg:pb-24">
            {failed ? <p className="text-xl font-bold" role="alert">{t('reports.loadError')}</p>
              : !reports?.length ? <p className="text-lg">{t('reports.empty')}</p> : (
                <ul className="space-y-12">
                  {reports.map(report => {
                    const cover = resolveMediaUrl(report.cover_image_url);
                    return (
                      <li key={report.id}>
                        <Link to={`/reports/${report.year}`} className="group grid gap-x-12 gap-y-5 lg:grid-cols-[1.4fr_1fr] lg:items-center">
                          {cover && <img src={cover} alt="" width={1200} height={800} className="aspect-[3/2] w-full bg-tape object-cover" />}
                          <span>
                            <span className="display block text-[4rem] lg:text-[7rem]">{report.year}</span>
                            <span className="mt-1 block text-2xl leading-tight font-extrabold lg:text-3xl">{tf(report, 'title')}</span>
                            {report.subtitle && <span className="mt-2 block text-lg text-slate">{tf(report, 'subtitle')}</span>}
                            <span className="btn btn-ink mt-5">{t('reports.readReport')}<ArrowRight size={19} aria-hidden="true" /></span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
          </div>
        )}
      </section>
    </>
  );
}
