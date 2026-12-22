import test from 'node:test';
import assert from 'node:assert/strict';
import { NOVELS_DATA } from '../data/novels';
import {
  slugifyNovelId,
  validateNewNovel,
  validateNewChapter,
  splitChapterParagraphs,
  countWords,
  countNovelWords,
  calculatePublishProgress,
  estimateReadingMinutes,
  exportNovelToTxt,
  getTopNovelsThisWeek,
  createCommunityNovel,
  appendChapterToNovel,
  mergeNovels,
  normalizeReleaseDay,
  isValidReleaseDay,
  toDbReleaseDayCandidates,
} from './writer';

test('normalizeReleaseDay, isValidReleaseDay, and toDbReleaseDayCandidates map Indonesian and short codes accurately', () => {
  assert.equal(normalizeReleaseDay('Senin'), 'Sen');
  assert.equal(normalizeReleaseDay('selasa'), 'Sel');
  assert.equal(normalizeReleaseDay('Rabu'), 'Rab');
  assert.equal(normalizeReleaseDay('Kamis'), 'Kam');
  assert.equal(normalizeReleaseDay("Jum'at"), 'Jum');
  assert.equal(normalizeReleaseDay('Sabtu'), 'Sab');
  assert.equal(normalizeReleaseDay('Minggu'), 'Min');
  assert.equal(normalizeReleaseDay('Tamat'), 'Tamat');

  assert.equal(isValidReleaseDay('Sen'), true);
  assert.equal(isValidReleaseDay('Senin'), true);
  assert.equal(isValidReleaseDay('Harian'), false);

  assert.deepEqual(toDbReleaseDayCandidates('Sel'), ['Sel', 'Selasa', 'sel', 'selasa']);
  assert.deepEqual(toDbReleaseDayCandidates('Tamat'), ['Tamat', 'tamat']);
});

test('slugifyNovelId generates clean unique slugs', () => {
  assert.equal(slugifyNovelId('Senja di Kota Tua!'), 'senja-di-kota-tua');
  assert.equal(
    slugifyNovelId('Senja di Kota Tua', ['senja-di-kota-tua']),
    'senja-di-kota-tua-2'
  );
  assert.equal(slugifyNovelId('   '), 'cerita-komunitas');
});

test('validateNewNovel catches missing fields and accepts valid input', () => {
  const bad = validateNewNovel({
    title: 'Hi',
    author: '',
    genre: '',
    releaseDay: 'Sen',
    synopsis: 'Pendek',
  });
  assert.ok(bad.title);
  assert.ok(bad.genre);
  assert.ok(bad.synopsis);

  const ok = validateNewNovel({
    title: 'Pelabuhan Hujan',
    author: 'Ayu',
    genre: 'Romansa',
    releaseDay: 'Sel',
    synopsis: 'Kisah dua penulis muda yang bertemu di dermaga kecil saat musim hujan.',
  });
  assert.deepEqual(ok, {});
});

test('validateNewChapter and splitChapterParagraphs parse vertical editor text cleanly', () => {
  const bad = validateNewChapter({ title: 'A', contentText: '   ' });
  assert.ok(bad.title);
  assert.ok(bad.contentText);

  const raw = 'Paragraf pertama dimulai.\n\nParagraf kedua berlanjut.\r\n  Paragraf ketiga selesai.  ';
  const paragraphs = splitChapterParagraphs(raw);
  assert.deepEqual(paragraphs, [
    'Paragraf pertama dimulai.',
    'Paragraf kedua berlanjut.',
    'Paragraf ketiga selesai.',
  ]);
  assert.equal(countWords(raw), 9);

  const ok = validateNewChapter({ title: 'Pertemuan Pertama', contentText: raw });
  assert.deepEqual(ok, {});
});

test('createCommunityNovel, appendChapterToNovel drafts, TXT export, and merge overrides work', () => {
  const created = createCommunityNovel(
    {
      title: 'Langit di Atas Menara',
      author: '',
      genre: 'Fantasi',
      releaseDay: 'Kam',
      synopsis: 'Seorang penjelajah waktu mencoba memperbaiki satu surat yang hilang.',
      authorId: 'u1',
      authorUsername: 'penulis1',
    },
    NOVELS_DATA.map((n) => n.id),
    1760000000000
  );

  assert.equal(created.label, 'Karya Komunitas');
  assert.equal(created.isCommunity, true);
  assert.equal(created.authorId, 'u1');

  const { novel: withDraft, chapter: draftChap } = appendChapterToNovel(
    created,
    {
      title: 'Bab Draf',
      contentText: 'Ini adalah isi draf yang terdiri dari beberapa kata agar valid dan tersimpan.',
      isDraft: true,
    },
    1760000005000
  );

  assert.equal(draftChap.isDraft, true);
  assert.equal(countNovelWords(withDraft, false), 0);
  assert.ok(countNovelWords(withDraft, true) > 10);

  const txt = exportNovelToTxt(withDraft);
  assert.ok(txt.includes('LANGIT DI ATAS MENARA'));
  assert.ok(txt.includes('BAB 1: Bab Draf [DRAF]'));

  const merged = mergeNovels(
    NOVELS_DATA,
    [withDraft],
    { [withDraft.id]: { editorPick: true, featuredInHero: true } },
    ['detektif-bayangan']
  );
  assert.equal(merged.some((n) => n.id === 'detektif-bayangan'), false);
  assert.equal(merged[0].editorPick, true);
  assert.equal(merged[0].featuredInHero, true);
});

test('calculatePublishProgress, estimateReadingMinutes, and getTopNovelsThisWeek', () => {
  const low = calculatePublishProgress(0);
  assert.equal(low.percentage, 0);
  assert.equal(low.estimatedPages, 0);

  const mid = calculatePublishProgress(10000);
  assert.equal(mid.percentage, 50);
  assert.equal(mid.estimatedPages, 50);

  const full = calculatePublishProgress(24000);
  assert.equal(full.percentage, 100);

  assert.equal(estimateReadingMinutes(['satu dua tiga']), 1);
  assert.equal(estimateReadingMinutes([Array(450).fill('kata').join(' ')]), 3);

  const top5 = getTopNovelsThisWeek(NOVELS_DATA, 5);
  assert.equal(top5.length, 5);
  assert.ok(top5[0].views + top5[0].likes * 2 >= top5[1].views + top5[1].likes * 2);
});
