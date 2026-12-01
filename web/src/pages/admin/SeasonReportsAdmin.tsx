import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowDown, ArrowLeft, ArrowUp, ExternalLink, Eye, FileText, Loader2, Pencil, Plus, Save, Trash2, Upload, X,
} from 'lucide-react'
import { AdminWriteButton } from '../../components/admin/AdminWriteControls'
import ImageUpload from '../../components/ImageUpload'
import { useAdminAccess } from '../../contexts/AdminAccessContext'
import { useEditingParam } from '../../hooks/useEditingParam'
import { api } from '../../services/api'
import type {
  AdminSeasonReportListItem, Event, SeasonReport, SeasonReportHighlight, SeasonReportItem, SeasonReportItemFormData,
  SeasonReportItemKind, SeasonReportSection,
} from '../../services/api'
import { resolveMediaUrl } from '../../utils/images'
import { downloadSeasonReportPdf } from '../../utils/seasonReportPdf'
import { invalidateSeasonReportStatus } from '../../hooks/useSeasonReportStatus'

const inputClass = 'w-full bg-white/[0.03] border border-white/10 px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:border-gold/40 focus:outline-none disabled:opacity-60'
const labelClass = 'block text-xs font-medium text-text-secondary uppercase tracking-wide mb-1.5'
const primaryButton = 'inline-flex min-h-10 items-center justify-center gap-2 px-4 py-2 bg-gold/10 text-gold text-sm font-medium hover:bg-gold/15 transition-colors disabled:opacity-50'
const quietButton = 'inline-flex min-h-10 items-center gap-2 px-3 py-2 text-sm text-text-muted hover:text-text-primary disabled:opacity-40'
const iconButton = 'inline-flex h-9 w-9 items-center justify-center text-text-muted hover:text-text-primary hover:bg-white/5 disabled:opacity-30 disabled:hover:bg-transparent'

const KIND_LABELS: Record<SeasonReportItemKind, string> = { tournament: 'Tournament', activity: 'Activity', campaign: 'Social media campaign' }
const TEXT_HINT = 'Leave a blank line between paragraphs. Start a line with "- " to make a bullet point.'

function errorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback
}

const PUBLIC_EVENT_STATUSES = ['upcoming', 'live', 'completed', 'cancelled']
const isPublicEvent = (event: Event) => PUBLIC_EVENT_STATUSES.includes(event.status)

function StatusPill({ published }: { published: boolean }) {
  return published
    ? <span className="px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-green-400 bg-green-500/10">Published</span>
    : <span className="px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-300 bg-amber-500/10">Draft · not public</span>
}

function Card({ title, description, action, children }: { title: string; description?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="bg-surface border border-white/5" aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/5 px-5 py-4">
        <div>
          <h2 className="font-heading text-base font-semibold text-text-primary">{title}</h2>
          {description && <p className="mt-1 text-sm text-text-muted">{description}</p>}
        </div>
        {action}
      </div>
      <div className="p-5">{children}</div>
    </section>
  )
}

function MoveButtons({ index, count, label, onMove }: { index: number; count: number; label: string; onMove: (from: number, to: number) => void }) {
  return (
    <>
      <AdminWriteButton type="button" className={iconButton} disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label={`Move ${label} up`}>
        <ArrowUp className="h-4 w-4" />
      </AdminWriteButton>
      <AdminWriteButton type="button" className={iconButton} disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label={`Move ${label} down`}>
        <ArrowDown className="h-4 w-4" />
      </AdminWriteButton>
    </>
  )
}

function DeleteConfirm({ what, onConfirm, onCancel }: { what: string; onConfirm: () => void; onCancel: () => void }) {
  return (
    <div role="alertdialog" aria-label={`Delete ${what}`} className="mt-3 flex flex-wrap items-center gap-3 border border-red-500/20 bg-red-500/5 px-4 py-3 text-sm">
      <span className="text-text-secondary">Delete {what}? This cannot be undone.</span>
      <AdminWriteButton type="button" onClick={onConfirm} className="px-3 py-1.5 bg-red-500/10 text-red-400 hover:bg-red-500/20">Delete</AdminWriteButton>
      <button type="button" onClick={onCancel} className={quietButton}>Cancel</button>
    </div>
  )
}

