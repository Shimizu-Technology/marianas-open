import { useEffect, useState } from 'react';
import { api } from '../services/api';

// Results name an academy by its number and pages by its slug. The list is asked for once per visit, a page at a time,
// and only as far as needed: it runs from the busiest academies to the quietest.
const PER_PAGE = 200;
const slugs = new Map<number, string>();
let page = 0;
let finished = false;
let request: Promise<void> | null = null;

function nextPage() {
  request ??= api.getAcademies({ page: String(page + 1), per_page: String(PER_PAGE) }).then(answer => {
    answer.academies.forEach(academy => slugs.set(academy.id, academy.slug));
    page += 1;
    finished = answer.academies.length === 0 || page * PER_PAGE >= answer.total;
  }).finally(() => { request = null; });
  return request;
}

/** Paths to the pages of these academies. Until one is known the name simply is not a link. */
export function useAcademyPaths(ids: (number | null | undefined)[]): (id: number | null | undefined) => string | null {
  const [, setLoaded] = useState(0);
  const wanted = [...new Set(ids.filter((id): id is number => !!id))].sort((a, b) => a - b).join();
  useEffect(() => {
    let active = true;
    const missing = () => wanted.split(',').some(id => id && !slugs.has(Number(id)));
    void (async () => {
      while (active && missing() && !finished) {
        try { await nextPage(); } catch { return; }
        if (active) setLoaded(count => count + 1);
      }
    })();
    return () => { active = false; };
  }, [wanted]);
  return id => (id && slugs.has(id) ? `/teams/${slugs.get(id)}` : null);
}
