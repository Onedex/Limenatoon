import type { Novel, Chapter, ReleaseDay, WorkLabel } from '../data/novels';

export interface NewNovelInput {
  title: string;
  author: string;
  genre: string;
  releaseDay: ReleaseDay;
  synopsis: string;
  label?: WorkLabel;
  featuredInHero?: boolean;
  editorPick?: boolean;
  authorId?: string;
  authorUsername?: string;
  isCommunity?: boolean;
}

export interface NewChapterInput {
  title: string;
  contentText: string;
  isDraft?: boolean;
}

export const PUBLISH_READY_WORD_TARGET = 20000;

export const DAY_LABELS_ID: Record<ReleaseDay, string> = {
  Sen: 'Senin',
  Sel: 'Selasa',
  Rab: 'Rabu',
  Kam: 'Kamis',
  Jum: 'Jumat',
  Sab: 'Sabtu',
  Min: 'Minggu',
  Tamat: 'Tamat',
};

const RELEASE_DAY_ALIASES: Record<string, ReleaseDay> = {
  sen: 'Sen',
  senin: 'Sen',
  mon: 'Sen',
  monday: 'Sen',
  sel: 'Sel',
  selasa: 'Sel',
  tue: 'Sel',
  tuesday: 'Sel',
  rab: 'Rab',
  rabu: 'Rab',
  wed: 'Rab',
  wednesday: 'Rab',
  kam: 'Kam',
  kamis: 'Kam',
  thu: 'Kam',
  thursday: 'Kam',
  jum: 'Jum',
  jumat: 'Jum',
  "jum'at": 'Jum',
  fri: 'Jum',
  friday: 'Jum',
  sab: 'Sab',
  sabtu: 'Sab',
  sat: 'Sab',
  saturday: 'Sab',
  min: 'Min',
  minggu: 'Min',
  ahad: 'Min',
  sun: 'Min',
  sunday: 'Min',
  tamat: 'Tamat',
  selesai: 'Tamat',
  completed: 'Tamat',
  end: 'Tamat',
};

export function isValidReleaseDay(raw: string): boolean {
  const key = raw.trim().toLowerCase();
  return key in RELEASE_DAY_ALIASES;
}

export function normalizeReleaseDay(raw: string): ReleaseDay {
  const key = raw.trim().toLowerCase();
  return RELEASE_DAY_ALIASES[key] ?? 'Sen';
}

export function toDbReleaseDayCandidates(raw: string): string[] {
  const canonical = normalizeReleaseDay(raw);
  const fullIndo = DAY_LABELS_ID[canonical];
  return Array.from(
    new Set([
      canonical,
      fullIndo,
      canonical.toLowerCase(),
      fullIndo.toLowerCase(),
    ])
  );
}

export function slugifyNovelId(title: string, existingIds: string[] = []): string {
  const base = title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 48);

  const root = base || 'cerita-komunitas';
  if (!existingIds.includes(root)) {
    return root;
  }

  let suffix = 2;
  while (existingIds.includes(`${root}-${suffix}`)) {
    suffix += 1;
  }
  return `${root}-${suffix}`;
}

export function validateNewNovel(
  input: NewNovelInput
): Partial<Record<keyof NewNovelInput, string>> {
  const errors: Partial<Record<keyof NewNovelInput, string>> = {};

  if (input.title.trim().length < 3) {
    errors.title = 'Judul cerita minimal 3 karakter.';
  }
  if (!input.genre.trim()) {
    errors.genre = 'Pilih genre cerita.';
  }
  if (!input.releaseDay || !isValidReleaseDay(String(input.releaseDay))) {
    errors.releaseDay =
      'Jadwal hari rilis tidak valid. Pilih Sen–Min atau Tamat.';
  }
  if (input.synopsis.trim().length < 15) {
    errors.synopsis = 'Sinopsis singkat minimal 15 karakter.';
  }

  return errors;
}

export function validateNewChapter(
  input: NewChapterInput
): Partial<Record<keyof NewChapterInput, string>> {
  const errors: Partial<Record<keyof NewChapterInput, string>> = {};

  if (input.title.trim().length < 2) {
    errors.title = 'Judul bab minimal 2 karakter.';
  }
  if (splitChapterParagraphs(input.contentText).length === 0 || input.contentText.trim().length < 20) {
    errors.contentText = 'Isi bab minimal 20 karakter.';
  }

  return errors;
}