function ReportList({ onOpen }: { onOpen: (id: number | 'new') => void }) {
  const [reports, setReports] = useState<AdminSeasonReportListItem[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.admin.getSeasonReports()
      .then(res => setReports(res.season_reports))
      .catch(err => setError(errorMessage(err, 'Failed to load season reports')))
  }, [])

  return (
    <div>
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-3">
            <FileText className="h-6 w-6 text-gold" />
            <h1 className="font-heading text-2xl font-bold text-text-primary">Season reports</h1>
          </div>
          <p className="mt-2 max-w-2xl text-sm text-text-secondary">The yearly report for the public and the Guam Visitors Bureau. A report stays private until you publish it.</p>
        </div>
        <AdminWriteButton onClick={() => onOpen('new')} className={primaryButton}>
          <Plus className="h-4 w-4" /> New season report
        </AdminWriteButton>
      </div>
      {error && <p role="alert" className="mb-4 border border-red-500/20 bg-red-500/10 px-4 py-2 text-sm text-red-400">{error}</p>}
      <div className="bg-surface border border-white/5">
        {!reports && !error ? (
          <div className="flex h-32 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-gold" aria-label="Loading" /></div>
        ) : reports?.length === 0 ? (
          <p className="p-8 text-center text-sm text-text-muted">No season reports yet. Select “New season report” to start one.</p>
        ) : reports?.map(report => (
          <div key={report.id} className="flex flex-col gap-3 border-b border-white/5 px-5 py-4 last:border-b-0 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-heading text-lg font-bold text-gold tabular-nums">{report.year}</span>
                <span className="font-medium text-text-primary">{report.title}</span>
                <StatusPill published={report.published} />
              </div>
              <p className="mt-1 text-xs text-text-muted">{report.sections_count} sections · {report.items_count} timeline items</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => onOpen(report.id)} className={primaryButton}><Pencil className="h-4 w-4" /> Open</button>
              <Link to={`/admin/reports/${report.id}/preview`} className={quietButton}><Eye className="h-4 w-4" /> Preview</Link>
              {report.published && <Link to={`/reports/${report.year}`} target="_blank" className={quietButton}><ExternalLink className="h-4 w-4" /> Live page</Link>}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function NewReportForm({ onCreated, onCancel }: { onCreated: (id: number) => void; onCancel: () => void }) {
  const [year, setYear] = useState(String(new Date().getFullYear()))
  const [title, setTitle] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const { readOnly } = useAdminAccess()

  const create = async () => {
    setSaving(true)
    setError('')
    try {
      const res = await api.admin.createSeasonReport({ year: Number(year), title: title.trim() || `${year} season in review` })
      onCreated(res.season_report.id)
    } catch (err) {
      setError(errorMessage(err, 'Could not create the report'))
      setSaving(false)
    }
  }

  return (
    <Card title="New season report" description="Start with the year and a title. You can add everything else next.">
      <fieldset disabled={readOnly || saving} className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
        <div>
          <label htmlFor="new-report-year" className={labelClass}>Year</label>
          <input id="new-report-year" inputMode="numeric" value={year} onChange={e => setYear(e.target.value.replace(/\D/g, '').slice(0, 4))} className={inputClass} />
        </div>
        <div>
          <label htmlFor="new-report-title" className={labelClass}>Title</label>
          <input id="new-report-title" value={title} onChange={e => setTitle(e.target.value)} placeholder={`${year} season in review`} className={inputClass} />
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
      <div className="mt-5 flex gap-3">
        <AdminWriteButton onClick={create} disabled={saving || year.length !== 4} className={primaryButton}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Create draft
        </AdminWriteButton>
        <button type="button" onClick={onCancel} className={quietButton}>Cancel</button>
      </div>
    </Card>
  )
}

function DetailsCard({ report, locked, onSaved, onDirtyChange }: {
  report: SeasonReport; locked: boolean; onSaved: (report: SeasonReport) => void; onDirtyChange: (dirty: boolean) => void
}) {
  const { readOnly } = useAdminAccess()
  const initial = {
    year: String(report.year),
    title: report.title,
    subtitle: report.subtitle || '',
    summary: report.summary || '',
    highlights: report.highlights.length ? report.highlights : [],
  }
  const [form, setForm] = useState(initial)
  const [saved, setSaved] = useState(initial)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)
  const dirty = JSON.stringify(form) !== JSON.stringify(saved)
  // A newer snapshot (another admin, an import, a 409 reload) refills a clean form; a dirty one keeps the typed text.
  const [seededRevision, setSeededRevision] = useState(report.content_revision)
  if (!dirty && report.content_revision !== seededRevision) {
    setSeededRevision(report.content_revision)
    setForm(initial)
    setSaved(initial)
  }

  useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])

  const setHighlight = (index: number, patch: Partial<SeasonReportHighlight>) =>
    setForm(prev => ({ ...prev, highlights: prev.highlights.map((h, i) => i === index ? { ...h, ...patch } : h) }))
  const moveHighlight = (from: number, to: number) => setForm(prev => {
    const next = [...prev.highlights]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    return { ...prev, highlights: next }
  })

  const save = async () => {
    setSaving(true)
    setMessage(null)
    try {
      const res = await api.admin.updateSeasonReport(report.id, {
        year: Number(form.year), title: form.title, subtitle: form.subtitle, summary: form.summary,
        highlights: form.highlights.filter(h => h.value.trim() || h.label.trim()),
      })
      const next = res.season_report
      const savedForm = { year: String(next.year), title: next.title, subtitle: next.subtitle || '', summary: next.summary || '', highlights: next.highlights }
      setForm(savedForm)
      setSaved(savedForm)
      setMessage({ kind: 'ok', text: 'Saved. Translations update automatically in a few minutes.' })
      onSaved(next)
    } catch (err) {
      setMessage({ kind: 'error', text: errorMessage(err, 'Save failed') })
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card title="Title, introduction and highlight numbers" description="What visitors see at the top of the report.">
      <fieldset disabled={readOnly || saving || locked} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-[8rem_minmax(0,1fr)]">
          <div>
            <label htmlFor="report-year" className={labelClass}>Year</label>
            <input id="report-year" inputMode="numeric" value={form.year} onChange={e => setForm(prev => ({ ...prev, year: e.target.value.replace(/\D/g, '').slice(0, 4) }))} className={inputClass} />
          </div>
          <div>
            <label htmlFor="report-title" className={labelClass}>Title</label>
            <input id="report-title" value={form.title} onChange={e => setForm(prev => ({ ...prev, title: e.target.value }))} className={inputClass} />
          </div>
        </div>
        <div>
          <label htmlFor="report-subtitle" className={labelClass}>Subtitle (optional)</label>
          <input id="report-subtitle" value={form.subtitle} onChange={e => setForm(prev => ({ ...prev, subtitle: e.target.value }))} placeholder="One sentence under the title" className={inputClass} />
        </div>
        <div>
          <label htmlFor="report-summary" className={labelClass}>Introduction</label>
          <textarea id="report-summary" rows={6} value={form.summary} onChange={e => setForm(prev => ({ ...prev, summary: e.target.value }))} aria-describedby="report-summary-hint" className={inputClass} />
          <p id="report-summary-hint" className="mt-1 text-xs text-text-muted">{TEXT_HINT}</p>
        </div>
        <div>
          <p className={labelClass}>Highlight numbers</p>
          <p className="mb-3 text-xs text-text-muted">Big numbers shown under the title, for example “20+” and “countries”. Up to 8.</p>
          <ol className="space-y-2">
            {form.highlights.map((highlight, index) => (
              <li key={index} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                <input aria-label={`Highlight ${index + 1} number`} value={highlight.value} onChange={e => setHighlight(index, { value: e.target.value })} placeholder="20+" className={`${inputClass} sm:w-32`} />
                <input aria-label={`Highlight ${index + 1} label`} value={highlight.label} onChange={e => setHighlight(index, { label: e.target.value })} placeholder="countries" className={`${inputClass} min-w-0 flex-1`} />
                <div className="flex shrink-0">
                  <MoveButtons index={index} count={form.highlights.length} label={`highlight ${index + 1}`} onMove={moveHighlight} />
                  <AdminWriteButton type="button" className={`${iconButton} hover:text-red-400`} aria-label={`Remove highlight ${index + 1}`}
                    onClick={() => setForm(prev => ({ ...prev, highlights: prev.highlights.filter((_, i) => i !== index) }))}>
                    <X className="h-4 w-4" />
                  </AdminWriteButton>
                </div>
              </li>
            ))}
          </ol>
          {form.highlights.length < 8 && (
            <AdminWriteButton type="button" className={`${quietButton} mt-2 px-0`} onClick={() => setForm(prev => ({ ...prev, highlights: [...prev.highlights, { value: '', label: '' }] }))}>
              <Plus className="h-4 w-4" /> Add a highlight number
            </AdminWriteButton>
          )}
        </div>
      </fieldset>
      <div className="mt-6 flex flex-wrap items-center gap-4">
        <AdminWriteButton onClick={save} disabled={saving || locked || !dirty} className={primaryButton}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} {saving ? 'Saving…' : 'Save'}
        </AdminWriteButton>
        {dirty && !saving && <span className="text-sm text-amber-300">Unsaved changes</span>}
        {message && <span role={message.kind === 'error' ? 'alert' : 'status'} className={`text-sm ${message.kind === 'error' ? 'text-red-400' : 'text-green-400'}`}>{message.text}</span>}
      </div>
    </Card>
  )
}

