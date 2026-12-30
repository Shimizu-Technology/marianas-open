import { useState, useMemo, useEffect } from 'react';
import { ArrowUpRight, Play, Search, X } from 'lucide-react';
import SocialShare from '../components/SocialShare';
import QRShare from '../components/QRShare';
import SEO from '../components/SEO';
import VideoThumbnail from '../components/VideoThumbnail';
import Belt from '../components/site/Belt';
import { Busy, PageHead, SectionTitle } from '../components/site/ui';
import { useEvents } from '../hooks/useApi';
import { usePublicCopy } from '../hooks/usePublicCopy';
import { usePublicLinks } from '../hooks/usePublicLinks';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { YOUTUBE_CHANNEL_URL } from '../lib/seo';
import { api } from '../services/api';
import type { Video } from '../services/api';

const DEFAULT_LIVE_STREAM_URL = 'https://www.youtube.com/@themarianasopen/live';

function extractYouTubeEmbedUrl(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/live\/)([a-zA-Z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return `https://www.youtube.com/embed/${match[1]}?autoplay=1&rel=0`;
  }
  return null;
}

const WEIGHT_CLASSES = [
  { api: 'Rooster',      key: 'rooster' },
  { api: 'Light Feather', key: 'lightFeather' },
  { api: 'Feather',      key: 'feather' },
  { api: 'Light',        key: 'light' },
  { api: 'Middle',       key: 'middle' },
  { api: 'Medium Heavy', key: 'mediumHeavy' },
  { api: 'Heavy',        key: 'heavy' },
  { api: 'Super Heavy',  key: 'superHeavy' },
  { api: 'Ultra Heavy',  key: 'ultraHeavy' },
  { api: 'Open Class',   key: 'openClass' },
] as const;

const WEIGHT_CLASS_API_VALUES = WEIGHT_CLASSES.map(w => w.api);
const WEIGHT_CLASS_KEY_MAP: Record<string, string> = Object.fromEntries(
  WEIGHT_CLASSES.map(w => [w.api, w.key])
);

const BELT_RANKS = ['white', 'blue', 'purple', 'brown', 'black'];

