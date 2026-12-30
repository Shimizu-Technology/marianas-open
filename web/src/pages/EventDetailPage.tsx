import { SponsorTiers, SponsorPlacementsError } from '../components/SponsorPlacements';
import { useSponsorPlacements } from '../hooks/useSponsorPlacements';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, ArrowUpRight, Check, Copy, Mail, Phone } from 'lucide-react';
import SocialShare from '../components/SocialShare';
import QRShare from '../components/QRShare';
import FeeTable from '../components/site/FeeTable';
import MatDay from '../components/site/MatDay';
import { MAT_SEAMS, matLabel } from '../components/site/matShapes';
import { Registration, WatchNow } from '../components/site/EventActions';
import { PhaseLabel, PhotoOpening, SectionTitle, Stars, Unbroken, fitWords, useEventDates } from '../components/site/ui';
import EventResultsSection from '../components/EventResultsSection';
import SEO from '../components/SEO';
import NotFoundPage from './NotFoundPage';
import { useEvents } from '../hooks/useApi';
import { getEventHeroImage, isBrowserPreviewableImage, ownPicture, resolveMediaUrl, getSponsorLogo, normalizeExternalUrl } from '../utils/images';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { useSiteImages, getImageUrl } from '../hooks/useSiteImages';
import { eventPhase, formatVenueAddress, getCurrentMainEvent, getOfficialResultsLinks, hasEventResults } from '../utils/events';
import { getPublicImageLabel, isGeneratedImageName } from '../utils/gallery';
import { getDateLocale } from '../utils/dateLocale';
import { nameWithoutYear } from '../utils/labels';
import { useGalleryMix } from '../hooks/useGalleryMix';
import { useResultCounts } from '../hooks/useResultCounts';
import { usePostHog } from '../providers/PostHogProvider';
import type { EventAccommodation, EventTicketOption, EventTravelItem } from '../services/api';

const EVENT_POSTER_MAP: Record<string, { src: string; label: string }> = {
  'copa-de-marianas-2026': {
    src: '/images/poster-copa.jpg',
    label: 'Guam Copa de Marianas 2026',
  },
};

const EVENT_TICKET_FLYER_MAP: Record<string, { src: string; srcSet: string }> = {
  'marianas-open-2026': {
    src: '/images/tickets/marianas-open-2026-ticket-sales-1080.jpg',
    srcSet: '/images/tickets/marianas-open-2026-ticket-sales-640.jpg 640w, /images/tickets/marianas-open-2026-ticket-sales-1080.jpg 1081w',
  },
};

