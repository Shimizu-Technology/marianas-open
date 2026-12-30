import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, it } from 'vitest';

it('ships every picture the code asks for', () => {
  const files = readdirSync('src', { recursive: true, encoding: 'utf8' }).filter(file => /\.(tsx?|css)$/.test(file) && !/\.test\./.test(file));
  const wanted = new Set(files.flatMap(file => readFileSync(join('src', file), 'utf8').match(/(?<=['"(\s])\/images\/[\w./-]+\.(?:webp|jpe?g|png|svg)/g) ?? []));
  expect(wanted.size).toBeGreaterThan(20);
  expect([...wanted].filter(path => !existsSync(join('public', path)))).toEqual([]);
});
