export type TextBlock = { type: 'paragraph'; text: string } | { type: 'list'; items: string[] };

const BULLET = /^\s*(?:[-*•])\s+(.*)$/;

/**
 * Splits admin prose into paragraphs and simple bullet lists. Blank lines start a
 * new paragraph; lines beginning with "- ", "* " or "• " become list items. Other
 * line breaks are kept, as event descriptions keep them.
 */
export function parseTextBlocks(text: string | null | undefined): TextBlock[] {
  const blocks: TextBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    const joined = paragraph.join('\n').trim();
    if (joined) blocks.push({ type: 'paragraph', text: joined });
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: 'list', items: list });
    list = [];
  };

  for (const line of (text ?? '').replace(/\r\n?/g, '\n').split('\n')) {
    const bullet = line.match(BULLET);
    if (bullet) {
      flushParagraph();
      if (bullet[1].trim()) list.push(bullet[1].trim());
    } else if (!line.trim()) {
      flushParagraph();
      flushList();
    } else {
      flushList();
      paragraph.push(line.trim());
    }
  }
  flushParagraph();
  flushList();
  return blocks;
}
