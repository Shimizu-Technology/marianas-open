import { expect, it } from 'vitest';
import type { Event, EventGalleryImage } from '../services/api';
import { ownPicture } from './images';

const photo = (id: number, sort_order: number, active = true) => ({ id, sort_order, active, thumbnail_url: `https://cdn/${id}t.webp`, large_url: `https://cdn/${id}l.webp` }) as EventGalleryImage;
const event = (changes: Partial<Event>) => ({ hero_image_url: 'https://cdn/guam-gym.webp', ...changes }) as Event;

it('shows an event only through its own photo or poster, never the shared stand-in picture', () => {
  expect(ownPicture(event({ event_gallery_images: [photo(2, 2), photo(1, 1), photo(3, 0, false)], poster_image_url: 'https://cdn/poster.jpg' }))).toEqual({ src: 'https://cdn/1l.webp', poster: false });
  expect(ownPicture(event({ poster_image_url: 'https://cdn/poster.jpg' }))).toEqual({ src: 'https://cdn/poster.jpg', poster: true });
  expect(ownPicture(event({ event_gallery_images: [] }))).toBeNull();
});