function FilesCard({ report, onChange }: { report: SeasonReport; onChange: (report: SeasonReport) => void }) {
  const { readOnly } = useAdminAccess()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pdfPublic, setPdfPublic] = useState<boolean | null>(null)

  const run = async (action: () => Promise<{ season_report: SeasonReport }>) => {
    setBusy(true)
    setError('')
    try {
      onChange((await action()).season_report)
    } catch (err) {
      setError(errorMessage(err, 'That did not work. Please try again.'))
      throw err
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card title="Cover photo and PDF" description="The cover photo sits behind the title. The PDF is optional.">
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <ImageUpload
            key={report.cover_image_url ?? 'no-cover'}
            currentUrl={resolveMediaUrl(report.cover_image_url)}
            accept="image/jpeg,image/png,image/webp"
            label="Cover photo (JPEG, PNG or WebP, up to 10 MB)"
            onUpload={file => run(() => api.admin.uploadSeasonReportCover(report.id, file))}
          />
          {report.cover_image_url && (
            <AdminWriteButton type="button" disabled={busy} className={`${quietButton} px-0`} onClick={() => run(() => api.admin.removeSeasonReportCover(report.id)).catch(() => {})}>
              <Trash2 className="h-4 w-4" /> Remove cover photo
            </AdminWriteButton>
          )}
        </div>
        <div className="space-y-3">
          <p className={labelClass}>Report PDF (up to 25 MB)</p>
          {report.pdf_attached ? (
            <div className="flex flex-wrap items-center gap-3 border border-white/10 px-4 py-3 text-sm">
              <FileText className="h-4 w-4 text-gold" />
              <button type="button" disabled={busy} onClick={() => downloadSeasonReportPdf(report.id).catch(err => setError(errorMessage(err, 'Could not download the PDF.')))}
                className="min-w-0 break-all text-left text-text-primary underline">{report.pdf_filename || 'Report PDF'}</button>
              <AdminWriteButton type="button" disabled={busy} className={`${quietButton} ml-auto`} onClick={() => run(() => api.admin.removeSeasonReportPdf(report.id)).catch(() => {})}>
                <Trash2 className="h-4 w-4" /> Remove
              </AdminWriteButton>
            </div>
          ) : (
            <p className="text-sm text-text-muted">No PDF uploaded.</p>
          )}
          <label className={`${primaryButton} cursor-pointer ${readOnly || busy ? 'pointer-events-none opacity-50' : ''}`}>
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            {report.pdf_attached ? 'Replace PDF' : 'Upload PDF'}
            <input type="file" accept="application/pdf" className="sr-only" disabled={readOnly || busy}
              onChange={e => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) run(() => api.admin.uploadSeasonReportPdf(report.id, file)).catch(() => {})
              }} />
          </label>
          <label className={`flex items-start gap-3 text-sm ${report.pdf_attached ? 'text-text-secondary' : 'text-text-muted'}`}>
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[var(--color-gold)]" checked={pdfPublic ?? report.pdf_public} disabled={readOnly || busy || !report.pdf_attached}
              onChange={e => {
                const checked = e.target.checked
                setPdfPublic(checked)
                run(() => api.admin.updateSeasonReport(report.id, { pdf_public: checked })).catch(() => {}).finally(() => setPdfPublic(null))
              }} />
            <span>Show a “Download the full report” button on the public page{!report.pdf_attached && ' (upload a PDF first)'}</span>
          </label>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 text-sm text-red-400">{error}</p>}
    </Card>
  )
}

