import { api } from '../services/api';
import { resolveMediaUrl } from './images';

/** Staff downloads go through the signed-in admin route, which returns a link that expires in minutes. */
export async function downloadSeasonReportPdf(id: number) {
  const { url } = await api.admin.getSeasonReportPdfLink(id);
  window.location.assign(resolveMediaUrl(url) || url);
}
