export interface RegistrationUrlFields {
  registration_url?: string | null;
  registration_url_gi?: string | null;
  registration_url_nogi?: string | null;
  registration_not_open?: boolean;
  registration_opens_on?: string | null;
}

export interface RegistrationLinks {
  gi: string;
  nogi: string;
  legacy: string;
  hasDirect: boolean;
  hasAny: boolean;
}

export function normalizeAsjjfRegistrationUrl(url: string | null | undefined): string {
  return url?.trim().replace(/\/main\/eventNotice\/(?=\d)/ig, '/main/eventInfo/') || '';
}

/** Today's date in Guam, which every event date on the site follows. */
export function guamToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Pacific/Guam', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(now);
}

/** Staff can mark registration as not open. Otherwise it opens on its ASJJF day, counted in Guam like every event date. */
export function isRegistrationOpen(event: RegistrationUrlFields | null | undefined, now = new Date()): boolean {
  if (event?.registration_not_open) return false;
  const opens = event?.registration_opens_on?.slice(0, 10);
  return !opens || opens <= guamToday(now);
}

/** Empty until registration opens, so no page shows a Register button before then. */
export function getRegistrationLinks(event: RegistrationUrlFields | null | undefined, now = new Date()): RegistrationLinks {
  if (!isRegistrationOpen(event, now)) return { gi: '', nogi: '', legacy: '', hasDirect: false, hasAny: false };
  const gi = normalizeAsjjfRegistrationUrl(event?.registration_url_gi);
  const nogi = normalizeAsjjfRegistrationUrl(event?.registration_url_nogi);
  const legacy = normalizeAsjjfRegistrationUrl(event?.registration_url);

  return {
    gi,
    nogi,
    legacy,
    hasDirect: !!(gi || nogi),
    hasAny: !!(gi || nogi || legacy),
  };
}
