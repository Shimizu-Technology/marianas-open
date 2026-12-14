import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Camera, Download, FileText, MapPin } from 'lucide-react';
import ScrollReveal from '../ScrollReveal';
import ImageWithShimmer from '../ImageWithShimmer';
import RichText from './RichText';
import { useTranslatedField } from '../../hooks/useTranslatedField';
import { resolveMediaUrl } from '../../utils/images';
import { getDateLocale, parseDateLocalSafe } from '../../utils/dateLocale';
import { api, type SeasonReport, type SeasonReportHighlight, type SeasonReportItem, type SeasonReportPhoto } from '../../services/api';

const KIND_STYLES: Record<SeasonReportItem['kind'], string> = {
  tournament: 'border-gold-500/40 text-gold-400',
  activity: 'border-white/15 text-text-secondary',
  campaign: 'border-sky-400/30 text-sky-300',
};

function formatItemDate(item: SeasonReportItem, dateText: string, language: string) {
  if (dateText) return dateText;
  if (!item.start_date) return '';
  const locale = getDateLocale(language);
  const format = (value: string) => parseDateLocalSafe(value).toLocaleDateString(locale, { month: 'short', day: 'numeric' });
  return item.end_date && item.end_date !== item.start_date
    ? `${format(item.start_date)} – ${format(item.end_date)}`
    : format(item.start_date);
}

function Attendance({ value }: { value: string | null }) {
  const { t } = useTranslation();
  if (value?.trim()) return <span className="font-heading font-bold tabular-nums text-text-primary">{value}</span>;
  return <span className="text-text-muted"><span aria-hidden="true">—</span><span className="sr-only">{t('reports.notReported')}</span></span>;
}

function KindBadge({ kind }: { kind: SeasonReportItem['kind'] }) {
  const { t } = useTranslation();
  return (
    <span className={`inline-flex items-center border px-2 py-0.5 text-[11px] font-heading font-semibold uppercase tracking-wider ${KIND_STYLES[kind]}`}>
      {t(`reports.kinds.${kind}`)}
    </span>
  );
}

function ItemDetails({ item }: { item: SeasonReportItem }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const name = tf(item, 'name');
  const location = tf(item, 'location');
  const event = item.event;

  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex flex-wrap items-center gap-2">
        <KindBadge kind={item.kind} />
        <span className="font-heading text-base font-bold text-text-primary break-words">
          {event ? <Link to={`/events/${event.slug}`} className="underline decoration-gold-500/40 underline-offset-4 hover:text-gold-300 hover:decoration-gold-300">{name}</Link> : name}
        </span>
      </div>
      {location && (
        <p className="flex items-start gap-1.5 text-sm text-text-secondary">
          <MapPin size={14} className="mt-0.5 shrink-0 text-text-muted" aria-hidden="true" />
          {location}
        </p>
      )}
      <RichText text={tf(item, 'notes')} className="text-sm leading-relaxed text-text-secondary [&_ul]:space-y-1" />
      {event && event.gallery_images_count > 0 && (
        <Link to={`/events/${event.slug}/gallery`} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-heading font-semibold text-gold-400 hover:text-gold-300 sm:min-h-0">
          <Camera size={14} aria-hidden="true" />
          {t('reports.photos')}
          <span className="sr-only">: {name}</span>
        </Link>
      )}
    </div>
  );
}

