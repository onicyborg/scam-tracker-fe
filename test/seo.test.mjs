import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkGuides, indexedPaths } from '../lib/check-guides.ts';

test('halaman yang memuat laporan, profil, atau akun tidak masuk sitemap', () => {
  assert.ok(indexedPaths.every(path => !/^\/(laporan|sumber|profil|akun|moderasi|beranda|lapor|masuk|daftar)/.test(path)));
  assert.equal(new Set(indexedPaths).size, indexedPaths.length);
});

test('panduan cek punya judul dan deskripsi unik, dan tidak memuat nomor', () => {
  assert.equal(new Set(checkGuides.map(guide => guide.title)).size, checkGuides.length);
  assert.equal(new Set(checkGuides.map(guide => guide.description)).size, checkGuides.length);
  for (const guide of checkGuides) {
    assert.ok(guide.description.length <= 160, guide.slug);
    assert.doesNotMatch(JSON.stringify(guide), /\d{6,}/);
  }
});
