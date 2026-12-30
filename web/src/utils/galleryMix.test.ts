import { afterEach, expect, it, vi } from 'vitest';
import { api, type EventGalleryImage, type GalleryImagesResponse } from '../services/api';
import { loadGalleryMix } from './galleryMix';

const photos = (category: string | null, from: number, count: number) => Array.from({ length: count }, (_, i) => ({ id: from + i, category, thumbnail_url: `/${from + i}.webp` }) as EventGalleryImage);
const serve = (categories: { name: string; count: number }[], first: EventGalleryImage[], rest: Record<string, EventGalleryImage[]>) =>
  vi.spyOn(api, 'getEventGallery').mockImplementation(async (_slug, params) => ({ gallery_images: params?.category ? rest[params.category] : first, categories, total: 884, page: 1, per_page: 24 }) as unknown as GalleryImagesResponse);
afterEach(() => { vi.restoreAllMocks(); });

it('takes turns between the matches, the ceremony and the podium, matches first', async () => {
  const podium = photos('Podium Day 1', 100, 24);
  serve([{ name: 'Podium Day 1', count: 297 }, { name: 'Tournament Day 1', count: 551 }, { name: 'Opening Ceremony', count: 36 }, { name: 'Venue', count: 0 }], podium,
    { 'Podium Day 1': podium, 'Tournament Day 1': photos('Tournament Day 1', 200, 24), 'Opening Ceremony': photos('Opening Ceremony', 300, 24) });
  const { lead, first } = await loadGalleryMix('open');
  expect(lead.map(image => image.id)).toEqual([200, 300, 100, 206, 306, 106, 212, 312, 112, 218, 318, 118]);
  expect(first.gallery_images).toBe(podium);
});

it('mixes photos without a category too, and leaves a gallery of one kind as it is', async () => {
  const loose = photos(null, 1, 24);
  serve([{ name: 'Tournament Day 2', count: 698 }], loose, { 'Tournament Day 2': photos('Tournament Day 2', 200, 24) });
  expect((await loadGalleryMix('taiwan')).lead.map(image => image.id)).toEqual([200, 1, 206, 7, 212, 13, 218, 19]);
  serve([], loose, {});
  expect((await loadGalleryMix('manila')).lead).toEqual([]);
});
