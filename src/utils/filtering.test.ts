import test from 'node:test';
import assert from 'node:assert/strict';
import { NOVELS_DATA } from '../data/novels';
import {
  filterNovels,
  formatCompactCount,
  validateSubmission,
  buildWhatsAppSubmissionUrl,
} from './filtering';

test('filterNovels filters by Originals and Karya Komunitas labels', () => {
  const originals = filterNovels(NOVELS_DATA, { label: 'Originals' });
  const community = filterNovels(NOVELS_DATA, { label: 'Karya Komunitas' });

  assert.ok(originals.length > 0);
  assert.ok(community.length > 0);
  assert.equal(originals.every((n) => n.label === 'Originals'), true);
  assert.equal(community.every((n) => n.label === 'Karya Komunitas'), true);
  assert.equal(originals.length + community.length, NOVELS_DATA.length);
});

test('filterNovels combines day, label, and genre filters accurately', () => {
  const wedOriginals = filterNovels(NOVELS_DATA, {
    day: 'Rab',
    label: 'Originals',
    genre: 'Romansa',
  });
  assert.equal(wedOriginals.length, 1);
  assert.equal(wedOriginals[0].id, 'cinta-di-ujung-senja');

  const friCommunity = filterNovels(NOVELS_DATA, {
    day: 'Jum',
    label: 'Karya Komunitas',
    genre: 'Komedi',
  });
  assert.equal(friCommunity.length, 1);
  assert.equal(friCommunity[0].id, 'catatan-dari-kota-tua');
});

test('filterNovels searches across title, author, label, and genre', () => {
  const byLabel = filterNovels(NOVELS_DATA, { query: 'Karya Komunitas' });
  assert.ok(byLabel.some((n) => n.id === 'catatan-dari-kota-tua'));

  const byAuthor = filterNovels(NOVELS_DATA, { query: 'Raka Pratama' });
  assert.ok(byAuthor.some((n) => n.id === 'ruang-ambang-kesadaran'));

  const byEmpty = filterNovels(NOVELS_DATA, { query: 'judul-tidak-ada-xyz' });
  assert.equal(byEmpty.length, 0);
});

test('formatCompactCount formats thousands cleanly', () => {
  assert.equal(formatCompactCount(450), '450');
  assert.equal(formatCompactCount(45200), '45.2K');
});

test('validateSubmission flags missing and invalid fields', () => {
  const errors = validateSubmission({
    authorName: '',
    title: '',
    genre: 'Romansa',
    purpose: 'Serial di Limenatoon',
    synopsis: 'Terlalu pendek',
    contact: '123',
  });

  assert.ok(errors.authorName);
  assert.ok(errors.title);
  assert.ok(errors.synopsis);
  assert.ok(errors.contact);
  assert.equal(errors.genre, undefined);
  assert.equal(errors.purpose, undefined);

  const valid = validateSubmission({
    authorName: 'Dina Larasati',
    title: 'Senja di Stasiun Gubeng',
    genre: 'Romansa',
    purpose: 'Serial di Limenatoon',
    synopsis: 'Dua perantau bertemu secara tidak sengaja di ruang tunggu kereta malam Surabaya.',
    contact: '081234567890',
  });
  assert.deepEqual(valid, {});
});

test('buildWhatsAppSubmissionUrl builds encoded wa.me link with summary', () => {
  const url = buildWhatsAppSubmissionUrl(
    {
      authorName: 'Dina Larasati',
      title: 'Senja di Stasiun Gubeng',
      genre: 'Romansa',
      purpose: 'Terbit Buku ber-ISBN di Limena Karya',
      synopsis: 'Pertemuan singkat yang mengubah arah hidup dua penulis muda.',
      contact: '081234567890',
    },
    '6281234567890'
  );

  assert.ok(url.startsWith('https://wa.me/6281234567890?text='));
  const decoded = decodeURIComponent(url.split('?text=')[1]);
  assert.ok(decoded.includes('Dina Larasati'));
  assert.ok(decoded.includes('Senja di Stasiun Gubeng'));
  assert.ok(decoded.includes('Terbit Buku ber-ISBN di Limena Karya'));
  assert.ok(decoded.includes('081234567890'));
});
