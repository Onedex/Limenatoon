import test from 'node:test';
import assert from 'node:assert/strict';
import type { Chapter, Novel } from '../data/novels';
import {
  cleanChapterTitle,
  formatChapterHeading,
  getChapterWordCount,
  getConsecutiveValidChaptersFromOne,
  getNovelPublicEligibility,
  filterPubliclyEligibleNovels,
  MIN_CHAPTER_WORD_COUNT,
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
      makeChapter({ chapterNumber: 1, wordCount: 2500 }),
      makeChapter({ chapterNumber: 2, wordCount: 2600 }),
      makeChapter({ chapterNumber: 3, wordCount: 3000 }),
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

test('getConsecutiveValidChaptersFromOne enforces starting at 1, no gaps, published only, and >= 2500 words', () => {
  // Gap at chapter 3 -> only 1, 2 count
  const gapped = [
    makeChapter({ chapterNumber: 1, wordCount: 2500 }),
    makeChapter({ chapterNumber: 2, wordCount: 2500 }),
    makeChapter({ chapterNumber: 4, wordCount: 2800 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(gapped).map((c) => c.chapterNumber),
    [1, 2]
  );

  // Starting at chapter 2 -> 0 consecutive from 1
  const missingOne = [
    makeChapter({ chapterNumber: 2, wordCount: 3000 }),
    makeChapter({ chapterNumber: 3, wordCount: 3000 }),
    makeChapter({ chapterNumber: 4, wordCount: 3000 }),
  ];
  assert.equal(getConsecutiveValidChaptersFromOne(missingOne).length, 0);

  // Chapter 2 below 2500 words breaks sequence
  const shortCh2 = [
    makeChapter({ chapterNumber: 1, wordCount: 2600 }),
    makeChapter({ chapterNumber: 2, wordCount: MIN_CHAPTER_WORD_COUNT - 1 }),
    makeChapter({ chapterNumber: 3, wordCount: 2600 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(shortCh2).map((c) => c.chapterNumber),
    [1]
  );

  // Draft chapter 2 breaks public sequence
  const draftCh2 = [
    makeChapter({ chapterNumber: 1, wordCount: 2600 }),
    makeChapter({ chapterNumber: 2, wordCount: 2600, isDraft: true }),
    makeChapter({ chapterNumber: 3, wordCount: 2600 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(draftCh2).map((c) => c.chapterNumber),
    [1]
  );

  // Duplicate chapter 1 rows do not artificially satisfy 3 chapters
  const dupNums = [
    makeChapter({ id: 'a', chapterNumber: 1, wordCount: 2600 }),
    makeChapter({ id: 'b', chapterNumber: 1, wordCount: 2700 }),
    makeChapter({ id: 'c', chapterNumber: 2, wordCount: 2600 }),
  ];
  assert.deepEqual(
    getConsecutiveValidChaptersFromOne(dupNums).map((c) => c.id),
    ['b', 'c']
  );

  // Fallback to content word count when wordCount is missing
  const contentFallback = [
    makeChapter({ chapterNumber: 1, content: [makeWords(2500)] }),
    makeChapter({ chapterNumber: 2, content: [makeWords(2510)] }),
    makeChapter({ chapterNumber: 3, content: [makeWords(2520)] }),
  ];
  assert.equal(getConsecutiveValidChaptersFromOne(contentFallback).length, 3);
});

test('getNovelPublicEligibility enforces status === UP, non-empty cover_url, and >= 3 consecutive valid chapters', () => {
  const eligible = makeNovel({ id: 'ok', rawStatus: 'UP', cover_url: 'https://cdn.example.com/ok.jpg' });
  const okResult = getNovelPublicEligibility(eligible);
  assert.equal(okResult.eligible, true);
  assert.deepEqual(okResult.reasons, []);

  const draftStatus = makeNovel({ id: 'draft', status: 'UP', rawStatus: 'draft' });
  assert.equal(getNovelPublicEligibility(draftStatus).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(draftStatus).reasons, ['status']);

  const nonUpStatus = makeNovel({ id: 'new', status: 'NEW', rawStatus: 'NEW' });
  assert.equal(getNovelPublicEligibility(nonUpStatus).eligible, false);

  const missingCover = makeNovel({ id: 'nocover', coverImage: '', cover_url: '   ' });
  assert.equal(getNovelPublicEligibility(missingCover).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(missingCover).reasons, ['cover']);

  const incompleteChaps = makeNovel({
    id: 'few',
    chapters: [
      makeChapter({ chapterNumber: 1, wordCount: 2500 }),
      makeChapter({ chapterNumber: 2, wordCount: 2500 }),
    ],
  });
  assert.equal(getNovelPublicEligibility(incompleteChaps).eligible, false);
  assert.deepEqual(getNovelPublicEligibility(incompleteChaps).reasons, ['chapters']);

  const filtered = filterPubliclyEligibleNovels([
    eligible,
    draftStatus,
    nonUpStatus,
    missingCover,
    incompleteChaps,
  ]);
  assert.deepEqual(
    filtered.map((n) => n.id),
    ['ok']
  );
});
