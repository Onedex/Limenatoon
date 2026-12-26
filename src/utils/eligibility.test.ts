import test from 'node:test';
import assert from 'node:assert/strict';
import type { Chapter, Novel } from '../data/novels';
import {
  cleanChapterTitle,
  formatChapterHeading,
  getChapterWordCount,
  getConsecutiveValidChaptersFromOne,
  getPublishedReadableChapters,
  getNovelPublicEligibility,
  filterPubliclyEligibleNovels,
} from './eligibility';

function makeWords(count: number): string {
  return Array.from({ length: count }, (_, i) => `kata${i}`).join(' ');
}

function makeChapter(overrides: Partial<Chapter> = {}): Chapter {
  return {
    id: overrides.id ?? `ch-${overrides.chapterNumber ?? 1}`,
    chapterNumber: overrides.chapterNumber ?? 1,
    title: overrides.title ?? 'Judul Bab',
    releaseDate: '25 Des 2026',
    likes: 0,
    content: overrides.content ?? [],
    wordCount: overrides.wordCount,
    isDraft: overrides.isDraft ?? false,
  };
}

function makeNovel(overrides: Partial<Novel> = {}): Novel {
  return {
    id: overrides.id ?? 'novel-1',
    title: overrides.title ?? 'Novel Uji',
    author: 'Penulis',
    synopsis: 'Sinopsis novel uji yang panjangnya cukup memadai.',
    coverImage: overrides.coverImage ?? 'https://cdn.example.com/cover.jpg',
    cover_url: overrides.cover_url,
    genre: 'Romansa',
    genres: ['Romansa'],
    label: 'Karya Komunitas',
    releaseDay: 'Sen',
    status: overrides.status ?? 'UP',
    rawStatus: overrides.rawStatus,
    likes: 0,
    views: 0,
    rating: 5,
    chapters: overrides.chapters ?? [
      makeChapter({ chapterNumber: 1, wordCount: 180 }),
    ],
  };
}

test('cleanChapterTitle strips duplicated Bab prefixes without mangling normal titles', () => {
  assert.equal(cleanChapterTitle('Bab 6: Bab 6: Operasi Senyap...'), 'Operasi Senyap...');
  assert.equal(cleanChapterTitle('BAB 1 - Awal Mula'), 'Awal Mula');
  assert.equal(cleanChapterTitle('Bab 12. Bab 12 — Pulang'), 'Pulang');
  assert.equal(cleanChapterTitle('Bab 6'), '');
  assert.equal(cleanChapterTitle('Operasi Senyap'), 'Operasi Senyap');
  assert.equal(cleanChapterTitle('Babak Pertama'), 'Babak Pertama');
});

test('formatChapterHeading renders Bab prefix exactly once', () => {
  assert.equal(
    formatChapterHeading(6, 'Bab 6: Bab 6: Operasi Senyap...'),
    'Bab 6: Operasi Senyap...'
  );
  assert.equal(formatChapterHeading(4, 'Bab 4'), 'Bab 4');
  assert.equal(formatChapterHeading(2, 'Pertemuan'), 'Bab 2: Pertemuan');
  assert.equal(formatChapterHeading(3, ''), 'Bab 3');
});

test('getChapterWordCount prefers wordCount metadata and falls back to content', () => {
  assert.equal(getChapterWordCount(makeChapter({ wordCount: 2700, content: ['pendek'] })), 2700);
  assert.equal(
    getChapterWordCount(makeChapter({ wordCount: 0, content: [makeWords(2505)] })),
    2505
  );
  assert.equal(
    getChapterWordCount(makeChapter({ wordCount: undefined, content: [makeWords(120)] })),
    120
  );
});

test('getPublishedReadableChapters returns sorted non-draft readable chapters including sparse numbers', () => {
  const sparse = [
    makeChapter({ id: 'c6', chapterNumber: 6, wordCount: 150 }),
    makeChapter({ id: 'c2-draft', chapterNumber: 2, wordCount: 300, isDraft: true }),
    makeChapter({ id: 'c1-empty', chapterNumber: 1, wordCount: 0, content: [] }),
    makeChapter({ id: 'c4-short', chapterNumber: 4, wordCount: 90 }),
    makeChapter({ id: 'c4-long', chapterNumber: 4, wordCount: 220 }),
  ];
  assert.deepEqual(
    getPublishedReadableChapters(sparse).map((c) => c.id),
    ['c4-long', 'c6']
  );
});

test('getConsecutiveValidChaptersFromOne enforces starting at 1, no gaps, published only, and custom minWords', () => {
  const gapped = [
    makeChapter({ chapterNumber: 1, wordCount: 2500 }),
    makeChapter({ chapterNumber: 2, wordCount: 2500 }),
    makeChapter({ chapterNumber: 4, wordCount: 2800 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(gapped, 2500).map((c) => c.chapterNumber),
    [1, 2]
  );

  const missingOne = [
    makeChapter({ chapterNumber: 2, wordCount: 3000 }),
    makeChapter({ chapterNumber: 3, wordCount: 3000 }),
  ];
  assert.equal(getConsecutiveValidChaptersFromOne(missingOne, 2500).length, 0);

  const shortCh2 = [
    makeChapter({ chapterNumber: 1, wordCount: 2600 }),
    makeChapter({ chapterNumber: 2, wordCount: 2499 }),
    makeChapter({ chapterNumber: 3, wordCount: 2600 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(shortCh2, 2500).map((c) => c.chapterNumber),
    [1]
  );
});

test('getNovelPublicEligibility allows public statuses (UP/NEW), non-empty cover, and >= 1 published chapter', () => {
  const upNovel = makeNovel({ id: 'up', rawStatus: 'UP', cover_url: 'https://cdn.example.com/ok.jpg' });
  assert.equal(getNovelPublicEligibility(upNovel).eligible, true);
  assert.deepEqual(getNovelPublicEligibility(upNovel).reasons, []);

  const newNovel = makeNovel({
    id: 'new',
    status: 'NEW',
    rawStatus: 'NEW',
    chapters: [makeChapter({ chapterNumber: 6, wordCount: 120 })],
  });
  assert.equal(getNovelPublicEligibility(newNovel).eligible, true);

  const draftStatus = makeNovel({ id: 'draft', status: 'UP', rawStatus: 'draft' });
  assert.equal(getNovelPublicEligibility(draftStatus).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(draftStatus).reasons, ['status']);

  const rejectedStatus = makeNovel({ id: 'rejected', status: 'UP', rawStatus: 'rejected' });
  assert.equal(getNovelPublicEligibility(rejectedStatus).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(rejectedStatus).reasons, ['status']);

  const missingCover = makeNovel({ id: 'nocover', coverImage: '', cover_url: '   ' });
  assert.equal(getNovelPublicEligibility(missingCover).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(missingCover).reasons, ['cover']);

  const onlyDraftChaps = makeNovel({
    id: 'only-draft',
    chapters: [makeChapter({ chapterNumber: 1, wordCount: 300, isDraft: true })],
  });
  assert.equal(getNovelPublicEligibility(onlyDraftChaps).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(onlyDraftChaps).reasons, ['chapters']);

  const filtered = filterPubliclyEligibleNovels([
    upNovel,
    newNovel,
    draftStatus,
    rejectedStatus,
    missingCover,
    onlyDraftChaps,
  ]);
  assert.deepEqual(
    filtered.map((n) => n.id),
    ['up', 'new']
  );
});
