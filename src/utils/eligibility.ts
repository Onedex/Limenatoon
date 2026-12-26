import type { Chapter, Novel } from '../data/novels';
import { countWords } from './writer';

export const MIN_PUBLIC_CONSECUTIVE_CHAPTERS = 1;
export const MIN_CHAPTER_WORD_COUNT = 1;

const BLOCKED_PUBLIC_STATUSES = new Set(['draft', 'rejected']);

export type NovelIneligibilityReason = 'status' | 'cover' | 'chapters';

export interface NovelEligibilityResult {
  eligible: boolean;
  statusOk: boolean;
  coverOk: boolean;
  chaptersOk: boolean;
  consecutiveValidChapters: Chapter[];
  consecutiveValidCount: number;
  reasons: NovelIneligibilityReason[];
}

const DUPLICATE_BAB_PREFIX_RE = /^\s*bab\s*\d+\s*[:.\-–—|]+\s*/i;
const BARE_BAB_TITLE_RE = /^\s*bab\s*\d+\s*$/i;

/**
 * Strips one or more leading "Bab N:" / "Bab N -" / "Bab N." prefixes from a chapter title.
 * Example: "Bab 6: Bab 6: Operasi Senyap..." -> "Operasi Senyap..."
 */
export function cleanChapterTitle(rawTitle?: string | null): string {
  let cleaned = typeof rawTitle === 'string' ? rawTitle.trim() : '';
  if (!cleaned) return '';

  let prev: string;
  do {
    prev = cleaned;
    cleaned = cleaned.replace(DUPLICATE_BAB_PREFIX_RE, '').trim();
  } while (cleaned !== prev);

  if (BARE_BAB_TITLE_RE.test(cleaned)) {
    return '';
  }

  return cleaned;
}

/**
 * Formats a chapter heading cleanly as "Bab {chapterNumber}: {cleanTitle}" once.
 */
export function formatChapterHeading(
  chapterNumber: number,
  rawTitle?: string | null
): string {
  const cleaned = cleanChapterTitle(rawTitle);
  const num = Number.isFinite(chapterNumber) ? chapterNumber : 1;
  return cleaned ? `Bab ${num}: ${cleaned}` : `Bab ${num}`;
}

/**
 * Resolves a chapter's word count from wordCount/word_count metadata first,
 * falling back to counting words in loaded content.
 */
export function getChapterWordCount(chapter: Partial<Chapter> & { word_count?: unknown }): number {
  const rawMetaCount =
    typeof chapter.wordCount === 'number'
      ? chapter.wordCount
      : typeof chapter.word_count === 'number'
      ? chapter.word_count
      : undefined;

  if (typeof rawMetaCount === 'number' && Number.isFinite(rawMetaCount) && rawMetaCount > 0) {
    return Math.floor(rawMetaCount);
  }

  if (Array.isArray(chapter.content)) {
    return countWords(chapter.content.join(' '));
  }

  if (typeof chapter.content === 'string') {
    return countWords(chapter.content);
  }

  return 0;
}

export function hasValidCoverUrl(
  novel: Pick<Novel, 'coverImage' | 'cover_url'> & { cover_image?: string | null }
): boolean {
  const candidate = (novel.cover_url || novel.coverImage || novel.cover_image || '').trim();
  return candidate.length > 0;
}

/**
 * Returns non-draft published chapters sorted by chapterNumber that meet minWords,
 * deduplicating identical chapter numbers by keeping the longest version.
 */
export function getPublishedReadableChapters(
  chapters: Chapter[],
  minWords = MIN_CHAPTER_WORD_COUNT
): Chapter[] {
  if (!Array.isArray(chapters) || chapters.length === 0) return [];

  const bestValidByNumber = new Map<number, { chapter: Chapter; words: number }>();

  for (const chap of chapters) {
    if (!chap) continue;
    const rawStatus = (chap as { status?: string }).status;
    if (chap.isDraft || rawStatus === 'draft') continue;

    const num = Number(chap.chapterNumber);
    if (!Number.isInteger(num) || num < 1) continue;

    const words = getChapterWordCount(chap);
    if (words < minWords) continue;

    const existing = bestValidByNumber.get(num);
    if (!existing || words > existing.words) {
      bestValidByNumber.set(num, { chapter: chap, words });
    }
  }

  return Array.from(bestValidByNumber.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([, entry]) => entry.chapter);
}

/**
 * Returns contiguous published chapters starting at Bab 1 (1, 2, 3, ...)
 * where each chapter meets the minimum word count threshold.
 */
export function getConsecutiveValidChaptersFromOne(
  chapters: Chapter[],
  minWords = MIN_CHAPTER_WORD_COUNT
): Chapter[] {
  if (!Array.isArray(chapters) || chapters.length === 0) return [];

  const bestValidByNumber = new Map<number, { chapter: Chapter; words: number }>();

  for (const chap of chapters) {
    if (!chap) continue;
    const rawStatus = (chap as { status?: string }).status;
    if (chap.isDraft || rawStatus === 'draft') continue;

    const num = Number(chap.chapterNumber);
    if (!Number.isInteger(num) || num < 1) continue;

    const words = getChapterWordCount(chap);
    if (words < minWords) continue;

    const existing = bestValidByNumber.get(num);
    if (!existing || words > existing.words) {
      bestValidByNumber.set(num, { chapter: chap, words });
    }
  }

  const consecutive: Chapter[] = [];
  let expected = 1;
  while (bestValidByNumber.has(expected)) {
    consecutive.push(bestValidByNumber.get(expected)!.chapter);
    expected += 1;
  }

  return consecutive;
}

/**
 * Evaluates whether a novel meets the relaxed Limenatoon public display requirements:
 * - status is public (not 'draft' or 'rejected')
 * - cover_url is present and non-empty
 * - at least 1 published readable chapter
 */
export function getNovelPublicEligibility(novel: Novel): NovelEligibilityResult {
  const effectiveStatus =
    typeof novel.rawStatus === 'string' && novel.rawStatus.trim()
      ? novel.rawStatus.trim()
      : String(novel.status ?? '').trim();

  const normalizedStatus = effectiveStatus.toLowerCase();
  const statusOk = normalizedStatus.length > 0 && !BLOCKED_PUBLIC_STATUSES.has(normalizedStatus);
  const coverOk = hasValidCoverUrl(novel);
  const readableChapters = getPublishedReadableChapters(
    novel.chapters ?? [],
    MIN_CHAPTER_WORD_COUNT
  );
  const chaptersOk = readableChapters.length >= MIN_PUBLIC_CONSECUTIVE_CHAPTERS;

  const reasons: NovelIneligibilityReason[] = [];
  if (!statusOk) reasons.push('status');
  if (!coverOk) reasons.push('cover');
  if (!chaptersOk) reasons.push('chapters');

  return {
    eligible: statusOk && coverOk && chaptersOk,
    statusOk,
    coverOk,
    chaptersOk,
    consecutiveValidChapters: readableChapters,
    consecutiveValidCount: readableChapters.length,
    reasons,
  };
}

export function isNovelPubliclyEligible(novel: Novel): boolean {
  return getNovelPublicEligibility(novel).eligible;
}

export function filterPubliclyEligibleNovels(novels: Novel[]): Novel[] {
  return novels.filter(isNovelPubliclyEligible);
}
