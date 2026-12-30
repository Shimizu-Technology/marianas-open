import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X, ArrowUpRight, Info, CalendarDays, Tag, AlertTriangle } from 'lucide-react';
import { api } from '../services/api';
import type { Announcement } from '../services/api';
import { resolveMediaUrl } from '../utils/images';

const ICONS: Record<string, typeof Info> = { info: Info, event: CalendarDays, promo: Tag, urgent: AlertTriangle };

const DISMISSED_KEY = 'dismissed_announcements';

function getDismissedIds(): number[] {
  try {
    return JSON.parse(sessionStorage.getItem(DISMISSED_KEY) || '[]');
  } catch {
    return [];
  }
}

function dismissId(id: number) {
  const ids = getDismissedIds();
  if (!ids.includes(id)) {
    sessionStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids, id]));
  }
}

export default function AnnouncementBar() {
  const { t } = useTranslation();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [dismissedIds, setDismissedIds] = useState<number[]>(getDismissedIds);

  useEffect(() => {
    api.getAnnouncements()
      .then(res => setAnnouncements(res.announcements))
      .catch(() => {});
  }, []);

  const visible = announcements.filter(a => !dismissedIds.includes(a.id));

  if (visible.length === 0) return null;

  const handleDismiss = (id: number) => {
    dismissId(id);
    setDismissedIds(prev => [...prev, id]);
  };

  return visible.map(announcement => {
    const Icon = ICONS[announcement.announcement_type] || Info;
    const image = resolveMediaUrl(announcement.image_url);
    return (
      <div key={announcement.id} className={announcement.announcement_type === 'urgent' ? 'on-line' : 'on-tape'}>
        <div className="wrap flex items-start gap-3 py-2.5">
          {image ? <img src={image} alt="" width={56} height={56} className="size-14 shrink-0 rounded object-cover" /> : <Icon size={20} className="mt-3 shrink-0" aria-hidden="true" />}
          <div className="min-w-0 flex-1 py-2 leading-snug">
            <p><strong className="font-extrabold">{announcement.title}</strong>{announcement.body && <span> {announcement.body}</span>}</p>
            {announcement.link_url && <a href={announcement.link_url} target="_blank" rel="noopener noreferrer" className="textlink">{announcement.link_text || t('event.learnMoreLink')}<ArrowUpRight size={17} aria-hidden="true" /></a>}
          </div>
          <button type="button" onClick={() => handleDismiss(announcement.id)} className="flex size-11 shrink-0 items-center justify-center" aria-label={`${t('common.dismiss')}: ${announcement.title}`}><X size={20} aria-hidden="true" /></button>
        </div>
      </div>
    );
  });
}
