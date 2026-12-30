/** "[NO-GI] Male Blue Adult 18 Light" reads better with the discipline set apart. The words stay as ASJJF publishes them. */
export default function DivisionName({ name }: { name: string }) {
  const match = name.match(/^\[(NO-?GI|GI)\]\s*(.+)$/i);
  if (!match) return <>{name}</>;
  return <>{match[2]} <span className="font-semibold whitespace-nowrap text-slate">{/no/i.test(match[1]) ? 'No-Gi' : 'Gi'}</span></>;
}
