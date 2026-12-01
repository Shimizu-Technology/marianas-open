import { useEffect, useState } from 'react';
import { api, type SeasonReportStatus } from '../services/api';

const HIDDEN: SeasonReportStatus = { visible: false, latest: null };
let request: Promise<SeasonReportStatus> | null = null;

/** Shared by the header and home page so one page view makes one status request. */
export function useSeasonReportStatus() {
  const [status, setStatus] = useState<SeasonReportStatus>(HIDDEN);

  useEffect(() => {
    let current = true;
    request ??= api.getSeasonReportStatus().catch(() => {
      request = null;
      return HIDDEN;
    });
    request.then(result => { if (current) setStatus(result); });
    return () => { current = false; };
  }, []);

  return status;
}

export function resetSeasonReportStatusForTests() {
  request = null;
}
