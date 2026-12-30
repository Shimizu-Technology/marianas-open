import SEO from '../components/SEO';
import { PastYears, usePastByYear } from '../components/site/EventLists';
import { Busy, LoadProblem, PageHead } from '../components/site/ui';
import { useEvents } from '../hooks/useApi';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { useResultCounts } from '../hooks/useResultCounts';

export default function PastEventsPage() {
  const { t } = usePublicCopy();
  const { events: published, loading, error, retry } = useEvents();
  const { events, loading: countsLoading } = useResultCounts(published);
  const years = usePastByYear(events);

  return (
    <>
      <SEO
        title="Past Events"
        description="Review completed Marianas Open tournaments, past qualifier events, and championship history across Guam and Asia-Pacific."
        path="/events/past"
        image="/images/ceremony-1.webp"
        structuredData={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Marianas Open Past Events',
            url: 'https://marianasopen.com/events/past',
            description: 'Completed Marianas Open tournaments and past event archive.',
          },
        ]}
      />
      <PageHead tone="on-ink" title={t('pastEvents.title')} intro={t('pastEvents.subtitle')} />
      <section className="on-gi">
        {loading || countsLoading ? <Busy className="min-h-[80rem]" /> : (
          <div className="wrap pt-10 pb-16 lg:pt-16 lg:pb-28">
            {error && !events.length ? <LoadProblem message={t('eventDetail.loadErrorTitle')} retry={retry} />
              : years.length ? <PastYears years={years} photos /> : <p className="text-lg">{t('pastEvents.noEvents')}</p>}
          </div>
        )}
      </section>
    </>
  );
}