function Timeline({ items }: { items: SeasonReportItem[] }) {
  const { t, i18n } = useTranslation();
  const { tf } = useTranslatedField();
  const rows = items.map(item => ({ item, date: formatItemDate(item, tf(item, 'date_text'), i18n.language) }));

  return (
    <>
      <table className="hidden w-full border-collapse text-left md:table">
        <caption className="sr-only">{t('reports.timelineTitle')}</caption>
        <thead>
          <tr className="border-b border-white/10 text-xs font-heading font-semibold uppercase tracking-wider text-text-muted">
            <th scope="col" className="w-40 py-3 pr-6 font-semibold">{t('reports.columns.date')}</th>
            <th scope="col" className="py-3 pr-6 font-semibold">{t('reports.columns.event')}</th>
            <th scope="col" className="w-40 py-3 pr-6 text-right font-semibold">{t('reports.columns.attendance')}</th>
            <th scope="col" className="w-44 py-3 text-right font-semibold">{t('reports.columns.entries')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, date }) => (
            <tr key={item.id} className="border-b border-white/5 align-top">
              <td className="py-5 pr-6 text-sm text-text-secondary">{date}</td>
              <td className="py-5 pr-6"><ItemDetails item={item} /></td>
              <td className="py-5 pr-6 text-right"><Attendance value={item.local_attendance} /></td>
              <td className="py-5 text-right"><Attendance value={item.visitor_attendance} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ol className="space-y-3 md:hidden">
        {rows.map(({ item, date }) => (
          <li key={item.id} className="border border-white/10 bg-navy-900/60 p-4">
            {date && <p className="mb-2 text-xs font-heading font-semibold uppercase tracking-wider text-text-muted">{date}</p>}
            <ItemDetails item={item} />
            <dl className="mt-4 grid grid-cols-2 gap-px border-t border-white/10 pt-3">
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-text-muted">{t('reports.columns.attendance')}</dt>
                <dd className="mt-1"><Attendance value={item.local_attendance} /></dd>
              </div>
              <div>
                <dt className="text-[11px] uppercase tracking-wider text-text-muted">{t('reports.columns.entries')}</dt>
                <dd className="mt-1"><Attendance value={item.visitor_attendance} /></dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </>
  );
}

function Highlights({ highlights }: { highlights: SeasonReportHighlight[] }) {
  const { t } = useTranslation();
  const columns = highlights.length >= 4 ? 'grid-cols-2 lg:grid-cols-4' : highlights.length === 3 ? 'grid-cols-1 sm:grid-cols-3' : 'grid-cols-2';
  return (
    <section aria-label={t('reports.highlights')} className="relative z-10 mx-auto -mt-12 max-w-6xl px-4 sm:-mt-16 sm:px-6">
      <dl className={`grid gap-px border border-white/10 bg-white/10 ${columns}`}>
        {highlights.map((highlight, index) => (
          <div key={index} className="flex flex-col-reverse justify-end bg-navy-900 p-5 sm:p-7">
            <dt className="mt-2 text-xs uppercase leading-snug tracking-wider text-text-muted">{highlight.label}</dt>
            <dd className="font-heading text-3xl font-black text-gold-500 sm:text-4xl">{highlight.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function Photos({ photos }: { photos: SeasonReportPhoto[] }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const events = [...new Map(photos.map(photo => [photo.event_slug, photo])).values()];
  const eventName = (photo: SeasonReportPhoto) => tf({ name: photo.event_name, translations: photo.event_translations }, 'name');

  return (
    <section aria-labelledby="report-photos" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
      <ScrollReveal>
        <h2 id="report-photos" className="mb-8 font-heading text-2xl font-black uppercase sm:text-3xl">{t('reports.photosTitle')}</h2>
      </ScrollReveal>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {photos.map(photo => {
          const src = resolveMediaUrl(photo.thumbnail_url || photo.image_url);
          if (!src) return null;
          return (
            <li key={photo.id}>
              <Link to={`/events/${photo.event_slug}/gallery`} className="group block overflow-hidden border border-white/5">
                <ImageWithShimmer
                  src={src}
                  alt={photo.alt_text || photo.caption || eventName(photo)}
                  className="aspect-[4/3] w-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  loading="lazy"
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
                />
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-1">
        {events.map(photo => (
          <li key={photo.event_slug}>
            <Link to={`/events/${photo.event_slug}/gallery`} className="inline-flex min-h-11 items-center gap-2 text-sm font-heading font-semibold text-gold-400 hover:text-gold-300">
              {t('reports.seeAllPhotos', { event: eventName(photo) })}
              <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// The public route re-checks access on every click; staff previews pass their own handler.
function PdfButton({ year, onDownload, className = '' }: { year: number; onDownload?: () => void; className?: string }) {
  const { t } = useTranslation();
  const classes = `inline-flex min-h-11 items-center justify-center gap-2 bg-gold-500 px-6 py-3 text-sm font-heading font-bold uppercase tracking-wider text-navy-900 transition-colors hover:bg-gold-400 ${className}`;
  const content = (
    <>
      <Download size={16} aria-hidden="true" />
      {t('reports.downloadPdf')}
    </>
  );
  if (onDownload) return <button type="button" onClick={onDownload} className={classes}>{content}</button>;
  return <a href={api.seasonReportPdfUrl(year)} className={classes}>{content}</a>;
}

export default function SeasonReportView({ report, onDownloadPdf }: { report: SeasonReport; onDownloadPdf?: () => void }) {
  const { t } = useTranslation();
  const { tf, tfa } = useTranslatedField();
  const cover = resolveMediaUrl(report.cover_image_url);
  const subtitle = tf(report, 'subtitle');
  const translatedHighlights = tfa<SeasonReport, SeasonReportHighlight>(report, 'highlights');
  const highlights = (translatedHighlights.length === report.highlights.length ? translatedHighlights : report.highlights)
    .map((highlight, index) => ({ ...highlight, value: report.highlights[index]?.value ?? highlight.value }));
  const sections = report.sections.filter(section => section.heading.trim());

  return (
    <article>
      <header className="relative flex min-h-[26rem] items-end overflow-hidden pb-20 pt-28 sm:min-h-[34rem] sm:pb-28">
        <div className="absolute inset-0" aria-hidden="true">
          {cover && <ImageWithShimmer src={cover} alt="" className="h-full w-full object-cover" loading="eager" fetchPriority="high" />}
          <div className="absolute inset-0 bg-navy-900/75" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy-900 via-navy-900/50 to-navy-900/30" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{ backgroundImage: 'linear-gradient(rgba(255,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.1) 1px, transparent 1px)', backgroundSize: '60px 60px' }}
          />
        </div>
        <div className="relative mx-auto w-full max-w-6xl px-4 sm:px-6">
          <ScrollReveal>
            <p className="mb-5 inline-flex items-center gap-2 border border-gold-500/30 bg-gold-500/5 px-3 py-1.5 text-xs font-heading font-semibold uppercase tracking-[0.2em] text-gold-400">
              <FileText size={14} aria-hidden="true" />
              {t('reports.badge')} · {report.year}
            </p>
            <h1 className="max-w-4xl break-words font-heading text-4xl font-black uppercase leading-[0.95] tracking-tight text-text-primary sm:text-6xl lg:text-7xl">
              {tf(report, 'title')}
            </h1>
            {subtitle && <p className="mt-5 max-w-2xl text-base leading-relaxed text-text-secondary sm:text-xl">{subtitle}</p>}
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              {report.pdf_available && <PdfButton year={report.year} onDownload={onDownloadPdf} />}
              {report.items.length > 0 && (
                <a href="#report-timeline" className="inline-flex min-h-11 items-center justify-center gap-2 border border-white/20 px-6 py-3 text-sm font-heading font-medium uppercase tracking-wider text-text-primary transition-colors hover:bg-white/5">
                  {t('reports.timelineTitle')}
                  <ArrowRight size={16} aria-hidden="true" />
                </a>
              )}
            </div>
          </ScrollReveal>
        </div>
      </header>

      {highlights.length > 0 && <Highlights highlights={highlights} />}

      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        {report.summary && (
          <ScrollReveal>
            <RichText text={tf(report, 'summary')} className="max-w-3xl text-lg leading-relaxed text-text-primary/90 sm:text-xl" />
          </ScrollReveal>
        )}

        {sections.length > 0 && (
          <div className={`grid gap-12 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-16 ${report.summary ? 'mt-16 sm:mt-24' : ''}`}>
            <nav aria-labelledby="report-contents" className="hidden lg:block">
              <div className="sticky top-28">
                <h2 id="report-contents" className="mb-4 text-xs font-heading font-semibold uppercase tracking-[0.2em] text-text-muted">{t('reports.contents')}</h2>
                <ol className="space-y-1 border-l border-white/10">
                  {sections.map((section, index) => (
                    <li key={section.id}>
                      <a href={`#report-section-${section.id}`} className="-ml-px block border-l border-transparent py-1.5 pl-4 text-sm text-text-secondary transition-colors hover:border-gold-500 hover:text-text-primary">
                        <span className="mr-2 font-heading text-gold-500/70 tabular-nums">{String(index + 1).padStart(2, '0')}</span>
                        {tf(section, 'heading')}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
            <div className="space-y-14 sm:space-y-20">
              {sections.map((section, index) => (
                <ScrollReveal key={section.id}>
                  <section id={`report-section-${section.id}`} aria-labelledby={`report-section-${section.id}-heading`} className="scroll-mt-28">
                    <p aria-hidden="true" className="mb-2 font-heading text-sm font-bold tabular-nums text-gold-500">{String(index + 1).padStart(2, '0')}</p>
                    <h2 id={`report-section-${section.id}-heading`} className="mb-5 font-heading text-2xl font-black uppercase leading-tight sm:text-3xl">{tf(section, 'heading')}</h2>
                    <RichText text={tf(section, 'body')} className="max-w-3xl text-base leading-relaxed text-text-secondary sm:text-lg" />
                  </section>
                </ScrollReveal>
              ))}
            </div>
          </div>
        )}
      </div>

      {report.items.length > 0 && (
        <section id="report-timeline" aria-labelledby="report-timeline-heading" className="scroll-mt-20 border-y border-gold-500/15 bg-surface/50 py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <ScrollReveal>
              <h2 id="report-timeline-heading" className="font-heading text-2xl font-black uppercase sm:text-3xl">{t('reports.timelineTitle')}</h2>
              <p className="mt-3 max-w-2xl text-text-secondary">{t('reports.timelineIntro')}</p>
              {report.items.some(item => !item.local_attendance?.trim() || !item.visitor_attendance?.trim()) && (
                <p className="mt-2 text-sm text-text-muted" aria-hidden="true">— {t('reports.notReported')}</p>
              )}
            </ScrollReveal>
            <div className="mt-10">
              <Timeline items={report.items} />
            </div>
            <div className="mt-6 space-y-1 text-sm text-text-muted">
              <p>{t('reports.attendanceNote')}</p>
              <p>{t('reports.attendanceAwayNote')}</p>
            </div>
          </div>
        </section>
      )}

      {report.photos.length > 0 && <Photos photos={report.photos} />}

      <div className="border-t border-white/5">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-4 py-12 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <Link to="/reports" className="inline-flex min-h-11 items-center gap-2 text-sm font-heading font-semibold uppercase tracking-wider text-text-secondary hover:text-text-primary">
            {t('reports.allReports')}
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
          {report.pdf_available && <PdfButton year={report.year} onDownload={onDownloadPdf} />}
        </div>
      </div>
    </article>
  );
}
