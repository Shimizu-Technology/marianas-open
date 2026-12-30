import { useTranslation } from 'react-i18next';
import { Clock } from 'lucide-react';
import type { Event } from '../services/api';
import { getDateLocale, parseDateLocalSafe } from '../utils/dateLocale';
import { eventPhase } from '../utils/events';
import { guamToday, isRegistrationOpen } from '../utils/registrationLinks';

/** Stands where the Register buttons will be, so an event that isn't open yet says when it will be. */
export default function RegistrationNotice({ event, className = '' }: { event: Event; className?: string }) {
  const { t, i18n } = useTranslation();
  if (eventPhase(event) !== 'upcoming' || isRegistrationOpen(event)) return null;
  const opens = event.registration_opens_on?.slice(0, 10);
  const date = opens && opens > guamToday()
    ? parseDateLocalSafe(opens).toLocaleDateString(getDateLocale(i18n.language), { year: 'numeric', month: 'long', day: 'numeric' })
    : null;
  return (
    <p className={`flex items-center gap-2 font-heading font-semibold text-gold-300 ${className}`}>
      <Clock size={14} className="shrink-0" aria-hidden="true" />
      <span>{date ? t('event.registrationOpensOn', { date }) : t('event.registrationComingSoon')}</span>
    </p>
  );
}