function formatTicketPrice(value: string | null | undefined, language: string) {
  if (!value) return '—';
  const amount = Number(value);
  return Number.isFinite(amount)
    ? new Intl.NumberFormat(getDateLocale(language), { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(amount)
    : value;
}

function splitCommaSeparated(value: string | null | undefined) {
  return value ? value.split(/\s*,\s*/).filter(Boolean) : [];
}

function hasMeaningfulText(value: string | null | undefined) {
  return !!value && value.trim().length > 0;
}

function getValidItems<T extends { title?: string | null; description?: string | null }>(items: T[] | null | undefined) {
  return (items ?? []).filter(item => hasMeaningfulText(item.title) && hasMeaningfulText(item.description));
}

async function copyTextToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  const copied = document.execCommand('copy');
  textarea.remove();
  if (!copied) throw new Error('Copy command was unavailable');
}

function TravelItemCard({
  item,
  onCodeCopied,
  onLinkClicked,
}: {
  item: EventTravelItem;
  onCodeCopied: (item: EventTravelItem) => void;
  onLinkClicked: (item: EventTravelItem, url: string) => void;
}) {
  const { t } = useTranslation();
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
  const resetTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const code = item.code?.trim() || '';
  const href = normalizeExternalUrl(item.url);
  const isOffer = item.kind === 'offer' && code.length > 0;

  useEffect(() => () => {
    if (resetTimer.current) clearTimeout(resetTimer.current);
  }, []);

  const handleCopy = async () => {
    try {
      await copyTextToClipboard(code);
      setCopyStatus('copied');
      onCodeCopied(item);
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopyStatus('idle'), 2_000);
    } catch {
      setCopyStatus('error');
      if (resetTimer.current) clearTimeout(resetTimer.current);
      resetTimer.current = setTimeout(() => setCopyStatus('idle'), 3_000);
    }
  };

  const more = href && (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={() => onLinkClicked(item, href)} className="textlink mt-2">
      {item.link_label || t('event.learnMoreLink', 'Learn more')}<ArrowUpRight size={17} aria-hidden="true" />
    </a>
  );

  if (isOffer) {
    return (
      <div className="on-line rounded p-6 md:col-span-2 lg:p-9">
        <p className="font-semibold">{t('event.travelOffer', 'Travel offer')}</p>
        <h3 className="mt-1 text-2xl leading-tight font-extrabold">{item.title}</h3>
        {item.description && <p className="mt-3 max-w-2xl">{item.description}</p>}
        <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
          <p><span className="block font-semibold">{t('event.offerCode', 'Offer code')}</span><code className="font-mono text-2xl font-bold break-all">{code}</code></p>
          <button type="button" onClick={handleCopy} className="btn btn-ink" aria-label={`${t('event.copyOfferCode', 'Copy code')} ${code}`}>
            {copyStatus === 'copied' ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
            {copyStatus === 'copied' ? t('event.offerCodeCopied', 'Copied') : copyStatus === 'error' ? t('event.copyOfferCodeError', 'Try again') : t('event.copyOfferCode', 'Copy code')}
          </button>
          <span className="sr-only" role="status" aria-live="polite">
            {copyStatus === 'copied'
              ? t('event.offerCodeCopiedStatus', 'Offer code copied to clipboard')
              : copyStatus === 'error'
                ? t('event.copyOfferCodeErrorStatus', 'Unable to copy the offer code. Select the code and copy it manually.')
                : ''}
          </span>
        </div>
        {more}
      </div>
    );
  }

  return (
    <div className="border-t-2 border-ink pt-4">
      <h3 className="text-xl font-extrabold">{item.title}</h3>
      {item.value && <p className="mt-1 text-lg font-bold">{item.value}</p>}
      {item.description && <p className="mt-2 text-slate">{item.description}</p>}
      {more}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 border-b border-seam py-3 sm:grid-cols-[9rem_1fr]">
      <dt className="font-bold">{label}</dt>
      <dd className="min-w-0 whitespace-pre-line text-slate [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

function Hotel({ hotel }: { hotel: EventAccommodation }) {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const photo = resolveMediaUrl(hotel.image_url);
  const logo = photo ? null : getSponsorLogo(hotel.hotel_name);
  const dates = useEventDates();
  return (
    <article className="grid gap-x-14 gap-y-6 lg:grid-cols-2">
      {photo
        ? <img src={photo} alt="" loading="lazy" className="aspect-[3/2] w-full rounded bg-seam object-cover" />
        : logo && <div className="flex aspect-[3/2] items-center justify-center rounded bg-ink p-10"><img src={logo} alt="" loading="lazy" className="max-h-full w-full max-w-sm object-contain" /></div>}
      <div>
        <h3 className="text-2xl font-extrabold">{tf(hotel, 'hotel_name')}</h3>
        {hotel.description && <p className="mt-3 whitespace-pre-line text-slate">{tf(hotel, 'description')}</p>}
        <dl className="mt-5 border-t-2 border-ink">
          {hotel.room_types && <Fact label={t('event.roomTypes', 'Rooms')}>{tf(hotel, 'room_types')}</Fact>}
          {hotel.rate_info && <Fact label={t('event.rates', 'Rates')}><strong className="text-ink">{tf(hotel, 'rate_info')}</strong></Fact>}
          {hotel.inclusions && <Fact label={t('event.inclusions', 'Includes')}>{tf(hotel, 'inclusions')}</Fact>}
          {hotel.check_in_date && hotel.check_out_date && <Fact label={t('event.dates', 'Dates')}>{dates.long({ date: hotel.check_in_date, end_date: hotel.check_out_date })}</Fact>}
          {hotel.booking_code && <Fact label={t('event.promoCode', 'Code')}><strong className="font-mono text-lg text-ink">{hotel.booking_code}</strong></Fact>}
          {splitCommaSeparated(hotel.contact_email).map((email, i) => <Fact key={email} label={i ? '' : t('event.bookingEmails', 'Email')}><a href={`mailto:${email}`} className="flex min-h-11 items-center gap-2 font-semibold text-ink underline sm:min-h-0"><Mail size={17} className="shrink-0" aria-hidden="true" />{email}</a></Fact>)}
          {hotel.contact_phone && <Fact label={t('event.bookingPhone', 'Phone')}><a href={`tel:${hotel.contact_phone.replace(/\s+/g, '')}`} className="flex min-h-11 items-center gap-2 font-semibold text-ink underline sm:min-h-0"><Phone size={17} className="shrink-0" aria-hidden="true" />{hotel.contact_phone}</a></Fact>}
        </dl>
        {hotel.booking_url && <a href={hotel.booking_url} target="_blank" rel="noopener noreferrer" className="btn btn-ink mt-6">{t('event.bookNow', 'Book Now')}<ArrowUpRight size={18} aria-hidden="true" /></a>}
      </div>
    </article>
  );
}

export default function EventDetailPage() {
  const { t, i18n } = useTranslation();
  const { slug } = useParams<{ slug: string }>();
  const { hash } = useLocation();
  const posthog = usePostHog();
  const { events, loading, error, retry } = useEvents();


  const { images: siteImages } = useSiteImages();

  const { tf, tfa } = useTranslatedField();
  const dates = useEventDates();

  const selectedEvents = useMemo(() => {
    const selected = slug ? events.find(e => e.slug === slug) : getCurrentMainEvent(events);
    return selected ? [selected] : [];
  }, [events, slug]);
  const { events: countedEvents, loading: resultsLoading } = useResultCounts(selectedEvents);
  const mainEvent = countedEvents[0] ?? null;
  const mix = useGalleryMix(mainEvent?.slug, (mainEvent?.gallery_images_count ?? 0) > 0);
  const { placements: sponsorPlacements, error: placementsError, retry: retryPlacements } = useSponsorPlacements(mainEvent?.id, Boolean(mainEvent));
  const [readyResultsSlug, setReadyResultsSlug] = useState<string | null>(null);
  const onResultsReady = useCallback((eventSlug: string) => setReadyResultsSlug(eventSlug), []);
  useEffect(() => {
    if (hash !== '#results' || loading || resultsLoading || !mainEvent || eventPhase(mainEvent) !== 'completed') return;
    if (hasEventResults(mainEvent) && readyResultsSlug !== mainEvent.slug) return;
    // Wait until the archive is visible and the route's scroll reset has finished.
    const frame = requestAnimationFrame(() => document.getElementById('results')?.scrollIntoView({ block: 'start', behavior: 'instant' }));
    return () => cancelAnimationFrame(frame);
  }, [hash, loading, resultsLoading, mainEvent, readyResultsSlug]);

  if (loading || resultsLoading) {
    return (
      <div className="min-h-[90rem] bg-white" role="status">
        <div className="mat" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties}><div className="mat-floor h-[38rem]"><p className="wrap py-8 font-bold">{t('common.loading')}</p></div></div>
      </div>
    );
  }

  if (error) {
    return (
      <section role="alert" className="on-gi band min-h-[36rem]">
        <div className="wrap">
          <SectionTitle as="h1">{t('eventDetail.loadErrorTitle')}</SectionTitle>
          <p className="mt-5 text-lg text-slate">{t('eventDetail.loadErrorMessage')}</p>
          <button type="button" onClick={retry} className="btn btn-ink mt-7">{t('eventDetail.retry')}</button>
        </div>
      </section>
    );
  }

  if (!mainEvent) {
    return slug ? <NotFoundPage /> : <Navigate to="/calendar" replace />;
  }

  const phase = eventPhase(mainEvent);
  const isCompleted = phase === 'completed';
  const isCancelled = phase === 'cancelled';
  const isClosed = isCompleted || isCancelled;
  const officialResultsLinks = getOfficialResultsLinks(mainEvent);

  // Translated dynamic fields (fall back to English original when translation unavailable)
  const eventName = tf(mainEvent, 'name') || mainEvent?.name || '';
  const eventDescription = tf(mainEvent, 'description');
  const eventVenueName = tf(mainEvent, 'venue_name') || mainEvent?.venue_name || '';
  const eventCity = tf(mainEvent, 'city') || mainEvent?.city || '';
  const eventCountry = tf(mainEvent, 'country') || mainEvent?.country || '';
  const eventScheduleNote = tf(mainEvent, 'schedule_note');
  const eventPrizeTitle = tf(mainEvent, 'prize_title');
  const eventPrizeDescription = tf(mainEvent, 'prize_description');
  const eventTravelDescription = tf(mainEvent, 'travel_description');
  const eventVisaDescription = tf(mainEvent, 'visa_description');
  const eventTaglineRaw = tf(mainEvent, 'tagline');

  // Schedule: only from API, no hardcoded fallback
  const hasRealScheduleItems = !!mainEvent && (mainEvent.event_schedule_items?.length ?? 0) > 0;
  const scheduleItems = hasRealScheduleItems
    ? [...mainEvent.event_schedule_items]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map(item => ({ time: item.time, event: tf(item, 'description') || item.description }))
    : [];
  const scheduleDescription = hasRealScheduleItems
    ? (eventScheduleNote?.trim()
        || t(
          'event.scheduleOrganizerDesc',
          'Official match schedule provided by the organizer. Matches may begin up to 30 minutes early, so athletes should be in the warm-up area at least 40 minutes before their division.'
        ))
    : isCompleted
      ? t('event.scheduleUnavailablePast', 'Official schedule was not published for this event.')
      : t('event.scheduleComingSoon', 'Official schedule will be posted once it is released by the organizer.');

  // Prizes: only from API, no hardcoded fallback
  const hasCashPrizes = mainEvent?.prize_categories?.some(c => Number(c.amount) > 0) ?? false;
  const hasTripPackages = mainEvent?.prize_categories?.some(c => Number(c.amount) === 0) ?? false;

  const prizeBreakdown = mainEvent && mainEvent.prize_categories?.length > 0
    ? [...mainEvent.prize_categories]
        .sort((a, b) => a.sort_order - b.sort_order)
        .map(cat => {
          const amt = Number(cat.amount);
          return {
            division: tf(cat, 'name') || cat.name,
            prize: amt > 0 ? `$${amt.toLocaleString(getDateLocale(i18n.language))}` : '',
          };
        })
    : [];

  const hasPrizeBreakdown = prizeBreakdown.length > 0;
  const prizePoolDisplay = mainEvent?.prize_pool ? `$${Number(mainEvent.prize_pool).toLocaleString(getDateLocale(i18n.language))}` : null;

  const activeAccommodations = (mainEvent?.event_accommodations ?? [])
    .filter(a => a.active)
    .sort((a, b) => a.sort_order - b.sort_order);
  // Use translated JSONB arrays for current locale (falls back to English)
  const venueHighlightsRaw = mainEvent ? tfa<typeof mainEvent, { title: string; description: string }>(mainEvent, 'venue_highlights' as keyof typeof mainEvent & string) : [];
  const venueHighlights = getValidItems(venueHighlightsRaw.length > 0 ? venueHighlightsRaw : mainEvent?.venue_highlights);

  const registrationStepsRaw = mainEvent ? tfa<typeof mainEvent, { title: string; description: string; url?: string; link_label?: string }>(mainEvent, 'registration_steps' as keyof typeof mainEvent & string) : [];
  const registrationSteps = (registrationStepsRaw.length > 0 ? registrationStepsRaw : (mainEvent?.registration_steps ?? [])).filter(step => hasMeaningfulText(step.title) && hasMeaningfulText(step.description));

  const registrationFeeSectionsRaw = mainEvent ? tfa<typeof mainEvent, { title: string; rows?: { deadline: string; fee: string; option: string }[] }>(mainEvent, 'registration_fee_sections' as keyof typeof mainEvent & string) : [];
  const registrationFeeSections = (registrationFeeSectionsRaw.length > 0 ? registrationFeeSectionsRaw : (mainEvent?.registration_fee_sections ?? []))
    .filter(section => hasMeaningfulText(section.title) && (section.rows ?? []).some(row => hasMeaningfulText(row.deadline) && hasMeaningfulText(row.fee) && hasMeaningfulText(row.option)));

  const registrationInfoItemsRaw = mainEvent ? tfa<typeof mainEvent, { label: string; value: string }>(mainEvent, 'registration_info_items' as keyof typeof mainEvent & string) : [];
  const registrationInfoItems = (registrationInfoItemsRaw.length > 0 ? registrationInfoItemsRaw : (mainEvent?.registration_info_items ?? []))
    .filter(item => hasMeaningfulText(item.label) && hasMeaningfulText(item.value));

  const travelItemsRaw = mainEvent ? tfa<typeof mainEvent, EventTravelItem>(mainEvent, 'travel_items' as keyof typeof mainEvent & string) : [];
  const travelItems = (travelItemsRaw.length > 0 ? travelItemsRaw : (mainEvent?.travel_items ?? [])).filter(item => hasMeaningfulText(item.title) && (hasMeaningfulText(item.description) || hasMeaningfulText(item.value) || hasMeaningfulText(item.code)));

  const visaItemsRaw = mainEvent ? tfa<typeof mainEvent, { title: string; description: string }>(mainEvent, 'visa_items' as keyof typeof mainEvent & string) : [];
  const visaItems = getValidItems(visaItemsRaw.length > 0 ? visaItemsRaw : mainEvent?.visa_items);

  // Only the main championship has a standing tagline. Other events show a tagline
  // or star rating only when the organizers have actually published one.
  const eventTagline = isClosed ? '' : eventTaglineRaw;
  const eventStars = mainEvent?.asjjf_stars && mainEvent.asjjf_stars > 0 ? mainEvent.asjjf_stars : null;
  const shareUrl = mainEvent?.slug
    ? `https://marianasopen.com/events/${mainEvent.slug}`
    : 'https://marianasopen.com';
  // Registration steps: only from API
  const displayRegistrationSteps = registrationSteps.length > 0
    ? registrationSteps.map((step, idx) => ({
        step: String(idx + 1).padStart(2, '0'),
        title: step.title,
        desc: step.description,
        url: step.url || '',
        linkLabel: step.link_label || '',
      }))
    : [];
  const ticketSalesUrl = normalizeExternalUrl(mainEvent?.ticket_sales_url);
  const translatedTicketOptions = mainEvent
    ? tfa<typeof mainEvent, EventTicketOption>(mainEvent, 'ticket_options')
    : [];
  const ticketOptions = translatedTicketOptions.length > 0
    ? translatedTicketOptions
    : (mainEvent?.ticket_options ?? []);
  const staticTicketFlyer = mainEvent?.slug ? EVENT_TICKET_FLYER_MAP[mainEvent.slug] : undefined;
  const uploadedTicketFlyer = resolveMediaUrl(mainEvent?.ticket_banner_image_url);
  const ticketFlyer = uploadedTicketFlyer
    ? { src: uploadedTicketFlyer, srcSet: undefined }
    : staticTicketFlyer;
  const ticketSalesStatus = mainEvent?.ticket_sales_status ?? 'unavailable';
  const ticketSalesAreActive = !isClosed && ticketSalesStatus === 'on_sale';
  const canBuySpectatorTickets = ticketSalesAreActive && !!ticketSalesUrl;
  const canShowTicketSection = ticketSalesStatus !== 'unavailable'
    && (ticketSalesStatus !== 'on_sale'
      || !!ticketFlyer
      || ticketOptions.length > 0
      || !!ticketSalesUrl
      || !!mainEvent?.ticket_in_person_name);
  const travelDescription = eventTravelDescription || '';
  const displayTravelItems = travelItems;
  const visaDescription = eventVisaDescription || '';
  const displayVisaItems = visaItems;
  const shouldShowTravelSection = hasMeaningfulText(travelDescription)
    || hasMeaningfulText(visaDescription)
    || displayTravelItems.length > 0
    || displayVisaItems.length > 0
    || activeAccommodations.length > 0;
  const uploaded = [...(mainEvent.event_gallery_images ?? [])].filter(image => image.active).sort((a, b) => a.sort_order - b.sort_order);
  const galleryImages = (mix?.length ? mix : mix ? uploaded : [])
    .map(image => {
      const src = image.thumbnail_url || (isBrowserPreviewableImage(image.content_type) ? image.image_url : null);
      return { image, src: resolveMediaUrl(src) };
    })
    .filter(({ src }) => src)
    .map(({ image, src }) => ({
      id: image.id,
      src: src || '',
      large: resolveMediaUrl(image.large_url) || src || '',
      alt: image.alt_text && !isGeneratedImageName(image.alt_text) ? image.alt_text : getPublicImageLabel(image) || eventName,
      caption: getPublicImageLabel(image),
    }));
  const galleryImagesCount = mainEvent?.gallery_images_count ?? galleryImages.length;

  const shareText = mainEvent
    ? `${eventName} — ${dates.long(mainEvent)} — ${eventVenueName}`
    : t('event.shareText');

  const eventDefaultImage = getImageUrl(siteImages, 'event_default', '', 0) || null;
  const heroImageUrl = ownPicture(mainEvent)?.src ?? getEventHeroImage(mainEvent?.slug || 'marianas-open-2026', mainEvent?.hero_image_url ?? null, eventDefaultImage);
  const canonicalPath = mainEvent?.slug
    ? `/events/${mainEvent.slug}`
    : slug
      ? `/events/${slug}`
      : '/events';
  const seoTitle = mainEvent
    ? `${eventName} ${dates.long(mainEvent)}`
    : 'Event Details';
  const seoDescription = isCompleted
    ? t('season.eventRecap', { event: eventName, date: dates.long(mainEvent), city: eventCity, country: eventCountry })
    : isCancelled
      ? `${eventName}. ${t('season.cancelledDescription')}`
      : `${eventName} takes place at ${eventVenueName} in ${eventCity}, ${eventCountry} on ${dates.long(mainEvent)}.`;
  const eventSchema = mainEvent ? {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name: eventName,
    description: seoDescription,
    startDate: mainEvent.date,
    endDate: mainEvent.end_date || mainEvent.date,
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    eventStatus: isCompleted
      ? 'https://schema.org/EventCompleted'
      : isCancelled
        ? 'https://schema.org/EventCancelled'
        : 'https://schema.org/EventScheduled',
    image: heroImageUrl ? [heroImageUrl] : undefined,
    location: {
      '@type': 'Place',
      name: eventVenueName,
      address: {
        '@type': 'PostalAddress',
        streetAddress: mainEvent.venue_address,
        addressLocality: eventCity,
        addressCountry: mainEvent.country_code || eventCountry,
      },
    },
    organizer: {
      '@type': 'SportsOrganization',
      name: 'Marianas Open',
      url: 'https://marianasopen.com',
    },
    url: `https://marianasopen.com/events/${mainEvent.slug}`,
  } : null;

  const staticEventPoster = mainEvent?.slug ? EVENT_POSTER_MAP[mainEvent.slug] : undefined;
  const uploadedEventPoster = resolveMediaUrl(mainEvent?.poster_image_url);
  const eventPoster = uploadedEventPoster
    ? { src: uploadedEventPoster, label: eventName }
    : staticEventPoster;

  const trackTicketClick = (placement: 'hero' | 'details') => {
    posthog?.capture('spectator_ticket_clicked', {
      event_slug: mainEvent?.slug,
      ticket_provider: ticketSalesUrl ? new URL(ticketSalesUrl).hostname : undefined,
      placement,
    });
  };

  const trackTravelCodeCopy = (item: EventTravelItem) => {
    posthog?.capture('travel_offer_code_copied', {
      event_slug: mainEvent?.slug,
      offer_key: item.key,
      offer_title: item.title,
    });
  };

  const trackTravelLinkClick = (item: EventTravelItem, url: string) => {
    posthog?.capture('travel_link_clicked', {
      event_slug: mainEvent?.slug,
      travel_item_key: item.key,
      travel_item_kind: item.kind || 'info',
      destination_host: new URL(url).hostname,
    });
  };

  const month = dates.monthParts(mainEvent);
  // The mat already says the year in large letters.
  const matTitle = nameWithoutYear(eventName, mainEvent.date);
  const twoDays = !!mainEvent.end_date && mainEvent.end_date !== mainEvent.date;
  const mapUrl = mainEvent.latitude && mainEvent.longitude
    ? `https://maps.google.com/?q=${mainEvent.latitude},${mainEvent.longitude}`
    : `https://maps.google.com/?q=${encodeURIComponent(mainEvent.venue_address ? `${mainEvent.venue_address}, ${eventCity}, ${eventCountry}` : `${eventVenueName} ${eventCity} ${eventCountry}`)}`;
  const hasPrizes = hasCashPrizes || hasTripPackages || !!prizePoolDisplay;
  const hasFeeSection = registrationFeeSections.length > 0 || registrationInfoItems.length > 0;
  const facts = (
    <>
      <p className="mt-5 text-xl leading-snug font-bold lg:text-2xl">{dates.long(mainEvent)}</p>
      <p className="mt-1 text-lg leading-snug">{[eventVenueName, eventCity, eventCountry].filter((part, i, all) => part && all.indexOf(part) === i).join(', ')}</p>
    </>
  );
  const galleryLink = galleryImagesCount > 0 && (
    <Link to={`/events/${mainEvent.slug}/gallery`} className="btn btn-outline">{t('season.viewGallery')} ({galleryImagesCount.toLocaleString(getDateLocale(i18n.language))})</Link>
  );

  // A finished event opens on a photo of its own. Without one it opens on the mat, with its date.
  const hasPhotos = galleryImagesCount > 0 && (!mix || galleryImages.length > 0);
  const opensOnPhoto = isCompleted && hasPhotos;
  const opening = opensOnPhoto && galleryImages.length > 8 ? 1 : 0;
  const preview = mix ? galleryImages.slice(opening, opening + 8) : [];
  const gallerySection = hasPhotos ? (
    <section id="gallery" className="on-ink band" aria-label={t('season.gallery')}>
      <div className="wrap">
        <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
          <SectionTitle>{t('season.gallery')}</SectionTitle>
          <Link to={`/events/${mainEvent.slug}/gallery`} className="textlink">{t('season.viewAllPhotos')} ({galleryImagesCount.toLocaleString(getDateLocale(i18n.language))})<ArrowRight size={18} aria-hidden="true" /></Link>
        </div>
      </div>
      <div className="mt-7 grid grid-cols-2 gap-1 lg:grid-cols-4">
        {!mix && Array.from({ length: Math.min(8, galleryImagesCount) }, (_, i) => <div key={i} className="aspect-[3/2] bg-ink-2" />)}
        {preview.map(img => (
          <Link key={img.id} to={`/events/${mainEvent.slug}/gallery?photo=${img.id}`} className="block aspect-[3/2] overflow-hidden bg-ink-2">
            <img src={img.src} alt={img.alt} loading="lazy" decoding="async" className="size-full object-cover" />
          </Link>
        ))}
      </div>
    </section>
  ) : null;

  const finishedLinks = (hasEventResults(mainEvent) || galleryLink) && (
    <div className="mt-6 flex flex-wrap gap-3">
      {hasEventResults(mainEvent) && <a href="#results" className="btn btn-line">{t('results.viewResults')}</a>}
      {galleryLink}
    </div>
  );

  const awaitingResults = isCompleted && hasEventResults(mainEvent) && readyResultsSlug !== mainEvent.slug;

  return (
    <>
      <SEO title={seoTitle} description={seoDescription} path={canonicalPath} image={heroImageUrl} type="website" structuredData={eventSchema ? [eventSchema] : []} />

      {opensOnPhoto ? (
        <PhotoOpening src={galleryImages[0]?.large}>
            <PhaseLabel phase={phase} className="text-line" />
            <h1 className="display event-title mt-2" style={{ '--fit': fitWords(eventName, 10) } as CSSProperties}><Unbroken text={eventName} /></h1>
            {facts}
            <Stars count={eventStars} className="mt-3 text-line" />
            {finishedLinks}
        </PhotoOpening>
      ) : (
        <section className="mat" style={{ '--mat-seams': MAT_SEAMS } as CSSProperties}>
          <div className="mat-floor event-mat" data-range={twoDays}>
            <div className="event-mat-copy">
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[1.1875rem] text-line"><PhaseLabel phase={phase} /><Stars count={eventStars} /></p>
              <h1 className={`display event-title mt-2 ${isCancelled ? 'line-through' : ''}`} style={{ '--fit': fitWords(matTitle, 10) } as CSSProperties}><Unbroken text={matTitle} /></h1>
              {eventTagline && <p className="mt-3 text-xl font-bold">{eventTagline}</p>}
              {facts}
              {!isClosed && hasPrizes && <p className="mt-3 text-[1.1875rem] font-extrabold text-line">{hasCashPrizes ? (prizePoolDisplay || t('event.totalPrizePool')) : hasTripPackages ? t('event.tripPackages', 'Trip Packages to Guam') : prizePoolDisplay}</p>}
              {isCancelled ? (
                <div className="mt-5 max-w-xl">
                  <p className="text-lg">{t('season.cancelledDescription')}</p>
                  <Link to="/calendar" className="btn btn-line mt-5">{t('hero.learnMore')}</Link>
                </div>
              ) : isCompleted ? finishedLinks : (
                <>
                  <Registration event={mainEvent} className="mt-6" />
                  <div className="mt-3 flex flex-wrap gap-3">
                    <WatchNow event={mainEvent} />
                    {canBuySpectatorTickets && <a href={ticketSalesUrl || undefined} target="_blank" rel="noopener noreferrer" onClick={() => trackTicketClick('hero')} className="btn btn-gi">{t('event.buySpectatorTickets', 'Buy Spectator Tickets')}<ArrowUpRight size={18} aria-hidden="true" /></a>}
                    {galleryLink}
                  </div>
                </>
              )}
            </div>
            {mainEvent.date && (
              <div className="event-mat-date" aria-hidden="true">
                <p className="season-mat-month display" style={{ '--fit': Math.min(1, 12.5 / month.map(part => part.value).join('').length) } as CSSProperties}>
                  <span>{month.map((part, i) => part.type === 'year' ? <span key={i} className="text-line">{part.value}</span> : part.value)}</span>
                </p>
                <MatDay label={matLabel(mainEvent.date, mainEvent.end_date)} laid={!isCancelled} drop />
              </div>
            )}
          </div>
        </section>
      )}

      {isCompleted && (
        <div id="results" className="scroll-mt-16 lg:scroll-mt-[4.5rem]">
          {hasEventResults(mainEvent) ? (
            <EventResultsSection eventSlug={mainEvent.slug} sourceUrls={officialResultsLinks} importedAt={mainEvent.results_imported_at} onReady={onResultsReady} />
          ) : (
            <section className="on-gi band">
              <div className="wrap">
                <SectionTitle>{t('results.title')}</SectionTitle>
                <p className="mt-5 max-w-2xl text-lg text-slate">{t(mainEvent.results_count === 0 ? 'season.resultsFinalizing' : 'season.resultsUnavailable')}</p>
                {officialResultsLinks.length > 0 && (
                  <div className="mt-6 flex flex-wrap gap-3">
                    {officialResultsLinks.map((url, index) => (
                      <a key={url} href={url} target="_blank" rel="noopener noreferrer" className="btn btn-ink">
                        {t('season.officialResults')}{officialResultsLinks.length > 1 ? ` (${index + 1})` : ''}<ArrowUpRight size={18} aria-hidden="true" />
                      </a>
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {!awaitingResults && <>
        {isCompleted && <>
          {gallerySection}
          <section className="on-tape band">
            <div className="wrap">
              <h2 className="text-2xl font-extrabold">{t('season.recap')}</h2>
              <p className="mt-3 max-w-3xl text-lg text-slate">{t('season.eventRecap', { event: eventName, date: dates.long(mainEvent), city: eventCity, country: eventCountry })}</p>
              {eventVenueName && <p className="mt-1 text-lg text-slate">{eventVenueName}</p>}
              <Link to="/events/past" className="textlink mt-3">{t('nav.pastEvents')}<ArrowRight size={18} aria-hidden="true" /></Link>
            </div>
          </section>
        </>}

        {!isClosed && <>
          {(eventPoster || hasMeaningfulText(eventDescription) || hasFeeSection) && (
            <section className="on-gi band">
              <div className={`wrap grid gap-x-16 gap-y-10 ${eventPoster ? 'lg:grid-cols-[22rem_1fr] xl:grid-cols-[26rem_1fr]' : ''}`}>
                {eventPoster && (
                  <a href={eventPoster.src} target="_blank" rel="noopener noreferrer" aria-label={`${t('event.officialPoster', 'Official Poster')}: ${eventPoster.label}`} className="order-2 block lg:order-1">
                    <img src={eventPoster.src} alt={eventPoster.label} loading="lazy" className="mx-auto block h-auto max-h-[40rem] w-full object-contain lg:object-top" />
                    <span className="textlink mt-2">{t('event.officialPoster', 'Official Poster')}<ArrowUpRight size={17} aria-hidden="true" /></span>
                  </a>
                )}
                <div className="order-1 min-w-0 lg:order-2">
                  {hasMeaningfulText(eventDescription) && <p className="max-w-2xl text-xl leading-relaxed whitespace-pre-line text-slate">{eventDescription}</p>}
                  {registrationFeeSections.length > 0 && (
                    <div className={hasMeaningfulText(eventDescription) ? 'mt-10' : ''}>
                      <SectionTitle>{t('event.registrationFees', 'Registration Fees')}</SectionTitle>
                      <div className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
                        {registrationFeeSections.map((section, i) => (
                          <FeeTable key={section.title} title={section.title} rows={section.rows ?? []} published={mainEvent.registration_fee_sections?.length === registrationFeeSections.length ? mainEvent.registration_fee_sections[i].rows ?? [] : []} countryCode={mainEvent.country_code} />
                        ))}
                      </div>
                      <Registration event={mainEvent} tone="ink" className="mt-7" />
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {registrationInfoItems.length > 0 && (
            <section className="on-ink band">
              <div className="wrap">
                <SectionTitle>{t('event.importantRegistrationInfo', 'Important Registration Info')}</SectionTitle>
                <dl className="mt-8 grid gap-x-14 gap-y-7 md:grid-cols-2 lg:grid-cols-3">
                  {registrationInfoItems.map(item => (
                    <div key={`${item.label}-${item.value}`} className="border-t-2 border-line pt-3">
                      <dt className="text-lg font-extrabold">{item.label}</dt>
                      <dd className="mt-1 whitespace-pre-line text-mist [overflow-wrap:anywhere]">{/^\S+@\S+\.\S+$/.test(item.value.trim()) ? <a href={`mailto:${item.value.trim()}`} className="inline-flex min-h-11 items-center font-semibold text-white underline">{item.value}</a> : item.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            </section>
          )}

          {displayRegistrationSteps.length > 0 && (
            <section className="on-gi band">
              <div className="wrap">
                <SectionTitle>{t('event.howToRegister')}</SectionTitle>
                <ol className="mt-8 grid gap-x-12 gap-y-9 md:grid-cols-3">
                  {displayRegistrationSteps.map((step, i) => (
                    <li key={step.step}>
                      <span className="display text-5xl text-mat" aria-hidden="true">{i + 1}</span>
                      <h3 className="mt-2 text-xl font-extrabold">{step.title}</h3>
                      <p className="mt-1 text-slate">{step.desc}</p>
                      {step.url && <a href={step.url} target="_blank" rel="noopener noreferrer" className="textlink">{step.linkLabel || t('event.learnMoreLink', 'Learn more')}<ArrowUpRight size={17} aria-hidden="true" /></a>}
                    </li>
                  ))}
                </ol>
                {registrationFeeSections.length === 0 && <Registration event={mainEvent} tone="ink" className="mt-8" />}
              </div>
            </section>
          )}

          {canShowTicketSection && (
            <section id="spectator-tickets" className="on-line band">
              <div className={`wrap grid gap-x-16 gap-y-10 ${ticketSalesAreActive && ticketFlyer ? 'lg:grid-cols-[1.2fr_1fr]' : ''}`}>
                <div className="min-w-0">
                  <SectionTitle>{ticketSalesAreActive
                    ? t('event.ticketsOnSale', 'Tickets on sale now')
                    : ticketSalesStatus === 'sold_out'
                      ? t('event.ticketsSoldOut', 'Tickets Sold Out')
                      : t('event.ticketSalesClosed', 'Ticket Sales Closed')}</SectionTitle>
                  <p className="mt-4 max-w-2xl text-lg">
                    {ticketSalesAreActive
                      ? t('event.ticketIntro', 'Purchase spectator admission online or in person. Competitors should use the separate ASJJF registration links.')
                      : ticketSalesStatus === 'sold_out'
                        ? t('event.ticketsSoldOutDescription', 'Spectator tickets for this event are sold out. Competitor registration is separate.')
                        : t('event.ticketSalesClosedDescription', 'Spectator ticket sales for this event are closed. Competitor registration is separate.')}
                  </p>
                  {ticketSalesAreActive && ticketOptions.length > 0 && (
                    <table className="mt-7 w-full text-left">
                      <thead><tr className="border-b-2 border-ink align-bottom leading-tight">
                        <th className="py-2 pr-3">{t('event.admissionOption', 'Admission')}</th>
                        <th className="w-24 py-2 text-right">{t('event.earlyBird', 'Early Bird')}</th>
                        <th className="w-24 py-2 text-right">{t('event.atTheDoor', 'At the Door')}</th>
                      </tr></thead>
                      <tbody>{ticketOptions.map((option, index) => (
                        <tr key={`${option.label}-${index}`} className="border-b border-ink/25">
                          <td className="py-3 pr-3"><span className="block text-lg leading-snug font-extrabold">{option.label}</span>{option.description && <span className="block leading-snug">{option.description}</span>}</td>
                          <td className="text-right text-2xl font-extrabold">{formatTicketPrice(option.early_bird_price, i18n.language)}</td>
                          <td className="text-right text-xl font-bold">{formatTicketPrice(option.regular_price, i18n.language)}</td>
                        </tr>
                      ))}</tbody>
                    </table>
                  )}
                  {ticketSalesAreActive && (
                    <p className="mt-4 font-bold">
                      {mainEvent.ticket_early_bird_ends_on
                        ? t('event.earlyBirdDeadline', {
                            date: new Date(`${mainEvent.ticket_early_bird_ends_on}T00:00:00`).toLocaleDateString(getDateLocale(i18n.language), { month: 'long', day: 'numeric', year: 'numeric' }),
                            defaultValue: 'Early-bird pricing ends {{date}}.',
                          })
                        : t('event.earlyBirdLimited', 'Early-bird pricing is available for a limited time.')}
                    </p>
                  )}
                  {canBuySpectatorTickets && (
                    <div className="mt-6">
                      <a href={ticketSalesUrl || undefined} target="_blank" rel="noopener noreferrer" onClick={() => trackTicketClick('details')} className="btn btn-ink w-full sm:w-auto">{t('event.buyOnlineGuamTime', 'Buy Tickets Online')}<ArrowUpRight size={18} aria-hidden="true" /></a>
                      <p className="mt-3 max-w-xl text-[0.9375rem]">{t('event.ticketProviderNote', 'Availability, service fees, and checkout terms are controlled by the official ticket provider.')}</p>
                    </div>
                  )}
                  {ticketSalesAreActive && mainEvent.ticket_in_person_name && (
                    <div className="mt-7 border-t-2 border-ink pt-3">
                      <h3 className="font-extrabold">{t('event.inPersonPurchase', 'Buy In Person')}</h3>
                      <p className="mt-1 text-lg font-bold">{mainEvent.ticket_in_person_name}</p>
                      {mainEvent.ticket_in_person_address && <p>{mainEvent.ticket_in_person_address}</p>}
                      {mainEvent.ticket_in_person_phone && <a href={`tel:${mainEvent.ticket_in_person_phone.replace(/[^+\d]/g, '')}`} className="textlink">{mainEvent.ticket_in_person_phone}</a>}
                    </div>
                  )}
                </div>
                {ticketSalesAreActive && ticketFlyer && (
                  <img src={ticketFlyer.src} srcSet={ticketFlyer.srcSet} sizes="(min-width: 1024px) 40vw, 100vw" width="1081" height="1351" loading="lazy" decoding="async" alt={t('event.ticketFlyerAlt', { eventName, defaultValue: `Official ${eventName} spectator ticket sales flyer` })} className="h-auto w-full" />
                )}
              </div>
            </section>
          )}

          {hasPrizes && (
            <section className="on-ink band">
              <div className="wrap grid gap-x-16 gap-y-8 lg:grid-cols-2">
                <div>
                  <h2 className="display text-[clamp(2.25rem,1.4rem+4vw,5rem)] text-line">{hasCashPrizes || prizePoolDisplay ? (prizePoolDisplay || t('event.totalPrizePool')) : eventPrizeTitle?.trim() || t('event.winYourWay', 'Win Your Way to Guam!')}</h2>
                  {(hasCashPrizes || prizePoolDisplay) && prizePoolDisplay && <p className="mt-2 text-xl font-bold">{t('event.totalPrizePool')}</p>}
                  {!hasCashPrizes && hasTripPackages && eventPrizeDescription?.trim() && <p className="mt-4 max-w-xl text-lg text-mist">{eventPrizeDescription.trim()}</p>}
                </div>
                {hasPrizeBreakdown && (
                  <ul className="border-t-2 border-line">{prizeBreakdown.map((item, i) => (
                    <li key={i} className="flex justify-between gap-5 border-b border-ink-3 py-3"><span>{item.division}</span>{item.prize && <strong className="shrink-0">{item.prize}</strong>}</li>
                  ))}</ul>
                )}
              </div>
            </section>
          )}

          <section className="on-tape band">
            <div className="wrap grid gap-x-16 gap-y-14 lg:grid-cols-2">
              <div>
                <SectionTitle>{t('event.schedule')}</SectionTitle>
                <p className="mt-4 max-w-xl text-lg text-slate">{scheduleDescription}</p>
                {scheduleItems.length > 0 && (
                  <ol className="mt-6 border-t-2 border-ink">{scheduleItems.map((item, i) => (
                    <li key={i} className="grid grid-cols-[6.5rem_1fr] gap-4 border-b border-seam py-3"><strong className="tabular-nums">{item.time}</strong><span>{item.event}</span></li>
                  ))}</ol>
                )}
              </div>
              <div>
                <h2 className="text-2xl leading-tight font-extrabold lg:text-3xl">{eventVenueName}</h2>
                <p className="mt-3 text-lg text-slate">{formatVenueAddress(mainEvent.venue_address, eventCity, eventCountry, { city: mainEvent.city, country: mainEvent.country })}</p>
                <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ink mt-5">{t('event.viewOnGoogleMaps')}<ArrowUpRight size={18} aria-hidden="true" /></a>
                {venueHighlights.length > 0 && (
                  <dl className="mt-8 border-t-2 border-ink">{venueHighlights.map((highlight, i) => <Fact key={`${highlight.title}-${i}`} label={highlight.title}>{highlight.description}</Fact>)}</dl>
                )}
              </div>
            </div>
          </section>

          {activeAccommodations.length > 0 && (
            <section className="on-gi band">
              <div className="wrap">
                <SectionTitle>{t('event.officialAccommodation', 'Official Accommodation')}</SectionTitle>
                <p className="mt-4 text-lg text-slate">{t('event.accommodationDesc', 'Special rates available for competing athletes')}</p>
                <div className="mt-9 space-y-14">{activeAccommodations.map(hotel => <Hotel key={hotel.id} hotel={hotel} />)}</div>
              </div>
            </section>
          )}

          {shouldShowTravelSection && (hasMeaningfulText(travelDescription) || displayTravelItems.length > 0 || displayVisaItems.length > 0 || hasMeaningfulText(visaDescription)) && (
            <section className="on-gi band">
              <div className="wrap">
                <SectionTitle>{t('event.travelTitle')}</SectionTitle>
                {travelDescription && <p className="mt-4 max-w-2xl text-lg text-slate">{travelDescription}</p>}
                <div className="mt-9 grid gap-x-14 gap-y-9 md:grid-cols-2">
                  {displayTravelItems.map((item, index) => <TravelItemCard key={item.key || `${item.title}-${index}`} item={item} onCodeCopied={trackTravelCodeCopy} onLinkClicked={trackTravelLinkClick} />)}
                  {(displayVisaItems.length > 0 || visaDescription) && (
                    <div className="border-t-2 border-ink pt-4">
                      <h3 className="text-xl font-extrabold">{t('event.visa')}</h3>
                      {visaDescription && <p className="mt-2 text-slate">{visaDescription}</p>}
                      <dl className="mt-2">{displayVisaItems.map((item, index) => <Fact key={`${item.title}-${index}`} label={item.title}>{item.description}</Fact>)}</dl>
                    </div>
                  )}
                </div>
              </div>
            </section>
          )}

          {gallerySection}
        </>}

        {(sponsorPlacements.length > 0 || placementsError) && (
          <section className="on-gi py-12 lg:py-16">
            <div className="wrap">
              <h2 className="mb-6 text-2xl font-extrabold">{t('home.sponsorsSectionHeading')}</h2>
              {placementsError && <SponsorPlacementsError retry={retryPlacements} />}
              <SponsorTiers placements={sponsorPlacements} event />
            </div>
          </section>
        )}

        <section className="on-tape py-10">
          <div className="wrap flex flex-wrap items-center justify-between gap-5">
            <h2 className="text-xl font-extrabold">{t('event.shareTitle')}</h2>
            <div className="flex flex-wrap items-center gap-2"><SocialShare url={shareUrl} shareText={shareText} /><QRShare /></div>
          </div>
        </section>
      </>}
    </>
  );
}