function useReorder(reportId: number, type: 'sections' | 'items', onDone: () => Promise<void>, onError: (text: string) => void) {
  return useCallback(async (ids: number[], from: number, to: number) => {
    const next = [...ids]
    const [moved] = next.splice(from, 1)
    next.splice(to, 0, moved)
    try {
      await api.admin.reorderSeasonReportEntries(reportId, type, next)
    } catch (err) {
      onError(errorMessage(err, 'Could not change the order'))
    }
    await onDone()
  }, [reportId, type, onDone, onError])
}

// An open section or timeline form. It reports unsaved changes, and while nothing has been
// typed it refills from a newer snapshot of the same entry.
function useEntryForm<T>(empty: T, snapshot: T | undefined, onDirtyChange: (dirty: boolean) => void) {
  const [form, setForm] = useState<T>(empty)
  const [baseline, setBaseline] = useState<T>(empty)
  const dirty = JSON.stringify(form) !== JSON.stringify(baseline)
  if (snapshot && !dirty && JSON.stringify(snapshot) !== JSON.stringify(baseline)) {
    setForm(snapshot)
    setBaseline(snapshot)
  }

  useEffect(() => { onDirtyChange(dirty) }, [dirty, onDirtyChange])

  const seed = (value: T) => {
    setForm(value)
    setBaseline(value)
  }
  return { form, setForm, seed }
}

const emptySection = { heading: '', body: '' }
const sectionForm = (section: SeasonReportSection) => ({ heading: section.heading || '', body: section.body || '' })

