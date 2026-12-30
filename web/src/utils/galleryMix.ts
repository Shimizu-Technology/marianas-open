import { api } from '../services/api';
import type { EventGalleryImage, GalleryImagesResponse } from '../services/api';

const FROM_EACH = 4;
const pick = <T,>(rows: T[]) => {
  const step = Math.max(1, Math.floor(rows.length / FROM_EACH));
  return rows.filter((_, i) => i % step === 0).slice(0, FROM_EACH);
};

/**
 * A gallery starts with whatever was uploaded first, often a wall of podiums. This gives its first page plus a short
 * lead that takes turns between the matches, the ceremony and the podium. No lead when there is nothing to mix.
 */
export async function loadGalleryMix(slug: string, perPage = 24): Promise<{ first: GalleryImagesResponse; lead: EventGalleryImage[] }> {
  const first = await api.getEventGallery(slug, { page: 1, per_page: perPage });
  const podiumLast = (name: string) => Number(/podium/i.test(name));
  const categories = (first.categories ?? []).filter(category => category.count > 0).sort((a, b) => podiumLast(a.name) - podiumLast(b.name));
  const groups = await Promise.all(categories.map(category =>
    api.getEventGallery(slug, { page: 1, per_page: 24, category: category.name }).then(answer => pick(answer.gallery_images), () => [])));
  groups.push(pick(first.gallery_images.filter(image => !image.category)));
  const filled = groups.map(group => group.filter(image => image.thumbnail_url)).filter(group => group.length > 0);
  if (filled.length < 2) return { first, lead: [] };
  const lead = Array.from({ length: FROM_EACH }, (_, i) => filled.flatMap(group => group[i] ? [group[i]] : [])).flat();
  return { first, lead: [...new Map(lead.map(image => [image.id, image])).values()] };
}
