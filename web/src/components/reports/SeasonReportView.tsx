import type { CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, Download } from 'lucide-react';
import RichText from './RichText';
import { PhotoOpening, SectionTitle, Unbroken, fitWords } from '../site/ui';
import { useTranslatedField } from '../../hooks/useTranslatedField';
import { resolveMediaUrl } from '../../utils/images';
import { getDateLocale, parseDateLocalSafe } from '../../utils/dateLocale';
import { api, type SeasonReport, type SeasonReportHighlight, type SeasonReportItem, type SeasonReportPhoto } from '../../services/api';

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
  if (value?.trim()) return <span className="text-xl font-extrabold tabular-nums">{value}</span>;
  return <span className="text-slate"><span aria-hidden="true">—</span><span className="sr-only">{t('reports.notReported')}</span></span>;
}

function ItemDetails({ item }: { item: SeasonReportItem }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const name = tf(item, 'name');
  const location = tf(item, 'location');
  const event = item.event;

  return (
    <div className="min-w-0">
      <p className="text-xl leading-tight font-extrabold break-words">
        {event ? <Link to={`/events/${event.slug}`} className="underline decoration-2 underline-offset-4 hover:text-mat">{name}</Link> : name}
      </p>
      <p className="mt-1 text-slate"><span className="font-semibold text-ink">{t(`reports.kinds.${item.kind}`)}</span>{location && <> · {location}</>}</p>
      <RichText text={tf(item, 'notes')} className="mt-3 [&_ul]:space-y-1" />
      {event && event.gallery_images_count > 0 && (
        <Link to={`/events/${event.slug}/gallery`} className="textlink">
          {t('reports.photos')}<span className="sr-only">: {name}</span><ArrowRight size={18} aria-hidden="true" />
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
          <tr className="border-b-2 border-ink align-bottom [&>th]:py-3 [&>th]:pr-6 [&>th]:font-bold">
            <th scope="col" className="w-44">{t('reports.columns.date')}</th>
            <th scope="col">{t('reports.columns.event')}</th>
            <th scope="col" className="w-40 text-right">{t('reports.columns.attendance')}</th>
            <th scope="col" className="w-44 pr-0! text-right">{t('reports.columns.entries')}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ item, date }) => (
            <tr key={item.id} className="border-b border-ink/15 align-top [&>td]:py-6 [&>td]:pr-6">
              <td className="font-semibold">{date}</td>
              <td><ItemDetails item={item} /></td>
              <td className="text-right"><Attendance value={item.local_attendance} /></td>
              <td className="pr-0! text-right"><Attendance value={item.visitor_attendance} /></td>
            </tr>
          ))}
        </tbody>
      </table>

      <ol className="border-t-2 border-ink md:hidden">
        {rows.map(({ item, date }) => (
          <li key={item.id} className="border-b border-ink/20 py-5">
            {date && <p className="mb-1 font-semibold">{date}</p>}
            <ItemDetails item={item} />
            <dl className="mt-3 grid grid-cols-2 gap-x-4">
              <div>
                <dt className="leading-snug text-slate">{t('reports.columns.attendance')}</dt>
                <dd><Attendance value={item.local_attendance} /></dd>
              </div>
              <div>
                <dt className="leading-snug text-slate">{t('reports.columns.entries')}</dt>
                <dd><Attendance value={item.visitor_attendance} /></dd>
              </div>
            </dl>
          </li>
        ))}
      </ol>
    </>
  );
}

