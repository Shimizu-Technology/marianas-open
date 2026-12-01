import { describe, expect, it } from 'vitest';
import { parseTextBlocks } from './textBlocks';

describe('parseTextBlocks', () => {
  it('splits paragraphs on blank lines and keeps single line breaks', () => {
    expect(parseTextBlocks('First line\nsame paragraph\n\n\nSecond paragraph')).toEqual([
      { type: 'paragraph', text: 'First line\nsame paragraph' },
      { type: 'paragraph', text: 'Second paragraph' },
    ]);
  });

  it('groups consecutive bullet lines into a list between paragraphs', () => {
    expect(parseTextBlocks('Intro:\n- One\n* Two\n• Three\nAfter the list\r\n\r\n- Fresh list')).toEqual([
      { type: 'paragraph', text: 'Intro:' },
      { type: 'list', items: ['One', 'Two', 'Three'] },
      { type: 'paragraph', text: 'After the list' },
      { type: 'list', items: ['Fresh list'] },
    ]);
  });

  it('returns nothing for empty text and ignores hyphenated words', () => {
    expect(parseTextBlocks(null)).toEqual([]);
    expect(parseTextBlocks('  \n ')).toEqual([]);
    expect(parseTextBlocks('-not a bullet')).toEqual([{ type: 'paragraph', text: '-not a bullet' }]);
  });
});
