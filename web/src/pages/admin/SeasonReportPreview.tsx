import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Eye, Loader2 } from 'lucide-react'
import SEO from '../../components/SEO'
import SeasonReportView from '../../components/reports/SeasonReportView'
import { api, type SeasonReport } from '../../services/api'
import { downloadSeasonReportPdf } from '../../utils/seasonReportPdf'

// Staff and viewers see a draft exactly as the public page will render it.
export default function SeasonReportPreview() {
  const { id = '' } = useParams()
  const [loaded, setLoaded] = useState<{ id: string; report?: SeasonReport; error?: string } | null>(null)
  const [downloadError, setDownloadError] = useState('')

  useEffect(() => {
    let current = true
    api.admin.getSeasonReport(Number(id))
      .then(res => { if (current) setLoaded({ id, report: res.season_report }) })
      .catch(err => { if (current) setLoaded({ id, error: err instanceof Error ? err.message : 'Failed to load the report' }) })
    return () => { current = false }
  }, [id])

  const state = loaded?.id === id ? loaded : null
  const downloadPdf = () => {
    setDownloadError('')
    downloadSeasonReportPdf(Number(id)).catch(err => setDownloadError(err instanceof Error ? err.message : 'Could not download the PDF.'))
  }
  return (
    <>
      <SEO title="Report preview" noindex />
      <div className="fixed inset-x-0 bottom-0 z-[60] border-t border-gold/30 bg-navy-900/95 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="flex items-center gap-2 text-sm text-text-secondary" role="status">
            <Eye className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
            {state?.report
              ? state.report.published ? 'Preview · This report is published.' : 'Preview · Draft. Visitors cannot see this yet.'
              : 'Preview'}
          </p>
          <Link to={`/admin/reports?edit=${id}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gold underline">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to the editor
          </Link>
          {downloadError && <p role="alert" className="w-full text-sm text-red-400">{downloadError}</p>}
        </div>
      </div>
      {!state ? (
        <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-gold" aria-label="Loading" /></div>
      ) : state.error ? (
        <p role="alert" className="mx-auto max-w-xl px-4 pt-32 text-center text-text-secondary">{state.error}</p>
      ) : state.report && (
        <div className="pb-16">
          <SeasonReportView report={state.report} onDownloadPdf={downloadPdf} />
        </div>
      )}
    </>
  )
}