export function splitChapterParagraphs(rawText: string): string[] {
  return rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

export function countWords(rawText: string): number {
  const trimmed = rawText.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function countNovelWords(novel: Novel, includeDrafts = true): number {
  return novel.chapters
    .filter((c) => includeDrafts || !c.isDraft)
    .reduce((sum, chap) => sum + countWords(chap.content.join(' ')), 0);
}

export function calculatePublishProgress(totalWords: number): {
  totalWords: number;
  targetWords: number;
  percentage: number;
  estimatedPages: number;
  message: string;
} {
  const safeWords = Math.max(0, totalWords);
  const percentage = Math.min(100, Math.round((safeWords / PUBLISH_READY_WORD_TARGET) * 100));
  const estimatedPages = Math.max(1, Math.round(safeWords / 200));

  let message = 'Terus tulis bab pertamamu — setiap paragraf mendekatkan karyamu ke meja redaksi!';
  if (safeWords >= PUBLISH_READY_WORD_TARGET) {
    message = 'Luar biasa! Naskahmu sudah mencapai target Siap Terbit ber-ISBN & HKI bersama Limena Karya.';
  } else if (percentage >= 50) {
    message = 'Hebat, sudah lebih dari separuh jalan menuju 100 halaman! Pertahankan konsistensi menulismu.';
  } else if (percentage >= 15) {
    message = 'Progres yang bagus! Tambahkan bab baru secara rutin agar siap diajukan menjadi buku cetak.';
  }

  return {
    totalWords: safeWords,
    targetWords: PUBLISH_READY_WORD_TARGET,
    percentage,
    estimatedPages: safeWords === 0 ? 0 : estimatedPages,
    message,
  };
}

export function estimateReadingMinutes(paragraphs: string[]): number {
  const words = countWords(paragraphs.join(' '));
  return Math.max(1, Math.ceil(words / 200));
}

export function formatIndonesianDate(timestamp: number): string {
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const d = new Date(timestamp);
  const day = String(d.getDate()).padStart(2, '0');
  const month = months[d.getMonth()] ?? 'Jan';
  const year = d.getFullYear();
  return `${day} ${month} ${year}`;
}

export function createCommunityNovel(
  input: NewNovelInput,
  existingIds: string[] = [],
  now = Date.now()
): Novel {
  const id = slugifyNovelId(input.title, existingIds);
  const authorName = input.author.trim() || 'Penulis Komunitas';
  const label: WorkLabel = input.label ?? 'Karya Komunitas';
  const isCommunity = input.isCommunity ?? label === 'Karya Komunitas';

  const normalizedDay = normalizeReleaseDay(String(input.releaseDay));

  return {
    id,
    title: input.title.trim(),
    author: authorName,
    synopsis: input.synopsis.trim(),
    coverImage: '',
    genre: input.genre,
    genres: [input.genre],
    label,
    releaseDay: normalizedDay,
    status: normalizedDay === 'Tamat' ? 'TAMAT' : 'UP',
    likes: 0,
    views: 0,
    rating: 5.0,
    isCommunity,
    authorId: input.authorId,
    authorUsername: input.authorUsername,
    featuredInHero: input.featuredInHero ?? false,
    editorPick: input.editorPick ?? false,
    createdAt: now,
    chapters: [],
  };
}

export function appendChapterToNovel(
  novel: Novel,
  input: NewChapterInput,
  now = Date.now()
): { novel: Novel; chapter: Chapter } {
  const nextNumber =
    novel.chapters.reduce((max, c) => (c.chapterNumber > max ? c.chapterNumber : max), 0) + 1;

  const chapter: Chapter = {
    id: `${novel.id}-bab-${nextNumber}-${now.toString(36)}`,
    chapterNumber: nextNumber,
    title: input.title.trim(),
    releaseDate: formatIndonesianDate(now),
    likes: 0,
    content: splitChapterParagraphs(input.contentText),
    isDraft: input.isDraft ?? false,
  };

  const updatedNovel: Novel = {
    ...novel,
    status: novel.releaseDay === 'Tamat' ? 'TAMAT' : 'UP',
    chapters: [...novel.chapters, chapter],
  };

  return { novel: updatedNovel, chapter };
}

export function exportNovelToTxt(novel: Novel): string {
  const lines: string[] = [
    novel.title.toUpperCase(),
    `Karya: ${novel.author}`,
    `Genre: ${novel.genre} | Label: ${novel.label}`,
    `Total Kata: ${countNovelWords(novel, true).toLocaleString('id-ID')}`,
    '',
    'SINOPSIS',
    novel.synopsis,
    '',
    '='.repeat(48),
    '',
  ];

  const sorted = [...novel.chapters].sort((a, b) => a.chapterNumber - b.chapterNumber);
  if (sorted.length === 0) {
    lines.push('(Belum ada bab tertulis.)');
  } else {
    sorted.forEach((chap) => {
      const draftTag = chap.isDraft ? ' [DRAF]' : '';
      lines.push(`BAB ${chap.chapterNumber}: ${chap.title}${draftTag}`);
      lines.push(`Tanggal: ${chap.releaseDate}`);
      lines.push('');
      chap.content.forEach((p) => {
        lines.push(p);
        lines.push('');
      });
      lines.push('-'.repeat(32));
      lines.push('');
    });
  }

  lines.push('Diekspor dari Limenatoon (PT Lintas Menara Nalar).');
  return lines.join('\n');
}

export function getTopNovelsThisWeek(novels: Novel[], limit = 5): Novel[] {
  return [...novels]
    .sort((a, b) => b.views + b.likes * 2 - (a.views + a.likes * 2))
    .slice(0, limit);
}

export function mergeNovels(
  baseNovels: Novel[],
  communityNovels: Novel[],
  overrides: Record<string, Partial<Novel>> = {},
  deletedIds: string[] = []
): Novel[] {
  const deletedSet = new Set(deletedIds);
  const applyOverride = (n: Novel): Novel => {
    const patch = overrides[n.id];
    const merged = patch ? { ...n, ...patch } : n;
    if (merged.label !== 'Originals' && merged.label !== 'Karya Komunitas') {
      return { ...merged, label: merged.isCommunity ? 'Karya Komunitas' : 'Originals' };
    }
    return merged;
  };

  const sortedCommunity = [...communityNovels]
    .filter((n) => !deletedSet.has(n.id))
    .map(applyOverride)
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));

  const filteredBase = baseNovels
    .filter((n) => !deletedSet.has(n.id))
    .map(applyOverride);

  return [...sortedCommunity, ...filteredBase];
}