function SectionsCard({ report, locked, reload, onDirtyChange }: {
  report: SeasonReport; locked: boolean; reload: () => Promise<void>; onDirtyChange: (dirty: boolean) => void
}) {
  const { readOnly } = useAdminAccess()
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const current = report.sections.find(section => section.id === editing)
  const { form, setForm, seed } = useEntryForm(emptySection, current && sectionForm(current), onDirtyChange)
  const [confirming, setConfirming] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reorder = useReorder(report.id, 'sections', reload, setError)

  const open = (section?: SeasonReportSection) => {
    setError('')
    setEditing(section ? section.id : 'new')
    seed(section ? sectionForm(section) : emptySection)
  }
  const close = () => {
    setEditing(null)
    seed(emptySection)
  }
  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await api.admin.saveSeasonReportSection(report.id, form, editing === 'new' ? undefined : editing ?? undefined)
      close()
      await reload()
    } catch (err) {
      setError(errorMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }
  const remove = async (id: number) => {
    setConfirming(null)
    try {
      await api.admin.deleteSeasonReportEntry(report.id, 'sections', id)
    } catch (err) {
      setError(errorMessage(err, 'Delete failed'))
    }
    await reload()
  }

  const formView = (
    <div className="space-y-4 border border-gold/20 bg-white/[0.02] p-4">
      <fieldset disabled={readOnly || saving || locked} className="space-y-4">
      <div>
        <label htmlFor="section-heading" className={labelClass}>Heading</label>
        <input id="section-heading" value={form.heading} onChange={e => setForm(prev => ({ ...prev, heading: e.target.value }))} placeholder="For example: Objectives" className={inputClass} />
      </div>
      <div>
        <label htmlFor="section-body" className={labelClass}>Text</label>
        <textarea id="section-body" rows={8} value={form.body} onChange={e => setForm(prev => ({ ...prev, body: e.target.value }))} aria-describedby="section-body-hint" className={inputClass} />
        <p id="section-body-hint" className="mt-1 text-xs text-text-muted">{TEXT_HINT}</p>
      </div>
      </fieldset>
      <div className="flex gap-3">
        <AdminWriteButton type="button" onClick={save} disabled={saving || locked || !form.heading.trim()} className={primaryButton}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save section
        </AdminWriteButton>
        <button type="button" onClick={close} className={quietButton}>{readOnly ? 'Close' : 'Cancel'}</button>
      </div>
    </div>
  )

  const ids = report.sections.map(section => section.id)
  return (
    <Card
      title="Sections"
      description="Headed blocks of text, such as Overview, Objectives or Community impact. They appear in this order."
      action={editing === null && <AdminWriteButton onClick={() => open()} className={primaryButton}><Plus className="h-4 w-4" /> Add section</AdminWriteButton>}
    >
      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
      {editing === 'new' && <div className="mb-4">{formView}</div>}
      {report.sections.length === 0 && editing !== 'new' ? (
        <p className="text-sm text-text-muted">No sections yet.</p>
      ) : (
        <ol className="divide-y divide-white/5">
          {report.sections.map((section, index) => (
            <li key={section.id} className="py-3">
              {editing === section.id ? formView : (
                <>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-6 shrink-0 font-heading text-sm font-bold text-gold tabular-nums">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-text-primary">{section.heading}</p>
                      <p className="mt-0.5 line-clamp-2 text-sm text-text-muted">{section.body || 'No text yet'}</p>
                    </div>
                    <div className="flex shrink-0">
                      <MoveButtons index={index} count={ids.length} label={section.heading} onMove={(from, to) => reorder(ids, from, to)} />
                      <button type="button" className={iconButton} onClick={() => open(section)} aria-label={`${readOnly ? 'View' : 'Edit'} ${section.heading}`}><Pencil className="h-4 w-4" /></button>
                      <AdminWriteButton type="button" className={`${iconButton} hover:text-red-400`} onClick={() => setConfirming(section.id)} aria-label={`Delete ${section.heading}`}><Trash2 className="h-4 w-4" /></AdminWriteButton>
                    </div>
                  </div>
                  {confirming === section.id && <DeleteConfirm what={`“${section.heading}”`} onConfirm={() => remove(section.id)} onCancel={() => setConfirming(null)} />}
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

const emptyItem: SeasonReportItemFormData = {
  kind: 'tournament', event_id: null, name: '', date_text: '', start_date: '', end_date: '', location: '',
  local_attendance: '', visitor_attendance: '', notes: '',
}

function itemForm(item: SeasonReportItem): SeasonReportItemFormData {
  return {
    kind: item.kind, event_id: item.event_id, name: item.name, date_text: item.date_text || '', start_date: item.start_date || '',
    end_date: item.end_date || '', location: item.location || '', local_attendance: item.local_attendance || '',
    visitor_attendance: item.visitor_attendance || '', notes: item.notes || '',
  }
}

function ItemsCard({ report, locked, reload, onDirtyChange }: {
  report: SeasonReport; locked: boolean; reload: () => Promise<void>; onDirtyChange: (dirty: boolean) => void
}) {
  const { readOnly } = useAdminAccess()
  const [events, setEvents] = useState<Event[]>([])
  const [editing, setEditing] = useState<number | 'new' | null>(null)
  const current = report.items.find(item => item.id === editing)
  const { form, setForm, seed } = useEntryForm(emptyItem, current && itemForm(current), onDirtyChange)
  const [confirming, setConfirming] = useState<number | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const reorder = useReorder(report.id, 'items', reload, setError)

  useEffect(() => {
    api.admin.getEvents()
      .then(res => setEvents([...res.events].sort((a, b) => (b.date || '').localeCompare(a.date || ''))))
      .catch(() => setEvents([]))
  }, [])

  const set = (patch: Partial<SeasonReportItemFormData>) => setForm(prev => ({ ...prev, ...patch }))
  const open = (item?: SeasonReportItem) => {
    setError('')
    setEditing(item ? item.id : 'new')
    seed(item ? itemForm(item) : emptyItem)
  }
  const close = () => {
    setEditing(null)
    seed(emptyItem)
  }
  const chooseEvent = (value: string) => {
    const event = events.find(e => e.id === Number(value))
    // A draft event's name is not public yet, so only public events fill in the name.
    set({ event_id: event ? event.id : null, ...(event && isPublicEvent(event) && !form.name.trim() ? { name: event.name } : {}) })
  }
  const save = async () => {
    setSaving(true)
    setError('')
    try {
      await api.admin.saveSeasonReportItem(report.id, { ...form, event_id: form.kind === 'tournament' ? form.event_id : null }, editing === 'new' ? undefined : editing ?? undefined)
      close()
      await reload()
    } catch (err) {
      setError(errorMessage(err, 'Save failed'))
    } finally {
      setSaving(false)
    }
  }
  const remove = async (id: number) => {
    setConfirming(null)
    try {
      await api.admin.deleteSeasonReportEntry(report.id, 'items', id)
    } catch (err) {
      setError(errorMessage(err, 'Delete failed'))
    }
    await reload()
  }

  const field = (key: keyof SeasonReportItemFormData, label: string, props: Record<string, unknown> = {}) => (
    <div>
      <label htmlFor={`item-${key}`} className={labelClass}>{label}</label>
      <input id={`item-${key}`} value={String(form[key] ?? '')} onChange={e => set({ [key]: e.target.value } as Partial<SeasonReportItemFormData>)} className={inputClass} {...props} />
    </div>
  )

  const formView = (
    <div className="space-y-4 border border-gold/20 bg-white/[0.02] p-4">
      <fieldset disabled={readOnly || saving || locked} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="item-kind" className={labelClass}>Type</label>
          <select id="item-kind" value={form.kind} onChange={e => set({ kind: e.target.value as SeasonReportItemKind })} className={inputClass}>
            {Object.entries(KIND_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {form.kind === 'tournament' && (
          <div>
            <label htmlFor="item-event" className={labelClass}>Event on this site</label>
            <select id="item-event" value={form.event_id ?? ''} onChange={e => chooseEvent(e.target.value)} aria-describedby="item-event-hint" className={inputClass}>
              <option value="">Not linked</option>
              {events.map(event => <option key={event.id} value={event.id}>{event.name}{event.date ? ` (${event.date})` : ''}{event.status === 'draft' ? ' · draft' : ''}</option>)}
            </select>
            <p id="item-event-hint" className="mt-1 text-xs text-text-muted">Linking adds the event page and its photos to the report. Draft events are not linked publicly, and you type the name yourself.</p>
          </div>
        )}
      </div>
      {field('name', 'Name', { placeholder: 'For example: Athlete welcome ceremony' })}
      <div className="grid gap-4 sm:grid-cols-3">
        {field('date_text', 'Date as shown (optional)', { placeholder: 'March 8–9' })}
        {field('start_date', 'Start date', { type: 'date' })}
        {field('end_date', 'End date (optional)', { type: 'date' })}
      </div>
      <p className="-mt-2 text-xs text-text-muted">If “Date as shown” is empty, the report shows the start and end dates.</p>
      {field('location', form.kind === 'campaign' ? 'Country or audience' : 'Location', { placeholder: 'For example: Nagoya, Japan' })}
      <div className="grid gap-4 sm:grid-cols-2">
        {field('local_attendance', 'Local attendance', { placeholder: '2,000+' })}
        {field('visitor_attendance', 'Visitors and participants', { placeholder: '600+' })}
      </div>
      <div>
        <label htmlFor="item-notes" className={labelClass}>Notes (optional)</label>
        <textarea id="item-notes" rows={4} value={form.notes} onChange={e => set({ notes: e.target.value })} aria-describedby="item-notes-hint"
          placeholder={form.kind === 'campaign' ? '- First academy interviewed\n- Second academy interviewed' : ''} className={inputClass} />
        <p id="item-notes-hint" className="mt-1 text-xs text-text-muted">{TEXT_HINT}</p>
      </div>
      </fieldset>
      <div className="flex gap-3">
        <AdminWriteButton type="button" onClick={save} disabled={saving || locked || !form.name.trim()} className={primaryButton}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save timeline item
        </AdminWriteButton>
        <button type="button" onClick={close} className={quietButton}>{readOnly ? 'Close' : 'Cancel'}</button>
      </div>
    </div>
  )

  const ids = report.items.map(item => item.id)
  return (
    <Card
      title="Timeline and attendance"
      description="Tournaments, activities and campaigns, in the order they happened. Attendance is shown exactly as you type it, for example “2,000+”."
      action={editing === null && <AdminWriteButton onClick={() => open()} className={primaryButton}><Plus className="h-4 w-4" /> Add timeline item</AdminWriteButton>}
    >
      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}
      {editing === 'new' && <div className="mb-4">{formView}</div>}
      {report.items.length === 0 && editing !== 'new' ? (
        <p className="text-sm text-text-muted">No timeline items yet.</p>
      ) : (
        <ol className="divide-y divide-white/5">
          {report.items.map((item, index) => (
            <li key={item.id} className="py-3">
              {editing === item.id ? formView : (
                <>
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 w-6 shrink-0 font-heading text-sm font-bold text-gold tabular-nums">{index + 1}</span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">{KIND_LABELS[item.kind]}</span>
                        <span className="font-medium text-text-primary">{item.name}</span>
                        {item.event && <span className="text-xs text-green-400">Linked to {item.event.name}{item.event.status === 'draft' ? ' (draft, hidden publicly)' : ''}</span>}
                      </div>
                      <p className="mt-0.5 text-sm text-text-muted">
                        {[item.date_text || item.start_date, item.location].filter(Boolean).join(' · ') || 'No date or location'}
                        {' · '}Local {item.local_attendance || '—'} · Visitors {item.visitor_attendance || '—'}
                      </p>
                    </div>
                    <div className="flex shrink-0">
                      <MoveButtons index={index} count={ids.length} label={item.name} onMove={(from, to) => reorder(ids, from, to)} />
                      <button type="button" className={iconButton} onClick={() => open(item)} aria-label={`${readOnly ? 'View' : 'Edit'} ${item.name}`}><Pencil className="h-4 w-4" /></button>
                      <AdminWriteButton type="button" className={`${iconButton} hover:text-red-400`} onClick={() => setConfirming(item.id)} aria-label={`Delete ${item.name}`}><Trash2 className="h-4 w-4" /></AdminWriteButton>
                    </div>
                  </div>
                  {confirming === item.id && <DeleteConfirm what={`“${item.name}”`} onConfirm={() => remove(item.id)} onCancel={() => setConfirming(null)} />}
                </>
              )}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}

function ReportEditor({ id, onClose }: { id: number; onClose: () => void }) {
  const [report, setReport] = useState<SeasonReport | null>(null)
  const [loadError, setLoadError] = useState('')
  const [detailsDirty, setDetailsDirty] = useState(false)
  const [sectionDirty, setSectionDirty] = useState(false)
  const [itemDirty, setItemDirty] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [confirm, setConfirm] = useState<'publish' | 'unpublish' | 'delete' | null>(null)
  const [notice, setNotice] = useState<{ kind: 'ok' | 'error'; text: string; retry?: boolean } | null>(null)
  const loaded = useRef(false)
  const dirty = detailsDirty || sectionDirty || itemDirty

  // A failed refresh after an edit keeps the editor (and any unsaved text) on screen.
  const reload = useCallback(async () => {
    try {
      setReport((await api.admin.getSeasonReport(id)).season_report)
      loaded.current = true
    } catch (err) {
      if (loaded.current) setNotice({ kind: 'error', text: errorMessage(err, 'Could not refresh the report.'), retry: true })
      else setLoadError(errorMessage(err, 'Failed to load the report'))
    }
  }, [id])

  useEffect(() => { reload() }, [reload])

  useEffect(() => {
    if (!dirty) return
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', unload)
    return () => window.removeEventListener('beforeunload', unload)
  }, [dirty])

  if (loadError) return <p role="alert" className="border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">{loadError} <button type="button" onClick={onClose} className="ml-2 underline">Back to reports</button></p>
  if (!report) return <div className="flex h-64 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-gold" aria-label="Loading" /></div>

  const leave = () => {
    if (dirty && !window.confirm('Leave without saving your changes?')) return
    onClose()
  }
  const setPublished = async (published: boolean) => {
    // Publishing sends the saved revision, so typed changes would not go live.
    if (published && dirty) return
    setConfirm(null)
    setPublishing(true)
    setNotice(null)
    try {
      const res = published
        ? await api.admin.publishSeasonReport(report.id, report.content_revision ?? 0)
        : await api.admin.unpublishSeasonReport(report.id)
      setReport(res.season_report)
      void invalidateSeasonReportStatus()
      setNotice({ kind: 'ok', text: published ? `Published. The report is live at /reports/${report.year}.` : 'Unpublished. The public page is hidden again.' })
    } catch (err) {
      setNotice({ kind: 'error', text: errorMessage(err, 'That did not work') })
      // 409: the content changed (an import, another admin) since this page loaded it. Show the
      // latest version so the admin reviews what would actually go live. The forms are clean and
      // locked while publishing, so they refill from it without losing typed text.
      if ((err as { status?: number }).status === 409) await reload()
    } finally {
      setPublishing(false)
    }
  }
  const destroy = async () => {
    setConfirm(null)
    try {
      await api.admin.deleteSeasonReport(report.id)
      void invalidateSeasonReportStatus()
      onClose()
    } catch (err) {
      setNotice({ kind: 'error', text: errorMessage(err, 'Delete failed') })
    }
  }

  return (
    <div className="space-y-5">
      <button type="button" onClick={leave} className={`${quietButton} px-0`}><ArrowLeft className="h-4 w-4" /> All season reports</button>
      <div className="flex flex-col gap-4 border border-white/5 bg-surface px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="font-heading text-2xl font-bold text-text-primary">{report.year} season report</h1>
            <StatusPill published={report.published} />
          </div>
          <p className="mt-1 text-sm text-text-muted">
            {report.published ? 'Visitors can see this report. Changes you save appear right away.' : 'Only signed-in staff can see this report. Preview it, then publish when it is ready.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {/* A new tab keeps the editor, and any unsaved changes, open. */}
          <Link to={`/admin/reports/${report.id}/preview`} target="_blank" className={`${quietButton} border border-white/10`}><Eye className="h-4 w-4" /> Preview</Link>
          {report.published && <Link to={`/reports/${report.year}`} target="_blank" className={`${quietButton} border border-white/10`}><ExternalLink className="h-4 w-4" /> Live page</Link>}
          <AdminWriteButton onClick={() => setConfirm(report.published ? 'unpublish' : 'publish')} disabled={publishing || dirty}
            title={dirty ? 'Save your changes first' : undefined}
            className={report.published ? `${quietButton} border border-white/10` : 'inline-flex min-h-10 items-center gap-2 bg-gold px-4 py-2 text-sm font-semibold text-navy-900 hover:bg-gold/90 disabled:opacity-50'}>
            {publishing && <Loader2 className="h-4 w-4 animate-spin" />}
            {report.published ? 'Unpublish' : 'Publish'}
          </AdminWriteButton>
        </div>
      </div>
      {dirty && <p className="text-sm text-amber-300">Save your changes before publishing.</p>}
      {confirm === 'publish' && (
        <div role="alertdialog" aria-label="Publish report" className="flex flex-wrap items-center gap-3 border border-gold/30 bg-gold/5 px-4 py-3 text-sm">
          <span className="text-text-secondary">Publish the {report.year} report? It will appear on the website and in the menu.</span>
          <AdminWriteButton onClick={() => setPublished(true)} disabled={dirty} title={dirty ? 'Save your changes first' : undefined}
            className="bg-gold px-3 py-1.5 font-semibold text-navy-900 disabled:opacity-50">Publish now</AdminWriteButton>
          <button type="button" onClick={() => setConfirm(null)} className={quietButton}>Cancel</button>
        </div>
      )}
      {confirm === 'unpublish' && (
        <div role="alertdialog" aria-label="Unpublish report" className="flex flex-wrap items-center gap-3 border border-white/15 bg-white/5 px-4 py-3 text-sm">
          <span className="text-text-secondary">Unpublish the {report.year} report? Visitors will no longer see it.</span>
          <AdminWriteButton onClick={() => setPublished(false)} className="bg-white/10 px-3 py-1.5 font-semibold text-text-primary">Unpublish</AdminWriteButton>
          <button type="button" onClick={() => setConfirm(null)} className={quietButton}>Cancel</button>
        </div>
      )}
      {notice && <p role={notice.kind === 'error' ? 'alert' : 'status'} className={`border px-4 py-2 text-sm ${notice.kind === 'error' ? 'border-red-500/20 bg-red-500/10 text-red-400' : 'border-green-500/20 bg-green-500/10 text-green-400'}`}>{notice.text}{notice.retry && <button type="button" onClick={() => { setNotice(null); reload() }} className="ml-2 underline">Try again</button>}</p>}

      <DetailsCard report={report} locked={publishing} onSaved={setReport} onDirtyChange={setDetailsDirty} />
      <FilesCard report={report} onChange={setReport} />
      <SectionsCard report={report} locked={publishing} reload={reload} onDirtyChange={setSectionDirty} />
      <ItemsCard report={report} locked={publishing} reload={reload} onDirtyChange={setItemDirty} />

      <section className="border border-red-500/10 px-5 py-4" aria-label="Delete report">
        {confirm === 'delete' ? (
          <DeleteConfirm what={`the whole ${report.year} report, its sections and timeline`} onConfirm={destroy} onCancel={() => setConfirm(null)} />
        ) : (
          <AdminWriteButton type="button" onClick={() => setConfirm('delete')} className={`${quietButton} px-0 hover:text-red-400`}>
            <Trash2 className="h-4 w-4" /> Delete this report
          </AdminWriteButton>
        )}
      </section>
    </div>
  )
}

export default function SeasonReportsAdmin() {
  const [editing, setEditing] = useEditingParam()

  if (editing === 'new') return <NewReportForm onCreated={setEditing} onCancel={() => setEditing(null)} />
  if (typeof editing === 'number') return <ReportEditor key={editing} id={editing} onClose={() => setEditing(null)} />
  return <ReportList onOpen={setEditing} />
}
