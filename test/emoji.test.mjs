import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emojiGroups, withRecent } from '../lib/emoji.ts';

test('setiap pilihan adalah satu emoji utuh dan tidak ganda', () => {
  const all = emojiGroups.flatMap(group => group.emoji);
  assert.equal(new Set(all).size, all.length);
  const segmenter = new Intl.Segmenter('id', { granularity: 'grapheme' });
  for (const emoji of all) {
    assert.equal([...segmenter.segment(emoji)].length, 1, emoji);
    assert.match(emoji, /\p{Extended_Pictographic}/u);
  }
});

test('emoji terakhir dipakai pindah ke depan, tanpa ganda, dan dibatasi', () => {
  assert.deepEqual(withRecent(['👍', '🙏'], '🙏'), ['🙏', '👍']);
  assert.equal(withRecent(Array.from({ length: 16 }, (_, at) => String(at)), '🙏').length, 16);
});
