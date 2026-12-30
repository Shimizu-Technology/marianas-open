const VENUE_ZONES: Record<string, string> = {
  GU: 'Pacific/Guam', MP: 'Pacific/Guam', JP: 'Asia/Tokyo', KR: 'Asia/Seoul', PH: 'Asia/Manila', TW: 'Asia/Taipei', HK: 'Asia/Hong_Kong',
};
const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

/** Reads "Until January 3, 2027" as 2027-01-03. Anything else is left alone. */
export function parseFeeDeadline(text: string | null | undefined): string | null {
  const match = text?.match(/\b(?:until|by|through)\s+([a-z]+)\s+(\d{1,2}),?\s+(\d{4})\s*$/i);
  const month = match ? MONTHS.indexOf(match[1].toLowerCase()) : -1;
  return match && month >= 0 ? `${match[3]}-${String(month + 1).padStart(2, '0')}-${match[2].padStart(2, '0')}` : null;
}

/**
 * Marks which published deadlines have passed and which is the one in force today at the venue.
 * Returns nothing unless every row can be read, so a price is never marked on a guess.
 */
export function feeDeadlineStates(deadlines: string[], countryCode: string | null | undefined, now = new Date()): ('ended' | 'now' | 'later')[] | null {
  const dates = deadlines.map(parseFeeDeadline);
  const timeZone = VENUE_ZONES[(countryCode ?? '').toUpperCase()];
  if (!timeZone || !dates.length || dates.some(date => !date)) return null;
  const today = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const current = (dates as string[]).filter(date => date >= today).sort()[0];
  return (dates as string[]).map(date => date < today ? 'ended' : date === current ? 'now' : 'later');
}

/**
 * True once every published fee deadline has passed. Only used when no registration link is showing, to say "closed"
 * instead of "coming soon"; a link staff left up is never hidden by this, because ASJJF may have extended the date.
 */
export function feesHaveEnded(event: { country_code?: string | null; registration_fee_sections?: { rows?: { deadline: string }[] }[] | null }, now = new Date()): boolean {
  const deadlines = (event.registration_fee_sections ?? []).flatMap(section => (section.rows ?? []).map(row => row.deadline));
  return !!feeDeadlineStates(deadlines, event.country_code, now)?.every(state => state === 'ended');
}