function Photos({ photos }: { photos: SeasonReportPhoto[] }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const events = [...new Map(photos.map(photo => [photo.event_slug, photo])).values()];
  const eventName = (photo: SeasonReportPhoto) => tf({ name: photo.event_name, translations: photo.event_translations }, 'name');

  return (
    <section aria-labelledby="report-photos" className="on-ink">
      <div className="wrap band">
        <div id="report-photos"><SectionTitle>{t('reports.photosTitle')}</SectionTitle></div>
        <ul className="mt-8 grid grid-cols-2 gap-1 sm:grid-cols-3 lg:grid-cols-4 lg:gap-2">
          {photos.map(photo => {
            const src = resolveMediaUrl(photo.thumbnail_url || photo.image_url);
            if (!src) return null;
            return (
              <li key={photo.id}>
                <Link to={`/events/${photo.event_slug}/gallery`} className="block">
                  <img src={src} alt={photo.alt_text || photo.caption || eventName(photo)} width={600} height={400} loading="lazy" decoding="async" className="aspect-[3/2] w-full bg-ink-2 object-cover" />
                </Link>
              </li>
            );
          })}
        </ul>
        <ul className="mt-5 flex flex-wrap gap-x-8">
          {events.map(photo => (
            <li key={photo.event_slug}>
              <Link to={`/events/${photo.event_slug}/gallery`} className="textlink">{t('reports.seeAllPhotos', { event: eventName(photo) })}<ArrowRight size={18} aria-hidden="true" /></Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// The public route re-checks access on every click; staff previews pass their own handler.
function PdfButton({ year, onDownload, tone }: { year: number; onDownload?: () => void; tone: 'btn-line' | 'btn-ink' }) {
  const { t } = useTranslation();
  const classes = `btn ${tone}`;
  const content = <><Download size={18} aria-hidden="true" />{t('reports.downloadPdf')}</>;
  if (onDownload) return <button type="button" onClick={onDownload} className={classes}>{content}</button>;
  return <a href={api.seasonReportPdfUrl(year)} className={classes}>{content}</a>;
}

export default function SeasonReportView({ report, onDownloadPdf }: { report: SeasonReport; onDownloadPdf?: () => void }) {
  const { t } = useTranslation();
  const { tf, tfa } = useTranslatedField();
  const cover = resolveMediaUrl(report.cover_image_url);
  const title = tf(report, 'title');
  const subtitle = tf(report, 'subtitle');
  const translatedHighlights = tfa<SeasonReport, SeasonReportHighlight>(report, 'highlights');
  const highlights = (translatedHighlights.length === report.highlights.length ? translatedHighlights : report.highlights)
    .map((highlight, index) => ({ ...highlight, value: report.highlights[index]?.value ?? highlight.value }));
  const sections = report.sections.filter(section => section.heading.trim());
  const opening = (
    <>
      <p className="font-bold text-line">{t('reports.badge')} · {report.year}</p>
      <h1 className="display event-title mt-1 break-words" style={{ '--fit': fitWords(title, 9.5) } as CSSProperties}><Unbroken text={title} /></h1>
      {subtitle && <p className="mt-4 max-w-xl text-lg text-mist lg:text-xl">{subtitle}</p>}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2">
        {report.pdf_available && <PdfButton year={report.year} onDownload={onDownloadPdf} tone="btn-line" />}
        {report.items.length > 0 && <a href="#report-timeline" className="textlink">{t('reports.timelineTitle')}<ArrowRight size={18} aria-hidden="true" /></a>}
      </div>
    </>
  );

  return (
    <article>
      {cover ? <PhotoOpening src={cover}>{opening}</PhotoOpening> : <header className="on-ink"><div className="wrap py-12 lg:py-20">{opening}</div></header>}

      {highlights.length > 0 && (
        <section aria-label={t('reports.highlights')} className="on-line">
          <dl className={`wrap grid grid-cols-2 gap-x-8 gap-y-8 py-10 lg:py-14 ${highlights.length % 4 === 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}>
            {highlights.map((highlight, index) => (
              <div key={index} className="flex flex-col-reverse justify-end">
                <dt className="mt-1 leading-snug font-semibold">{highlight.label}</dt>
                <dd className="display text-[clamp(1.875rem,1.3rem+2.6vw,3.75rem)] [overflow-wrap:anywhere]">{highlight.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {(report.summary || sections.length > 0) && (
        <div className="on-gi">
          <div className="wrap band">
            {report.summary && <RichText text={tf(report, 'summary')} className="max-w-4xl text-xl leading-relaxed font-semibold lg:text-2xl lg:leading-relaxed" />}
            {sections.length > 1 && (
              <nav aria-labelledby="report-contents" className={report.summary ? 'mt-12' : ''}>
                <h2 id="report-contents" className="font-bold">{t('reports.contents')}</h2>
                <ol className="mt-1 flex flex-wrap gap-x-7">{sections.map(section => <li key={section.id}><a href={`#report-section-${section.id}`} className="textlink">{tf(section, 'heading')}</a></li>)}</ol>
              </nav>
            )}
            {sections.length > 0 && (
              <div className={report.summary || sections.length > 1 ? 'mt-12 lg:mt-16' : ''}>
                {sections.map(section => (
                  <section key={section.id} id={`report-section-${section.id}`} aria-labelledby={`report-section-${section.id}-heading`} className="grid scroll-mt-20 gap-x-16 gap-y-4 border-t-2 border-ink py-9 lg:grid-cols-[1fr_1.7fr] lg:py-12">
                    <h2 id={`report-section-${section.id}-heading`} className="text-2xl leading-tight font-extrabold lg:text-3xl">{tf(section, 'heading')}</h2>
                    <RichText text={tf(section, 'body')} />
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {report.items.length > 0 && (
        <section id="report-timeline" aria-label={t('reports.timelineTitle')} className="on-tape scroll-mt-16">
          <div className="wrap band">
            <SectionTitle>{t('reports.timelineTitle')}</SectionTitle>
            <p className="mt-4 max-w-2xl text-lg text-slate">{t('reports.timelineIntro')}</p>
            {report.items.some(item => !item.local_attendance?.trim() || !item.visitor_attendance?.trim()) && <p className="mt-1 text-slate" aria-hidden="true">— {t('reports.notReported')}</p>}
            <div className="mt-8"><Timeline items={report.items} /></div>
            <div className="mt-6 space-y-1 text-slate">
              <p>{t('reports.attendanceNote')}</p>
              <p>{t('reports.attendanceAwayNote')}</p>
            </div>
          </div>
        </section>
      )}

      {report.photos.length > 0 && <Photos photos={report.photos} />}

      <div className="on-line">
        <div className="wrap flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-10">
          <Link to="/reports" className="textlink">{t('reports.allReports')}<ArrowRight size={18} aria-hidden="true" /></Link>
          {report.pdf_available && <PdfButton year={report.year} onDownload={onDownloadPdf} tone="btn-ink" />}
        </div>
      </div>
    </article>
  );
}
