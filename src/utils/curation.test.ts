import test from 'node:test';
import assert from 'node:assert/strict';
import { NOVELS_DATA } from '../data/novels';
import {
  buildThematicShelves,
  getCommunitySpotlight,
  generateEpisodeRecap,
  analyzeAdminChapterStock,
} from './curation';
import { summarizeAnalytics } from './analytics';

test('buildThematicShelves returns the 3 starter pack shelves cleanly', () => {
  const shelves = buildThematicShelves(NOVELS_DATA);
  assert.equal(shelves.length, 3);
  assert.deepEqual(
    shelves.map((s) => s.title),
    ['3 Bab Selesai di Satu Malam', 'Komedi Ringan', 'Plot Twist Cepat']
  );
  assert.ok(shelves.every((s) => s.novels.length > 0));
});

test('getCommunitySpotlight returns only Karya Komunitas novels', () => {
  const spotlight = getCommunitySpotlight(NOVELS_DATA, 5);
  assert.ok(spotlight.length >= 2);
  assert.equal(
    spotlight.every((n) => n.label === 'Karya Komunitas'),
    true
  );
});

test('generateEpisodeRecap summarizes previous chapter concisely', () => {
  assert.equal(generateEpisodeRecap(null), null);
  const chap = NOVELS_DATA[0].chapters[0];
  const recap = generateEpisodeRecap(chap);
  assert.ok(recap && recap.length > 30 && recap.length <= 340);
});

test('analyzeAdminChapterStock flags ongoing serials with <= 2 draft chapters', () => {
  const stock = analyzeAdminChapterStock(NOVELS_DATA);
  assert.ok(stock.length > 0);
  // Sample novels have 0 draft chapters -> flagged as critical
  assert.equal(stock.every((item) => item.novel.status !== 'TAMAT'), true);
  assert.equal(stock[0].status, 'critical');
});

test('summarizeAnalytics aggregates reader events accurately', () => {
  const summary = summarizeAnalytics([
    { type: 'chapter_completed', novelId: 'n1', chapterId: 'c1', timestamp: 1 },
    { type: 'scroll_depth', novelId: 'n1', chapterId: 'c1', value: 80, timestamp: 2 },
    { type: 'scroll_depth', novelId: 'n1', chapterId: 'c2', value: 100, timestamp: 3 },
    { type: 'like', novelId: 'n1', chapterId: 'c1', timestamp: 4 },
    { type: 'comment', novelId: 'n1', chapterId: 'c1', timestamp: 5 },
    { type: 'quote_shared', novelId: 'n1', chapterId: 'c1', timestamp: 6 },
    { type: 'chapter_reported', novelId: 'n1', chapterId: 'c1', timestamp: 7 },
  ]);

  assert.equal(summary.chaptersCompleted, 1);
  assert.equal(summary.averageScrollDepth, 90);
  assert.equal(summary.totalLikes, 1);
  assert.equal(summary.totalComments, 1);
  assert.equal(summary.totalQuotesShared, 1);
  assert.equal(summary.totalReports, 1);
});
