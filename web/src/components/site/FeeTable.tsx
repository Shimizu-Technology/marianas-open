import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import type { EventRegistrationFeeRow } from '../../services/api';
import { feeDeadlineStates } from '../../utils/feeDeadline';

/** One price list. Rows that share a deadline sit together, and the fee in force today is marked. */
export default function FeeTable({ title, rows, published, countryCode }: {
  title: string; rows: EventRegistrationFeeRow[]; published: EventRegistrationFeeRow[]; countryCode?: string | null;
}) {
  const { t } = useTranslation();
  // Translated rows only borrow the state of the published English rows when they line up one to one.
  const states = published.length === rows.length ? feeDeadlineStates(published.map(row => row.deadline), countryCode) : null;
  const groups: { deadline: string; state?: 'ended' | 'now' | 'later'; rows: EventRegistrationFeeRow[] }[] = [];
  rows.forEach((row, i) => {
    const last = groups[groups.length - 1];
    if (last?.deadline === row.deadline) last.rows.push(row);
    else groups.push({ deadline: row.deadline, state: states?.[i], rows: [row] });
  });
  return (
    <div>
      <h3 className="text-xl font-extrabold">{title}</h3>
      <dl className="mt-3 border-t-2 border-ink">
        {groups.map((group, i) => (
          <div key={`${group.deadline}-${i}`} className={`border-b border-seam px-3 py-3 ${group.state === 'now' ? 'bg-line' : group.state === 'ended' ? 'text-slate' : ''}`}>
            <dt className="flex flex-wrap items-baseline justify-between gap-x-4 font-bold">
              <span>{group.deadline}</span>
              {group.state === 'now' && <span>{t('site.feeNow')}</span>}
              {group.state === 'ended' && <span className="font-semibold">{t('site.feeEnded')}</span>}
            </dt>
            {group.rows.map((row, j) => (
              <Fragment key={j}>
                <dd className="mt-1 flex items-baseline justify-between gap-4">
                  <span className="leading-snug">{row.option}</span>
                  <span className={`text-xl font-extrabold tabular-nums ${group.state === 'ended' ? 'font-semibold line-through' : ''}`}>{row.fee}</span>
                </dd>
              </Fragment>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}
