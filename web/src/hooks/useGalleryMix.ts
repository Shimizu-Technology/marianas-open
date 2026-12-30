import { useEffect, useState } from 'react';
import type { EventGalleryImage } from '../services/api';
import { loadGalleryMix } from '../utils/galleryMix';

/** The mixed start of an event's gallery. Null while it loads, empty when there is none. */
export function useGalleryMix(slug: string | undefined, enabled: boolean): EventGalleryImage[] | null {
  const [mix, setMix] = useState<{ slug: string; images: EventGalleryImage[] } | null>(null);
  useEffect(() => {
    if (!slug || !enabled) return;
    let active = true;
    loadGalleryMix(slug)
      .then(({ first, lead }) => lead.length ? lead : first.gallery_images, () => [])
      .then(images => { if (active) setMix({ slug, images }); });
    return () => { active = false; };
  }, [slug, enabled]);
  if (!enabled) return [];
  return mix?.slug === slug ? mix!.images : null;
}
