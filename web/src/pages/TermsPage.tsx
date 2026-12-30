import { useTranslation } from 'react-i18next';
import SEO from '../components/SEO';
import { PageHead } from '../components/site/ui';

const sections = [
  'refund',
  'liability',
  'injury',
  'medical',
  'media',
  'health',
  'organizer',
  'changes',
  'headCoach',
  'verification',
  'denial',
  'dispute',
  'minor',
] as const;

export default function TermsPage() {
  const { t } = useTranslation();
  return (
    <>
      <SEO
        title="Terms and Conditions"
        description="Read Marianas Open terms, competitor conditions, organizer notices, and event participation policies."
        path="/terms"
        image="/images/hero-podium.jpg"
      />
      <PageHead tone="on-tape" title={t('terms.title')} intro={t('terms.lastUpdated')} />
      <section className="on-gi">
        <div className="wrap pt-10 pb-16 lg:pt-14 lg:pb-24">
          <ol className="max-w-3xl">
            {sections.map((key, i) => (
              <li key={key} className="grid grid-cols-[2.75rem_1fr] border-b border-seam py-6 first:pt-0">
                <span aria-hidden="true" className="text-lg font-extrabold tabular-nums">{i + 1}</span>
                <p>{t(`terms.${key}`)}</p>
              </li>
            ))}
          </ol>
          <p className="mt-8 max-w-3xl text-slate">{t('terms.organizerNotice')}</p>
        </div>
      </section>
    </>
  );
}
