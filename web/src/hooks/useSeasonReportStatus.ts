import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api, type SeasonReportStatus } from '../services/api';

const HIDDEN: SeasonReportStatus = { visible: false, latest: null };

// One shared copy for the header and home page. The endpoint is tiny, so it is
// rechecked on every route change and window focus; concurrent callers share one request.
let latest: SeasonReportStatus = HIDDEN;
let request: Promise<SeasonReportStatus> | null = null;
let generation = 0;
const listeners = new Set<(status: SeasonReportStatus) => void>();

function refresh() {
  if (request) return request;
  const current = ++generation;
  const pending = Promise.resolve()
    .then(() => api.getSeasonReportStatus())
    .then(result => {
      // A request started before an invalidation must not overwrite the newer answer.
      if (current === generation) {
        latest = result;
        listeners.forEach(listener => listener(result));
      }
      return latest;
    })
    .catch(() => latest)
    .finally(() => { if (request === pending) request = null; });
  request = pending;
  return pending;
}

/** Call after publishing, unpublishing or deleting a report so the nav catches up right away. */
export function invalidateSeasonReportStatus() {
  request = null;
  return refresh();
}

export function useSeasonReportStatus() {
  const { pathname } = useLocation();
  const [status, setStatus] = useState<SeasonReportStatus>(latest);

  useEffect(() => {
    listeners.add(setStatus);
    return () => { listeners.delete(setStatus); };
  }, []);

  useEffect(() => { refresh(); }, [pathname]);

  useEffect(() => {
    const onFocus = () => { refresh(); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);

  return status;
}

export function resetSeasonReportStatusForTests() {
  latest = HIDDEN;
  request = null;
  generation = 0;
  listeners.clear();
}
