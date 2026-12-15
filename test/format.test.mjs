import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileSize, relative, rupiah } from '../lib/format.ts';

test('format rupiah tanpa desimal', () => {
  assert.match(rupiah(3500000), /^Rp\s?3\.500\.000$/);
});

test('ukuran berkas dan waktu relatif dalam bahasa Indonesia', () => {
  assert.equal(fileSize(2048), '2 KB');
  assert.equal(fileSize(3 * 1024 * 1024), '3.0 MB');
  assert.equal(relative(new Date()), 'baru saja');
  assert.equal(relative(new Date(Date.now() - 5 * 60_000)), '5 menit lalu');
});