export default function WatchPage() {
  const { tf } = useTranslatedField();
  const { t } = usePublicCopy();
  const publicLink = usePublicLinks();
  const [videos, setVideos] = useState<Video[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [search, setSearch] = useState('');
  const [weightFilter, setWeightFilter] = useState('');
  const [beltFilter, setBeltFilter] = useState('');
  const [eventFilter, setEventFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [expandedVideo, setExpandedVideo] = useState<number | null>(null);
  const { events } = useEvents();
  const liveEvent = events.find(e => e.live_stream_active);
  const liveStreamUrl = liveEvent?.live_stream_url || publicLink('youtube_live_url', DEFAULT_LIVE_STREAM_URL);

  useEffect(() => {
    api.getVideos()
      .then(v => setVideos(v))
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  const featuredVideos = useMemo(() => videos.filter(v => v.featured), [videos]);

  const eventNames = useMemo(() => {
    const sorted = [...videos].sort((a, b) =>
      (b.event_date || '').localeCompare(a.event_date || '') || (b.event_name || '').localeCompare(a.event_name || '', undefined, { numeric: true }));
    const names = new Set(sorted.map(v => v.event_name).filter(Boolean));
    return Array.from(names) as string[];
  }, [videos]);

  const filteredVideos = useMemo(() => {
    return videos.filter(v => {
      const s = search.toLowerCase();
      const matchesSearch = !search ||
        v.title.toLowerCase().includes(s) ||
        (v.competitor_1_name || '').toLowerCase().includes(s) ||
        (v.competitor_2_name || '').toLowerCase().includes(s);
      const matchesWeight = !weightFilter || v.weight_class === weightFilter;
      const matchesBelt = !beltFilter || v.belt_rank === beltFilter;
      const matchesEvent = !eventFilter || v.event_name === eventFilter;
      const matchesCat = !categoryFilter || v.category === categoryFilter;
      return matchesSearch && matchesWeight && matchesBelt && matchesEvent && matchesCat;
    });
  }, [videos, search, weightFilter, beltFilter, eventFilter, categoryFilter]);

  // The featured videos are just above, so the library leaves them out until someone searches or filters.
  const browsing = !search && !weightFilter && !beltFilter && !eventFilter && !categoryFilter;
  const featured = featuredVideos.slice(0, 5);
  const others = filteredVideos.filter(video => !featured.includes(video));
  const library = browsing && others.length > 0 ? others : filteredVideos;

  const embedUrl = liveEvent ? extractYouTubeEmbedUrl(liveStreamUrl) : null;
  const clear = () => { setSearch(''); setWeightFilter(''); setBeltFilter(''); setEventFilter(''); setCategoryFilter(''); };
  const card = (video: Video, large = false) => (
    <VideoCard key={video.id} video={video} large={large} expanded={expandedVideo === video.id} onToggle={() => setExpandedVideo(expandedVideo === video.id ? null : video.id)} />
  );

  return (
    <>
      <SEO
        title="Watch"
        description="Watch featured Marianas Open matches, live streams, and the growing match library from events across Guam and Asia-Pacific."
        path="/watch"
        image="/images/action-match-3.webp"
        structuredData={[
          {
            '@context': 'https://schema.org',
            '@type': 'CollectionPage',
            name: 'Marianas Open Watch',
            url: 'https://marianasopen.com/watch',
            description: 'Live streams and match videos from Marianas Open events.',
          },
        ]}
      />
      <PageHead tone="on-ink" title={t('watch.title')} intro={t('watch.subtitle')}>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
          <a href={publicLink('youtube_channel_url', YOUTUBE_CHANNEL_URL)} target="_blank" rel="noopener noreferrer" className="btn btn-line">{t('watch.youtubeCta', 'Visit Our YouTube Channel')}<ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </PageHead>

      {liveEvent && (
        <section id="live" className="on-ink-2 scroll-mt-20">
          <div className="wrap py-10 lg:py-14">
            <p className="mb-4 flex items-center gap-2 text-xl font-extrabold"><span className="size-3 rounded-full bg-red-live" aria-hidden="true" />{t('watch.liveNow')}</p>
            <div className="relative aspect-video overflow-hidden bg-black">
              {embedUrl ? (
                <iframe src={embedUrl} title={t('watch.liveTitle', { event: tf(liveEvent, 'name') })} className="absolute inset-0 h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen />
              ) : (
                <a href={liveStreamUrl} target="_blank" rel="noopener noreferrer" className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-lg font-bold">
                  <span className="flex size-20 items-center justify-center rounded-full bg-line text-ink"><Play size={34} fill="currentColor" className="ml-1" aria-hidden="true" /></span>
                  {t('watch.clickYoutube')}
                </a>
              )}
            </div>
            <h2 className="mt-5 text-2xl font-extrabold lg:text-4xl">{tf(liveEvent, 'name')}</h2>
            <p className="mt-1 text-lg text-mist">{[tf(liveEvent, 'venue_name'), tf(liveEvent, 'city'), tf(liveEvent, 'country')].filter(Boolean).join(', ')}</p>
            <a href={liveStreamUrl} target="_blank" rel="noopener noreferrer" className="textlink mt-1">{t('watch.watchYoutube')}<ArrowUpRight size={18} aria-hidden="true" /></a>
          </div>
        </section>
      )}

      {loading ? <div className="on-gi"><Busy className="min-h-[80rem]" /></div> : (
        <>
          {featuredVideos.length > 0 && (
            <section id="featured-videos" className="on-ink scroll-mt-20">
              <div className="wrap pt-4 pb-14 lg:pb-20">
                <h2 className="text-2xl font-extrabold lg:text-3xl">{t('watch.featuredTitle', 'Featured Videos')}</h2>
                <p className="mt-2 max-w-2xl text-lg text-mist">{t('watch.featuredDesc', 'Catch the latest highlights, full matches, and standout moments from Marianas Open events.')}</p>
                <div className="mt-7 grid gap-x-5 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">{featured.map((video, i) => card(video, i === 0))}</div>
              </div>
            </section>
          )}

          <section className="on-gi band">
            <div className="wrap">
              <SectionTitle>{t('watch.matchLibrary')}</SectionTitle>
              {videos.length === 0 ? (
                <div className="mt-6">
                  <p className="text-xl font-bold">{loadError ? t('watch.loadError') : t('watch.noVideosYet', 'No videos yet')}</p>
                  {!loadError && <p className="mt-2 text-lg text-slate">{t('watch.noVideosYetDesc', 'Check back soon for match videos and highlights.')}</p>}
                </div>
              ) : (
                <>
                  <div className="mt-7 grid grid-cols-2 gap-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr_1fr] lg:gap-3">
                    <label className="relative col-span-2 block lg:col-span-1">
                      <span className="sr-only">{t('watch.searchPlaceholder')}</span>
                      <Search size={21} className="absolute top-1/2 left-4 -translate-y-1/2" aria-hidden="true" />
                      <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder={t('watch.searchPlaceholder')} className="field border-ink pl-12" />
                    </label>
                    <FilterSelect value={weightFilter} onChange={setWeightFilter} label={t('watch.filterWeight')} allLabel={t('watch.filterAll')} options={WEIGHT_CLASS_API_VALUES} displayFn={(v) => { const key = WEIGHT_CLASS_KEY_MAP[v]; return key ? t(`watch.weight.${key}`, v) : v; }} />
                    <FilterSelect value={beltFilter} onChange={setBeltFilter} label={t('watch.filterBelt')} allLabel={t('watch.filterAll')} options={BELT_RANKS} displayFn={(v) => t(`watch.belt.${v}`, v)} />
                    <FilterSelect value={eventFilter} onChange={setEventFilter} label={t('watch.filterEvent')} allLabel={t('watch.filterAll')} options={eventNames} />
                    <FilterSelect value={categoryFilter} onChange={setCategoryFilter} label={t('watch.filterCategory', 'Category')} allLabel={t('watch.filterAll')} options={['gi', 'no-gi']} displayFn={(v) => t(`watch.category.${v === 'gi' ? 'gi' : 'noGi'}`)} />
                  </div>
                  {library.length === 0 ? (
                    <div className="py-10">
                      <p className="text-xl font-bold">{t('watch.noResults')}</p>
                      <button type="button" className="btn btn-ink mt-5" onClick={clear}>{t('watch.clearFilters')}</button>
                    </div>
                  ) : <div className="mt-9 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">{library.map(video => card(video))}</div>}
                </>
              )}
            </div>
          </section>
        </>
      )}

      <section className="on-tape">
        <div className="wrap flex flex-wrap items-center gap-2 py-10"><SocialShare shareText={t('share.watchText')} /><QRShare /></div>
      </section>
    </>
  );
}

function FilterSelect({ value, onChange, label, allLabel, options, displayFn }: {
  value: string;
  onChange: (v: string) => void;
  label: string;
  allLabel: string;
  options: string[];
  displayFn?: (v: string) => string;
}) {
  return (
    <select aria-label={label} value={value} onChange={event => onChange(event.target.value)} className="field">
      <option value="">{label}: {allLabel}</option>
      {options.map(option => <option key={option} value={option}>{displayFn ? displayFn(option) : option}</option>)}
    </select>
  );
}

function VideoCard({ video, expanded, large, onToggle }: { video: Video; expanded: boolean; large: boolean; onToggle: () => void }) {
  const { t } = usePublicCopy();
  const title = video.competitor_1_name && video.competitor_2_name ? `${video.competitor_1_name} ${t('watch.vs')} ${video.competitor_2_name}` : video.title;
  const details = [
    video.weight_class && (WEIGHT_CLASS_KEY_MAP[video.weight_class] ? t(`watch.weight.${WEIGHT_CLASS_KEY_MAP[video.weight_class]}`, video.weight_class) : video.weight_class),
    video.event_name,
  ].filter(Boolean).join(' · ');
  return (
    <article className={large ? 'sm:col-span-2 sm:row-span-2' : ''}>
      <div className="relative aspect-video overflow-hidden bg-ink-2">
        {expanded && video.youtube_video_id ? (
          <>
            <iframe src={`https://www.youtube.com/embed/${video.youtube_video_id}?autoplay=1`} title={video.title} className="absolute inset-0 h-full w-full" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            <button type="button" onClick={onToggle} aria-label={t('watch.closeVideo')} className="absolute top-2 right-2 flex size-11 items-center justify-center rounded bg-ink text-white"><X size={22} aria-hidden="true" /></button>
          </>
        ) : (
          <button type="button" onClick={onToggle} aria-label={`${t('watch.viewMatch')}: ${title}`} className="group absolute inset-0 -outline-offset-4!">
            <VideoThumbnail src={video.youtube_video_id ? `https://img.youtube.com/vi/${video.youtube_video_id}/hqdefault.jpg` : null} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <span className={`absolute bottom-0 left-0 flex items-center justify-center bg-line text-ink ${large ? 'size-16 lg:size-20' : 'size-13'}`}><Play size={large ? 30 : 22} fill="currentColor" aria-hidden="true" /></span>
          </button>
        )}
      </div>
      <h3 className={`mt-3 leading-snug font-bold [overflow-wrap:anywhere] ${large ? 'text-xl lg:text-2xl' : 'text-lg'}`}>{title}</h3>
      {video.belt_rank && <p className="mt-1 inline-flex items-center gap-2 font-semibold"><Belt rank={video.belt_rank} />{t(`watch.belt.${video.belt_rank}`, video.belt_rank)}</p>}
      {details && <p className="mt-0.5 opacity-80">{details}</p>}
      {video.result && <p className="mt-0.5 font-semibold">{video.result}</p>}
    </article>
  );
}
