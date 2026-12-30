import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { getPublicImageLabel, isGeneratedImageName } from '../utils/gallery';
import { Busy, LoadProblem, useEventDates } from '../components/site/ui';
import SEO from '../components/SEO';
import { api } from '../services/api';
import type { EventGalleryImage } from '../services/api';
import { useEvents } from '../hooks/useApi';
import { resolveMediaUrl } from '../utils/images';
import { loadGalleryMix } from '../utils/galleryMix';

const PER_PAGE = 24;
const withoutRepeats = (images: EventGalleryImage[]) => [...new Map(images.map(image => [image.id, image])).values()];
const EAGER_IMAGE_COUNT = 4;
const HIGH_PRIORITY_IMAGE_COUNT = 3;
const LARGE_PRELOAD_COUNT = 8;

function preloadImage(url: string | null | undefined) {
  if (!url) return;
  const image = new Image();
  image.decoding = 'async';
  image.src = url;
}

export default function EventGalleryPage() {
  const { slug = '' } = useParams();
  const { t } = useTranslation();
  const dates = useEventDates();
  const { tf } = useTranslatedField();
  const [searchParams] = useSearchParams();
  const requestedPhotoId = searchParams.get('photo');
  const dialogRef = useRef<HTMLDivElement>(null);
  const { events, loading: eventsLoading } = useEvents();
  const event = useMemo(
    () => events.find(candidate => candidate.slug === slug) || null,
    [events, slug],
  );
  const [images, setImages] = useState<EventGalleryImage[]>([]);
  const [categories, setCategories] = useState<{ name: string; count: number }[]>([]);
  const [activeCategory, setActiveCategory] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const loadInitialGallery = async () => {
      try {
        setError('');
        const { first: galleryResult, lead } = await loadGalleryMix(slug, PER_PAGE);
        if (cancelled) return;

        const opening = withoutRepeats([...lead, ...galleryResult.gallery_images]);
        setImages(opening);
        setCategories(galleryResult.categories || []);
        setActiveCategory('');
        setTotal(galleryResult.total);
        setPage(1);
        const requestedIndex = opening.findIndex(image => String(image.id) === requestedPhotoId);
        setActiveIndex(requestedIndex >= 0 ? requestedIndex : null);
      } catch {
        if (!cancelled) {
          setImages([]);
          setCategories([]);
          setActiveCategory('');
          setTotal(0);
          setPage(1);
          setError('season.galleryError');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadInitialGallery();

    return () => {
      cancelled = true;
    };
  }, [slug, requestedPhotoId]);

  const canLoadMore = page * PER_PAGE < total;
  const visibleCategories = categories.filter(category => category.count > 0);
  const activeImage = activeIndex === null ? null : images[activeIndex];
  const activeSrc = activeImage
    ? resolveMediaUrl(activeImage.large_url || activeImage.thumbnail_url)
    : null;
  const activeLabel = activeImage ? getPublicImageLabel(activeImage) : '';

  const structuredData = useMemo(() => {
    if (!event) return undefined;
    return {
      '@context': 'https://schema.org',
      '@type': 'ImageGallery',
      name: `${event.name} — ${t('season.gallery')}`,
      about: event.name,
      image: images.slice(0, 12).map(image => {
        const src = image.thumbnail_url;
        return resolveMediaUrl(src);
      }).filter(Boolean),
    };
  }, [event, images, t]);

  const loadMore = async () => {
    if (!canLoadMore || loadingMore) return;
    setLoadingMore(true);
    try {
      setError('');
      const nextPage = page + 1;
      const params: Record<string, string | number> = { page: nextPage, per_page: PER_PAGE };
      if (activeCategory) params.category = activeCategory;
      const res = await api.getEventGallery(slug, params);
      setImages(current => withoutRepeats([...current, ...res.gallery_images]));
      setCategories(res.categories || []);
      setTotal(res.total);
      setPage(nextPage);
    } catch {
      setError('season.galleryMoreError');
    } finally {
      setLoadingMore(false);
    }
  };

  const loadCategory = async (category: string) => {
    if (category === activeCategory || loadingMore) return;
    const previousCategory = activeCategory;
    setActiveCategory(category);
    setLoadingMore(true);
    setActiveIndex(null);
    try {
      setError('');
      const { first: res, lead } = category
        ? { first: await api.getEventGallery(slug, { page: 1, per_page: PER_PAGE, category }), lead: [] }
        : await loadGalleryMix(slug, PER_PAGE);
      setImages(withoutRepeats([...lead, ...res.gallery_images]));
      setCategories(res.categories || []);
      setTotal(res.total);
      setPage(1);
    } catch {
      setActiveCategory(previousCategory);
      setError('season.galleryError');
    } finally {
      setLoadingMore(false);
    }
  };

  const moveLightbox = useCallback((direction: -1 | 1) => {
    setActiveIndex(current => {
      if (current === null) return current;
      return Math.min(images.length - 1, Math.max(0, current + direction));
    });
  }, [images.length]);

  const openLightbox = (index: number) => {
    setActiveIndex(index);

    const image = images[index];
    if (!image) return;
    preloadImage(resolveMediaUrl(image.large_url || image.thumbnail_url));
  };

  useEffect(() => {
    images.slice(0, LARGE_PRELOAD_COUNT).forEach(image => {
      preloadImage(resolveMediaUrl(image.large_url || image.thumbnail_url));
    });
  }, [images]);

  useEffect(() => {
    if (activeIndex === null) return;

    [activeIndex - 1, activeIndex + 1].forEach(preloadIndex => {
      const image = images[preloadIndex];
      if (!image) return;
      preloadImage(resolveMediaUrl(image.large_url || image.thumbnail_url));
    });
  }, [activeIndex, images]);

  useEffect(() => {
    if (activeIndex === null) return undefined;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setActiveIndex(null);
      } else if (event.key === 'ArrowLeft') {
        moveLightbox(-1);
      } else if (event.key === 'ArrowRight') {
        moveLightbox(1);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeIndex, moveLightbox]);

  const lightboxOpen = activeIndex !== null && !loading && !eventsLoading;
  useEffect(() => {
    if (!lightboxOpen) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const dialog = dialogRef.current;
    dialog?.querySelector<HTMLButtonElement>('button')?.focus();
    const trapFocus = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || !dialog) return;
      const controls = Array.from(dialog.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener('keydown', trapFocus);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', trapFocus);
      if (previousFocus instanceof HTMLElement) previousFocus.focus();
    };
  }, [lightboxOpen]);

  const label = (image: EventGalleryImage) => image.alt_text && !isGeneratedImageName(image.alt_text) ? image.alt_text : getPublicImageLabel(image) || (event ? tf(event, 'name') : '');

  if (!event) {
    return (
      <div className="on-gi">
        {eventsLoading ? <Busy className="min-h-[80rem]" /> : (
          <div className="wrap min-h-[30rem] py-16">
            <h1 className="text-3xl font-extrabold">{t('season.galleryNotFound')}</h1>
            <Link to="/events/past" className="btn btn-ink mt-6"><ArrowLeft size={18} aria-hidden="true" />{t('season.backToPast')}</Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <>
      <SEO
        title={t('season.galleryTitle', { event: tf(event, 'name') })}
        description={t('season.galleryDescription', { event: tf(event, 'name') })}
        path={`/events/${event.slug}/gallery`}
        image={resolveMediaUrl(images[0]?.thumbnail_url) || event.hero_image_url || undefined}
        structuredData={structuredData ? [structuredData] : undefined}
      />

      <header className="on-ink">
        <div className="wrap pt-5 pb-9 lg:pt-8 lg:pb-12">
          <Link to={`/events/${event.slug}`} className="inline-flex min-h-11 items-center gap-2 font-bold hover:underline"><ArrowLeft size={18} aria-hidden="true" />{t('season.backToEvent')}</Link>
          <h1 className="mt-3 max-w-5xl text-[2.25rem] leading-[1.05] font-extrabold tracking-tight lg:text-6xl">{tf(event, 'name')}</h1>
          <p className="mt-3 text-lg text-mist">{dates.long(event)}</p>
          <p className="text-lg text-mist">{[tf(event, 'city'), tf(event, 'country')].filter(Boolean).join(', ')}</p>
        </div>
      </header>

      <section className="on-gi">
        {loading ? <Busy className="min-h-[80rem]" /> : (
          <div className="wrap min-h-[40rem] pt-6 pb-16 lg:pt-10 lg:pb-24">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-3 lg:mb-7">
              <h2 className="text-2xl font-extrabold">{activeCategory || t('season.officialGallery')}</h2>
              {total > 0 && <p className="text-slate" role="status">{t('season.photoCount', { count: total })}</p>}
            </div>
            {visibleCategories.length > 0 && (
              <div className="mb-6 flex flex-wrap gap-2">
                {[{ name: '', count: 0 }, ...visibleCategories].map(category => (
                  <button
                    key={category.name || 'all'}
                    type="button"
                    onClick={() => void loadCategory(category.name)}
                    aria-pressed={activeCategory === category.name}
                    disabled={loadingMore}
                    className="min-h-11 rounded border-2 border-ink px-3.5 py-1.5 font-bold aria-pressed:bg-ink aria-pressed:text-white"
                  >
                    {category.name || t('season.all')}{category.count > 0 && <span className="font-medium"> ({category.count})</span>}
                  </button>
                ))}
              </div>
            )}
            {error && <LoadProblem message={t(error)} retry={() => void (images.length ? loadMore() : window.location.reload())} />}
            {images.length === 0 ? !error && <p className="py-10 text-xl font-bold">{t('season.noPhotos')}</p> : (
              <>
                <div className="grid grid-cols-2 gap-1 sm:grid-cols-3 lg:gap-2 xl:grid-cols-4">
                  {images.map((image, index) => {
                    const src = resolveMediaUrl(image.thumbnail_url);
                    const large = resolveMediaUrl(image.large_url || image.thumbnail_url);
                    return (
                      <button
                        key={image.id}
                        type="button"
                        aria-label={t('season.openPhoto', { number: index + 1 })}
                        onMouseEnter={() => preloadImage(large)}
                        onFocus={() => preloadImage(large)}
                        onClick={() => { if (large) openLightbox(index); }}
                        disabled={!large}
                        className="group relative aspect-[3/2] overflow-hidden bg-tape disabled:cursor-default"
                      >
                        {src ? (
                          <img src={src} alt={label(image)} width={600} height={400} loading={index < EAGER_IMAGE_COUNT ? 'eager' : 'lazy'} decoding="async" fetchPriority={index < HIGH_PRIORITY_IMAGE_COUNT ? 'high' : 'auto'} className="h-full w-full object-cover group-hover:brightness-110" />
                        ) : <span className="flex h-full items-center justify-center p-3 text-slate">{t('season.photoProcessing')}</span>}
                      </button>
                    );
                  })}
                </div>
                {canLoadMore && <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="btn btn-ink mt-6 w-full disabled:opacity-60">{t('season.loadMore')}</button>}
              </>
            )}
          </div>
        )}
      </section>

      {activeImage && (
        <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t('season.gallery')} className="on-ink fixed inset-0 z-[80] flex flex-col">
          <div className="flex items-center justify-between px-4 py-2">
            <p className="font-bold tabular-nums">{(activeIndex ?? 0) + 1} / {total}</p>
            <button type="button" onClick={() => setActiveIndex(null)} className="flex size-12 items-center justify-center" aria-label={t('season.closePhoto')}><X size={28} aria-hidden="true" /></button>
          </div>
          <div className="flex min-h-0 flex-1 items-center justify-center sm:px-20">
            {activeSrc
              ? <img src={activeSrc} alt={label(activeImage)} decoding="async" fetchPriority="high" className="block max-h-full max-w-full object-contain" />
              : <p className="text-mist">{t('season.photoProcessing')}</p>}
          </div>
          {activeLabel && <p className="px-4 pt-3 text-center">{activeLabel}</p>}
          <div className="flex justify-center gap-4 px-4 pt-3 pb-6">
            <button type="button" disabled={activeIndex === 0} onClick={() => moveLightbox(-1)} className="flex size-14 items-center justify-center rounded bg-ink-3 disabled:opacity-35" aria-label={t('season.previousPhoto')}><ChevronLeft size={30} aria-hidden="true" /></button>
            <button type="button" disabled={activeIndex === images.length - 1} onClick={() => moveLightbox(1)} className="flex size-14 items-center justify-center rounded bg-ink-3 disabled:opacity-35" aria-label={t('season.nextPhoto')}><ChevronRight size={30} aria-hidden="true" /></button>
          </div>
        </div>
      )}
    </>
  );
}
