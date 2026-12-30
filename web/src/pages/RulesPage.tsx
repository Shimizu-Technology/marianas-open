import { ArrowUpRight, Check } from 'lucide-react';
import SEO from '../components/SEO';
import { PageHead, SectionTitle } from '../components/site/ui';
import { useOrg } from '../contexts/OrganizationContext';
import { usePublicCopy } from '../hooks/usePublicCopy';

const ASJJF_RULES_URL = 'https://asjjf.org/main/rules?pagesType=RULE_BOOK';
const SJJIF_RULES_URL = 'https://sjjif.com/publicPages/pages?pagesType=RULE_BOOK';
const SECTION_KEYS = ['competitionFormat', 'giNoGi', 'pointsAdvantages', 'illegalTechniques', 'matchTimes'];

export default function RulesPage() {
  const { t } = usePublicCopy();
  const org = useOrg();
  const list = (key: string) => {
    const items = t(key, { returnObjects: true }) as unknown;
    return Array.isArray(items) ? items as string[] : [];
  };

  return (
    <>
      <SEO
        title="Competition Rules"
        description="Review Marianas Open competition rules, event-day guidance, rulebook resources, and competitor expectations before match day."
        path="/rules"
        image="/images/venue-mats.webp"
      />
      <PageHead tone="on-ink" title={t('rules.title', 'Competition Rules')} intro={t('rules.rulebookCopy')}>
        <a href={ASJJF_RULES_URL} target="_blank" rel="noopener noreferrer" className="btn btn-line mt-7">{t('rules.officialSourceLinkText')}<ArrowUpRight size={18} aria-hidden="true" /></a>
      </PageHead>

      <section className="on-gi">
        <div className="wrap pt-10 pb-14 lg:pt-16 lg:pb-20">
          <div className="max-w-3xl text-lg">
            <p className="text-xl leading-relaxed font-semibold">{t('rules.intro')}</p>
            <p className="mt-4 text-slate">{t('rules.note')}</p>
          </div>
          <div className="mt-12 lg:mt-16">
            {SECTION_KEYS.map(key => (
              <section key={key} className="grid gap-x-16 gap-y-4 border-t-2 border-ink py-8 lg:grid-cols-[1fr_1.6fr] lg:py-10">
                <div>
                  <h2 className="text-2xl leading-tight font-extrabold lg:text-[1.75rem]">{t(`rules.sections.${key}.title`)}</h2>
                  <p className="mt-2 text-slate">{t(`rules.sections.${key}.description`)}</p>
                </div>
                <ul className="space-y-3">{list(`rules.sections.${key}.items`).map(item => <li key={item} className="flex gap-3"><span aria-hidden="true" className="mt-[0.7em] h-0.5 w-4 shrink-0 bg-mat" />{item}</li>)}</ul>
              </section>
            ))}
          </div>
        </div>
      </section>

      <section className="on-line">
        <div className="wrap grid gap-x-16 gap-y-8 py-14 lg:grid-cols-[1fr_1.6fr] lg:py-20">
          <div>
            <SectionTitle>{t('rules.eventDayTitle', 'Event-day reminders')}</SectionTitle>
            <p className="mt-4 text-lg">{t('rules.eventDaySubtitle')}</p>
          </div>
          <ul>{list('rules.eventDayChecklist').map(item => (
            <li key={item} className="flex gap-4 border-b-2 border-ink/20 py-4 text-lg leading-snug font-bold first:pt-0">
              <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-sm border-2 border-ink"><Check size={19} strokeWidth={3.5} /></span>{item}
            </li>
          ))}</ul>
        </div>
      </section>

      <section className="on-tape">
        <div className="wrap grid gap-12 py-14 lg:grid-cols-2 lg:gap-16 lg:py-20">
          <div>
            <h2 className="text-2xl font-extrabold">{t('rules.fullRulebookTitle', 'Need the full federation language?')}</h2>
            <p className="mt-3 text-slate">{t('rules.fullRulebookSubtitle')}</p>
            <div className="mt-3 flex flex-col items-start">
              <a href={ASJJF_RULES_URL} target="_blank" rel="noopener noreferrer" className="textlink">{t('rules.officialSourceLinkText')}<ArrowUpRight size={18} aria-hidden="true" /></a>
              <a href={SJJIF_RULES_URL} target="_blank" rel="noopener noreferrer" className="textlink">{t('rules.secondarySourceLinkText')}<ArrowUpRight size={18} aria-hidden="true" /></a>
            </div>
            <p className="mt-4 text-slate">{t('rules.lastUpdatedLabel', 'Last updated:')} {t('rules.lastUpdatedDate', 'March 2026')}</p>
          </div>
          <div>
            <h2 className="text-2xl font-extrabold">{t('rules.contactTitle', 'Questions about the rules?')}</h2>
            <p className="mt-3 text-slate">{t('rules.contactSubtitle')}</p>
            <div className="mt-3 flex flex-col items-start">
              {org.contact_email && <a href={`mailto:${org.contact_email}`} className="textlink">{org.contact_email}</a>}
              {org.phone && <a href={`tel:${org.phone.replace(/[^\d+]/g, '')}`} className="textlink">{org.phone}</a>}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
