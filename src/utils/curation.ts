import type { Chapter, Novel } from '../data/novels';

export interface ThematicShelf {
  id: 'one-night' | 'light-comedy' | 'fast-twist';
  title: string;
  subtitle: string;
  novels: Novel[];
}

export interface ChapterStockItem {
  novel: Novel;
  publishedCount: number;
  draftCount: number;
  status: 'critical' | 'low' | 'healthy';
}

export function buildThematicShelves(novels: Novel[]): ThematicShelf[] {
  const byPopularity = (a: Novel, b: Novel) =>
    b.rating * 10000 + b.views - (a.rating * 10000 + a.views);

  const oneNight = novels
    .filter((n) => {
      const published = n.chapters.filter((c) => !c.isDraft);
      return published.length > 0 && published.length <= 3;
    })
    .sort(byPopularity)
    .slice(0, 6);

  const lightComedy = novels
    .filter((n) => n.genre === 'Komedi' || n.genres.includes('Komedi'))
    .sort(byPopularity)
    .slice(0, 6);

  const fastTwist = novels
    .filter(
      (n) =>
        n.genre === 'Misteri & Thriller' ||
        n.genre === 'Horror' ||
        n.genre === 'Sci-Fi' ||
        n.genres.some((g) => ['Misteri & Thriller', 'Horror', 'Sci-Fi'].includes(g))
    )
    .sort(byPopularity)
    .slice(0, 6);

  const shelves: ThematicShelf[] = [
    {
      id: 'one-night',
      title: '3 Bab Selesai di Satu Malam',
      subtitle: 'Bacaan padat dan tuntas untuk menemani waktu santai malam ini.',
      novels: oneNight,
    },
    {
      id: 'light-comedy',
      title: 'Komedi Ringan',
      subtitle: 'Kisah segar penuh humor sehari-hari yang menghibur tanpa beban.',
      novels: lightComedy,
    },
    {
      id: 'fast-twist',
      title: 'Plot Twist Cepat',
      subtitle: 'Misteri, ketegangan, dan kejutan tak terduga sejak bab pertama.',
      novels: fastTwist,
    },
  ];

  return shelves.filter((shelf) => shelf.novels.length > 0);
}

export function getCommunitySpotlight(novels: Novel[], limit = 6): Novel[] {
  return novels
    .filter((n) => n.label === 'Karya Komunitas')
    .sort((a, b) => (b.createdAt ?? 0) + b.likes * 10 - ((a.createdAt ?? 0) + a.likes * 10))
    .slice(0, limit);
}

export function generateEpisodeRecap(prevChapter: Chapter | null | undefined): string | null {
  if (!prevChapter || !Array.isArray(prevChapter.content) || prevChapter.content.length === 0) {
    return null;
  }

  const joined = prevChapter.content
    .map((p) => p.trim())
    .filter(Boolean)
    .join(' ');

  if (!joined) return null;

  const sentences = joined
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 10);

  if (sentences.length <= 2) {
    return joined.slice(0, 320);
  }

  const picked =
    sentences.length >= 3
      ? [sentences[0], sentences[sentences.length - 1]]
      : sentences.slice(0, 2);

  const summary = picked.join(' ');
  return summary.length > 340 ? `${summary.slice(0, 337)}...` : summary;
}

export function analyzeAdminChapterStock(novels: Novel[]): ChapterStockItem[] {
  return novels
    .filter((n) => n.status !== 'TAMAT' && n.releaseDay !== 'Tamat')
    .map((novel) => {
      const publishedCount = novel.chapters.filter((c) => !c.isDraft).length;
      const draftCount = novel.chapters.filter((c) => Boolean(c.isDraft)).length;
      const status: ChapterStockItem['status'] =
        draftCount === 0 ? 'critical' : draftCount <= 2 ? 'low' : 'healthy';
      return {
        novel,
        publishedCount,
        draftCount,
        status,
      };
    })
    .sort((a, b) => a.draftCount - b.draftCount);
}
