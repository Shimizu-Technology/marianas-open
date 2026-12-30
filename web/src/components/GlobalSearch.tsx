import { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useModalFocus } from '../hooks/useModalFocus';
import { useNavigate } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import { api } from '../services/api';
import type { Competitor, Academy, Event } from '../services/api';
import { useEvents } from '../hooks/useApi';
import { useTranslatedField } from '../hooks/useTranslatedField';
import { eventPhase } from '../utils/events';
import { useEventDates } from './site/ui';

interface GlobalSearchProps {
  open: boolean;
  onClose: () => void;
}

interface SearchResults {
  competitors: Competitor[];
  academies: Academy[];
  events: Event[];
}

const DEBOUNCE_MS = 300;
const MAX_PER_CATEGORY = 5;

export default function GlobalSearch({ open, onClose }: GlobalSearchProps) {
  const navigate = useNavigate();
  const { t } = useTranslation();
  const dates = useEventDates();
  const { tf } = useTranslatedField();
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(open, dialogRef, onClose);
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>({ competitors: [], academies: [], events: [] });
  const [loading, setLoading] = useState(false);
  const { events: allEvents } = useEvents();
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    if (open) {
      setQuery('');
      setResults({ competitors: [], academies: [], events: [] });
      setActiveIndex(-1);
    }
  }, [open]);

  useEffect(() => {
    if (!open || !query.trim()) {
      setActiveIndex(-1);
      setResults({ competitors: [], academies: [], events: [] });
      setLoading(false);
      return;
    }

    setLoading(true);
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const [compRes, acadRes] = await Promise.all([
          api.getCompetitors({ search: query.trim(), per_page: String(MAX_PER_CATEGORY) }),
          api.getAcademies({ search: query.trim(), per_page: String(MAX_PER_CATEGORY) }),
        ]);

        const lowerQ = query.trim().toLowerCase();
        // What is coming first, soonest on top, then the finished events, newest on top.
        const ahead = (e: Event) => ['upcoming', 'live'].includes(eventPhase(e));
        const filteredEvents = allEvents
          .filter(e => [e.name, e.city, e.country, tf(e, 'name'), tf(e, 'city'), tf(e, 'country')].some(text => text?.toLowerCase().includes(lowerQ)))
          .sort((a, b) => Number(ahead(b)) - Number(ahead(a)) || (ahead(a) ? (a.date || '9999').localeCompare(b.date || '9999') : (b.date || '').localeCompare(a.date || '')))
          .slice(0, MAX_PER_CATEGORY);

        if (cancelled) return;
        setActiveIndex(-1);
        setResults({
          competitors: compRes.competitors.slice(0, MAX_PER_CATEGORY),
          academies: acadRes.academies.slice(0, MAX_PER_CATEGORY),
          events: filteredEvents,
        });
      } catch {
        if (cancelled) return;
        setActiveIndex(-1);
        setResults({ competitors: [], academies: [], events: [] });
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, DEBOUNCE_MS);

    return () => { cancelled = true; clearTimeout(timer); };
  }, [query, allEvents, open, tf]);

  const flatItems = useCallback(() => {
    const items: { type: 'competitor' | 'academy' | 'event'; item: Competitor | Academy | Event }[] = [];
    results.events.forEach(e => items.push({ type: 'event', item: e }));
    results.competitors.forEach(c => items.push({ type: 'competitor', item: c }));
    results.academies.forEach(a => items.push({ type: 'academy', item: a }));
    return items;
  }, [results]);

  const navigateToResult = useCallback((type: string, item: Competitor | Academy | Event) => {
    onClose();
    if (type === 'competitor') {
      navigate(`/competitors/${(item as Competitor).id}`);
    } else if (type === 'academy') {
      navigate(`/teams/${(item as Academy).slug}`);
    } else if (type === 'event') {
      const ev = item as Event;
      if (ev.slug) {
        navigate(`/events/${ev.slug}`);
      } else {
        navigate(`/calendar`);
      }
    }
  }, [navigate, onClose]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    const items = flatItems();
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex(prev => (prev < items.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex(prev => (prev > 0 ? prev - 1 : items.length - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0 && activeIndex < items.length) {
      e.preventDefault();
      const { type, item } = items[activeIndex];
      navigateToResult(type, item);
    }
  };

  if (!open) return null;

  const hasResults = results.competitors.length > 0 || results.academies.length > 0 || results.events.length > 0;
  const hasQuery = query.trim().length > 0;

  const groups = [
    { title: t('search.events'), type: 'event', start: 0, rows: results.events.map(e => ({
      key: e.id, item: e as Competitor | Academy | Event, name: tf(e, 'name') || e.name, note: [dates.long(e), tf(e, 'city')].filter(Boolean).join(' · '),
    })) },
    { title: t('nav.competitors'), type: 'competitor', start: results.events.length, rows: results.competitors.map(c => ({
      key: c.id, item: c as Competitor | Academy | Event, name: c.full_name, note: [c.academy || t('search.independent'), c.country_code].filter(Boolean).join(' · '),
    })) },
    { title: t('academies.badge'), type: 'academy', start: results.events.length + results.competitors.length, rows: results.academies.map(a => ({
      key: a.id, item: a as Competitor | Academy | Event, name: a.name, note: [t('academies.athletes', { count: a.athletes }), a.country_code].filter(Boolean).join(' · '),
    })) },
  ].filter(group => group.rows.length > 0);

  return createPortal(
    <div
      ref={overlayRef}
      className="fixed inset-0 z-[100] bg-ink/80 sm:px-6 sm:pt-20"
      onClick={(e) => { if (e.target === overlayRef.current) onClose(); }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={t('search.title')}
        tabIndex={-1}
        className="site mx-auto flex max-h-full w-full max-w-2xl flex-col overflow-hidden outline-none sm:max-h-[80%] sm:rounded"
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-3 border-b-2 border-ink py-2 pr-2 pl-4">
          <Search className="size-6 shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="search"
            aria-label={t('search.title')}
            enterKeyHint="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('site.searchPrompt')}
            className="min-h-12 min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none! placeholder:font-normal placeholder:text-slate"
          />
          <button type="button" aria-label={t('search.close')} onClick={onClose} className="flex size-12 shrink-0 items-center justify-center"><X className="size-6" aria-hidden="true" /></button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3" aria-busy={loading}>
          {!hasResults && (
            <p className="px-4 py-8 text-slate" role="status">
              {!hasQuery ? t('search.start') : loading ? t('common.loading') : t('search.none', { query })}
            </p>
          )}
          {groups.map(group => (
            <div key={group.type}>
              <h2 className="px-4 pt-5 pb-1.5 font-bold text-slate">{group.title}</h2>
              {group.rows.map((row, i) => {
                const index = group.start + i;
                return (
                  <button
                    key={row.key}
                    type="button"
                    onClick={() => navigateToResult(group.type, row.item)}
                    onMouseEnter={() => setActiveIndex(index)}
                    className={`block min-h-14 w-full px-4 py-2 text-left leading-snug ${activeIndex === index ? 'bg-line' : ''}`}
                  >
                    <span className="block text-lg leading-tight font-bold [overflow-wrap:anywhere]">{row.name}</span>
                    <span className={`block ${activeIndex === index ? '' : 'text-slate'}`}>{row.note}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>,
    document.body,
  );
}
