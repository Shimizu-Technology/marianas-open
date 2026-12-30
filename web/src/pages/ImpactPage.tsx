import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { usePublicCopy } from '../hooks/usePublicCopy'
import { useOrg } from '../contexts/OrganizationContext'
import { useSeasonReportStatus } from '../hooks/useSeasonReportStatus'
import { getDateLocale } from '../utils/dateLocale'
import { formatNumber } from '../utils/numbers'
import { api } from '../services/api'
import type { ImpactData } from '../services/api'
import SEO from '../components/SEO'
import { Busy, PageHead, SectionTitle } from '../components/site/ui'

const CATEGORY_LABELS: Record<string, string> = {
  tourism: 'Tourism',
  competition: 'Competition',
  economic: 'Economic',
  community: 'Community',
}

export default function ImpactPage() {
  const { t, i18n } = usePublicCopy()
  const org = useOrg()
  const { latest: report } = useSeasonReportStatus()
  const [data, setData] = useState<ImpactData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    api.getImpactData()
      .then(setData)
      .catch((err) => console.warn('[ImpactPage] Failed to load impact data:', err))
      .finally(() => setLoading(false))
  }, [])

  const seo = <SEO title="Impact & Transparency" description="See how the Marianas Open impacts tourism, competition, and the community." path="/impact" />
  const money = (value: string | number) => `$${(Number(value) || 0).toLocaleString(getDateLocale(i18n.language))}`
  const readReport = report && <Link to={`/reports/${report.year}`} className="btn btn-line mt-7">{t('site.readReport', { year: report.year })}<ArrowRight size={19} aria-hidden="true" /></Link>
  const partner = (
    <section className="on-line">
      <div className="wrap flex flex-col items-start gap-6 py-14 lg:flex-row lg:items-center lg:justify-between lg:py-20">
        <div className="max-w-2xl">
          <SectionTitle>{t('impact.partnerTitle')}</SectionTitle>
          <p className="mt-4 text-lg">{t('impact.partnerDescription')}</p>
        </div>
        <a href={`mailto:${org.contact_email || 'moguam@marianasopen.com'}`} className="btn btn-ink">{t('impact.contact')}</a>
      </div>
    </section>
  )

  if (loading) return <div className="on-gi">{seo}<Busy /></div>

  if (!data || (data.impact_metrics.length === 0 && data.fund_allocations.length === 0)) {
    return <>{seo}<PageHead title={t('impact.emptyTitle')} intro={t('impact.emptyDescription')}>{readReport}</PageHead><div className="on-gi h-6 lg:h-12" />{partner}</>
  }

  const { roi, impact_metrics: metrics, fund_allocations: allocations } = data
  const impact = Number(roi?.economic_impact) || 0
  const total = allocations.reduce((sum, allocation) => sum + Number(allocation.amount), 0)

  return (
    <>
      {seo}
      <PageHead tone="on-ink" title={`${t('impact.title')} ${t('impact.transparency')}`} intro={t('impact.description')}>{readReport}</PageHead>

      {impact > 0 && roi && (
        <section className="bg-mat text-white">
          <div className="wrap py-12 lg:py-16">
            <h2 className="text-2xl font-extrabold">{t('impact.roi')}{roi.year_label && <span className="font-semibold"> · {roi.year_label}</span>}</h2>
            <dl className="mt-6 grid gap-8 sm:grid-cols-3">
              {[
                { label: roi.investment_label || t('impact.investment'), value: money(roi.investment_total), note: t('impact.costs') },
                { label: roi.economic_impact_label || t('impact.economic'), value: money(impact), note: t('impact.generated') },
                { label: t('impact.multiplier'), value: `${formatNumber(Number(roi.roi_multiplier) || 0, i18n.language)}x`, note: t('impact.perDollar') },
              ].map(figure => (
                <div key={figure.label} className="flex flex-col-reverse justify-end border-t-2 border-white/50 pt-4">
                  <dt><span className="block font-bold">{figure.label}</span><span className="block">{figure.note}</span></dt>
                  <dd className="display text-[2.5rem] lg:text-[3.5rem]">{figure.value}</dd>
                </div>
              ))}
            </dl>
            {roi.roi_description && <p className="mt-8 max-w-3xl text-lg">{roi.roi_description}</p>}
          </div>
        </section>
      )}

      {metrics.length > 0 && (
        <section className="on-gi band">
          <dl className="wrap grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
            {metrics.map(metric => (
              <div key={metric.id} className="flex flex-col-reverse justify-end border-t-2 border-ink pt-4">
                <dt className="mt-1">
                  <span className="block text-lg leading-snug font-bold">{metric.label}</span>
                  {metric.description && <span className="mt-1 block text-slate">{metric.description}</span>}
                  <span className="mt-1 block text-slate">{t(`impact.${metric.category}`, CATEGORY_LABELS[metric.category] || metric.category)}</span>
                </dt>
                <dd className={`display [overflow-wrap:anywhere] ${metric.highlight ? 'text-[3rem] lg:text-[4rem]' : 'text-[2.25rem] lg:text-[3rem]'}`}>{metric.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {allocations.length > 0 && (
        <section className="on-tape band">
          <div className="wrap">
            <SectionTitle>{t('impact.allocation')}</SectionTitle>
            {total > 0 && <p className="mt-4 text-lg"><span className="text-slate">{t('impact.budget')}</span> <strong className="font-extrabold">{money(total)}</strong></p>}
            <ul className="mt-8 border-t-2 border-ink">
              {allocations.map(allocation => (
                <li key={allocation.id} className="border-b border-ink/20 py-4">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-6 text-lg font-bold">
                    <span className="min-w-0">{allocation.category}</span>
                    <span className="tabular-nums">{money(allocation.amount)} <span className="font-medium text-slate">{formatNumber(Number(allocation.percentage ?? 0), i18n.language)}%</span></span>
                  </div>
                  <div className="mt-2 h-3 bg-seam"><div className="h-full" style={{ width: `${Math.min(100, Math.max(0, Number(allocation.percentage) || 0))}%`, background: allocation.color || 'var(--color-mat)' }} /></div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {partner}
    </>
  )
}
