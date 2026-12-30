import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import SEO from '../components/SEO';
import { MAT_SEAMS } from '../components/site/matShapes';

export default function NotFoundPage() {
  const { t } = useTranslation();
  return (
    <section className="mat" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties}>
      <SEO title="Page Not Found" description="The requested Marianas Open page could not be found." noindex />
      <div className="mat-floor">
        <div className="wrap flex min-h-[34rem] flex-col items-start justify-center py-16">
          <h1 className="display text-[7.5rem] text-line lg:text-[14rem]">404</h1>
          <p className="mt-2 text-2xl font-extrabold">{t('notFound.message')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/" className="btn btn-line">{t('notFound.backHome')}</Link>
            <Link to="/calendar" className="btn btn-outline">{t('nav.calendar')}</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
