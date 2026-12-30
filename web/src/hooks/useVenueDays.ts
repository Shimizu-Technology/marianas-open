import { useEffect, useState } from 'react';

const HOUR = 3_600_000;
// Guam, Japan and Korea, then the Philippines, Taiwan and Hong Kong: three midnights, each on a full hour.
const venueDays = () => ['Pacific/Guam', 'Asia/Tokyo', 'Asia/Manila']
  .map(timeZone => new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()))
  .join();

/** Changes when a new day starts at a venue, so a page left open moves on by itself, also after the phone slept. */
export function useVenueDays(): string {
  const [days, setDays] = useState(venueDays);
  useEffect(() => {
    let timer: number;
    const check = () => {
      setDays(venueDays());
      window.clearTimeout(timer);
      timer = window.setTimeout(check, HOUR - (Date.now() % HOUR) + 100);
    };
    check();
    document.addEventListener('visibilitychange', check);
    window.addEventListener('pageshow', check);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('pageshow', check);
    };
  }, []);
  return days;
}
