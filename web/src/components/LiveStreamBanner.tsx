import { useTranslation } from 'react-i18next';
import { useState } from 'react';
import { X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useEvents } from '../hooks/useApi';
import { useTranslatedField } from '../hooks/useTranslatedField';

export default function LiveStreamBanner() {
  const { t } = useTranslation();
  const { tf } = useTranslatedField();
  const { events } = useEvents();
  const [dismissed, setDismissed] = useState(false);

  const liveEvent = events.find(e => e.live_stream_active);

  if (!liveEvent || dismissed) return null;

  return (
    <div className="bg-[#c4232b] text-white">
      <div className="wrap flex items-center gap-3">
        <Link to="/watch" className="group flex min-h-12 min-w-0 flex-1 flex-wrap items-center gap-x-4 py-2 leading-snug">
          <span className="font-extrabold">{t('watch.liveNow')}</span>
          <span className="min-w-0">{tf(liveEvent, 'name')}</span>
          <span className="font-bold underline underline-offset-4">{t('watch.watchNow')}</span>
        </Link>
        <button type="button" onClick={() => setDismissed(true)} className="flex size-11 shrink-0 items-center justify-center" aria-label={t('common.dismiss')}><X size={20} aria-hidden="true" /></button>
      </div>
    </div>
  );
}
