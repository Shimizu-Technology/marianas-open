import type { CSSProperties } from 'react';
import SEO from '../components/SEO';
import { MAT_SEAMS } from '../components/site/matShapes';
import { PhotoOpening, SectionTitle, Unbroken, fitWords } from '../components/site/ui';
import { useOrg } from '../contexts/OrganizationContext';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { useSiteContent } from '../hooks/useSiteContent';
import { getImageUrl, useSiteImages } from '../hooks/useSiteImages';
import { getOrganizationSchema } from '../lib/seo';

const TIMELINE = ['2007', '2015', '2019', '2023', '2025', '2026'];

export default function AboutPage() {
  const { t } = usePublicCopy();
  const { t: sc } = useSiteContent();
  const org = useOrg();
  const { images, loading } = useSiteImages();
  // The picture staff choose for this page.
  const chosenImage = getImageUrl(images, 'about', '/images/site/guard-1280.webp');
  const title = t('about.heroTitle');
  const stats = [
    { value: t('stats.competitors'), label: t('stats.competitorsLabel') },
    { value: t('stats.countries'), label: t('stats.countriesLabel') },
    { value: t('stats.prizePool'), label: t('stats.prizePoolLabel') },
    { value: t('stats.since'), label: t('stats.sinceLabel') },
  ];

  return (
    <>
      <SEO
        title="About"
        description="Learn the story of Marianas Open, the international Brazilian Jiu-Jitsu championship built in Guam and connected to competitors across Asia-Pacific."
        path="/about"
        image="/images/site/ceremony-1280.webp"
        structuredData={[getOrganizationSchema()]}
      />
      <PhotoOpening src="/images/site/ceremony-800.webp" srcSet={[480, 800, 1280].map(width => `/images/site/ceremony-${width}.webp ${width}w`).join(', ')} alt={t('site.ceremonyAlt')}>
        <h1 className="display event-title" style={{ '--fit': fitWords(title, 9.5) } as CSSProperties}><Unbroken text={title} /></h1>
        <p className="mt-4 max-w-lg text-lg text-mist lg:text-xl">{t('about.heroSubtitle')}</p>
      </PhotoOpening>

      <section className="on-gi band">
        <div className="wrap grid gap-12 lg:grid-cols-[1.6fr_1fr] lg:gap-20">
          <div>
            <SectionTitle>{t('about.storyTitle')}</SectionTitle>
            <p className="mt-6 text-xl leading-relaxed font-semibold lg:text-2xl">{t('about.p1')}</p>
            {['p2', 'p3', 'p4', 'p5'].map(key => <p key={key} className="mt-5 text-lg text-slate">{t(`about.${key}`)}</p>)}
          </div>
          <dl className="grid grid-cols-2 content-start gap-x-8 lg:grid-cols-1">
            {stats.map(stat => (
              <div key={stat.label} className="flex flex-col-reverse justify-end border-t-2 border-ink pt-3 pb-7">
                <dt className="leading-snug font-semibold text-slate">{stat.label}</dt>
                <dd className="display text-[2.25rem] lg:text-[3.25rem]">{stat.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div className="aspect-[3/2] bg-ink-2 lg:aspect-[21/9]">{!loading && <img src={chosenImage} alt="" loading="lazy" className="h-full w-full object-cover" />}</div>

      <section className="mat" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties}>
        <div className="mat-floor">
          <div className="wrap band">
            <SectionTitle>{t('about.timelineTitle')}</SectionTitle>
            <ol className="mt-8 lg:mt-12">
              {TIMELINE.map(year => (
                <li key={year} className="grid gap-x-10 gap-y-1 border-t-2 border-white/40 py-5 sm:grid-cols-[13rem_1fr] sm:items-baseline lg:py-7">
                  <span className="display text-[2.5rem] text-line lg:text-6xl">{year}</span>
                  <span className="text-lg font-semibold lg:text-2xl">{t(`about.timeline${year}`)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section id="federation" aria-labelledby="federation-title" className="on-tape scroll-mt-20">
        <div className="wrap band">
          <p className="font-bold">{t('about.federation.eyebrow')}</p>
          <h2 id="federation-title" className="mt-1 max-w-4xl text-[2rem] leading-[1.08] font-extrabold tracking-tight lg:text-5xl">{t('about.federation.title')}</h2>
          <div className="mt-8 grid gap-x-16 gap-y-8 lg:mt-12 lg:grid-cols-[1.6fr_1fr]">
            <div className="space-y-5 text-lg text-slate">
              <p className="font-semibold text-ink">{t('about.federation.intro')}</p>
              {['p1', 'p2', 'p3', 'p4', 'p5', 'p6', 'p7'].map(key => <p key={key}>{t(`about.federation.${key}`)}</p>)}
              <p className="border-t-2 border-ink pt-5 font-extrabold text-ink">{t('about.federation.signature')}<span className="block font-semibold">{t('about.federation.tagline')}</span></p>
            </div>
            <aside className="order-first lg:order-none">
              <figure>
                <img src="/images/about/msjjf-general-assembly-2026.jpg" alt={t('about.federation.photoAlt')} width={1200} height={800} loading="lazy" className="aspect-[3/2] w-full object-cover" />
                <figcaption className="mt-2 text-slate">{t('about.federation.photoCaption')}</figcaption>
              </figure>
              <p className="mt-6 text-2xl leading-snug font-extrabold">{t('about.federation.pullQuote')}</p>
              <ul className="mt-4 divide-y divide-seam border-y border-seam font-semibold">
                {['factGuam', 'factIndependent', 'factInternational'].map(key => <li key={key} className="py-3">{t(`about.federation.${key}`)}</li>)}
              </ul>
            </aside>
          </div>
        </div>
      </section>

      <section className="on-line">
        <div className="wrap grid gap-6 py-14 lg:grid-cols-2 lg:items-end lg:py-20">
          <div>
            <SectionTitle>{t('about.contactTitle')}</SectionTitle>
            <p className="mt-4 text-lg">{t('about.contactDesc')}</p>
          </div>
          <div className="flex flex-col items-start text-xl font-extrabold">
            {org.contact_email && <a href={`mailto:${org.contact_email}`} className="textlink">{org.contact_email}</a>}
            {org.phone && <a href={`tel:${org.phone.replace(/[^\d+]/g, '')}`} className="textlink">{org.phone}</a>}
            <span className="py-2 font-semibold">{sc('contact_location', 'Guam, USA')}</span>
          </div>
        </div>
      </section>
    </>
  );
}
