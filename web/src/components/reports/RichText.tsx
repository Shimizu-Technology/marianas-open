import { parseTextBlocks } from '../../utils/textBlocks';

export default function RichText({ text, className = '' }: { text: string | null | undefined; className?: string }) {
  const blocks = parseTextBlocks(text);
  if (blocks.length === 0) return null;

  return (
    <div className={`space-y-4 ${className}`}>
      {blocks.map((block, index) => block.type === 'paragraph' ? (
        <p key={index} className="whitespace-pre-line">{block.text}</p>
      ) : (
        <ul key={index} className="space-y-2 pl-1">
          {block.items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-3">
              <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rotate-45 bg-gold-500/80" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
