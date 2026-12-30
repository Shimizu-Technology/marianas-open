import { createContext, useContext, useCallback, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { api } from '../services/api';
import type { Event } from '../services/api';
import { useVenueDays } from '../hooks/useVenueDays';

interface EventsContextValue {
  events: Event[];
  loading: boolean;
  error: string | null;
  retry: () => void;
}

const EventsContext = createContext<EventsContextValue | null>(null);
const RETRY_DELAYS_MS = [500, 1_500, 4_000] as const;

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Events could not be loaded.';
}

export function EventsProvider({ children }: { children: ReactNode }) {
  const [loadVersion, setLoadVersion] = useState(0);
  const retry = useCallback(() => setLoadVersion(version => version + 1), []);
  const [events, setEvents] = useState<Event[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let retryTimer: number | undefined;
    let requestSequence = 0;

    const beginLoad = () => {
      const requestId = ++requestSequence;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      setLoading(true);
      setError(null);

      const attemptLoad = async (attempt: number) => {
        try {
          const nextEvents = await api.getEvents();
          if (cancelled || requestId !== requestSequence) return;

          setEvents(nextEvents);
          setLoading(false);
        } catch (requestError) {
          if (cancelled || requestId !== requestSequence) return;

          const retryDelay = RETRY_DELAYS_MS[attempt];
          if (retryDelay !== undefined) {
            retryTimer = window.setTimeout(() => void attemptLoad(attempt + 1), retryDelay);
            return;
          }

          setError(errorMessage(requestError));
          setLoading(false);
        }
      };

      void attemptLoad(0);
    };

    const retryWhenOnline = () => beginLoad();
    window.addEventListener('online', retryWhenOnline);
    beginLoad();

    return () => {
      cancelled = true;
      requestSequence += 1;
      if (retryTimer !== undefined) window.clearTimeout(retryTimer);
      window.removeEventListener('online', retryWhenOnline);
    };
  }, [loadVersion]);

  // Phases, fees and registration depend on the day. A new list each day makes every page work them out again.
  const days = useVenueDays();
  const today = useMemo(() => ({ days, events: [...events] }), [days, events]);
  const value = useMemo(
    () => ({ events: today.events, loading, error, retry }),
    [today, loading, error, retry],
  );

  return (
    <EventsContext.Provider value={value}>
      {children}
    </EventsContext.Provider>
  );
}

export function usePublicEvents(): EventsContextValue {
  const context = useContext(EventsContext);
  if (!context) {
    throw new Error('useEvents must be used within an EventsProvider');
  }

  return context;
}
