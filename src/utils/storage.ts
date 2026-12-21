import type { StorySubmissionInput, StorySubmissionRecord } from './filtering';

export interface ReaderSettings {
  fontSize: number; // 15 (Kecil), 18 (Sedang), 22 (Besar)
  fontFamily: 'sans' | 'serif';
  theme: 'dark' | 'oled' | 'sepia';
}

const STORAGE_KEYS = {
  SETTINGS: 'limenatoon_reader_settings',
  BOOKMARKS: 'limenatoon_bookmarks',
  SUBMISSIONS: 'limenatoon_submissions',
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

/* ---------------- UI Preferences (Reader Settings) ---------------- */
export function getReaderSettings(): ReaderSettings {
  const saved = readJson<Partial<ReaderSettings> & { theme?: string }>(STORAGE_KEYS.SETTINGS, {});
  const theme: ReaderSettings['theme'] =
    saved.theme === 'oled' || saved.theme === 'sepia' || saved.theme === 'dark'
      ? saved.theme
      : 'dark';
  return {
    fontSize: typeof saved.fontSize === 'number' ? saved.fontSize : 18,
    fontFamily: saved.fontFamily === 'sans' ? 'sans' : 'serif',
    theme,
  };
}

export function saveReaderSettings(settings: ReaderSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

/* ---------------- Local Bookmarks Convenience ---------------- */
export function getBookmarks(): string[] {
  return readJson<string[]>(STORAGE_KEYS.BOOKMARKS, []);
}

export function toggleBookmark(novelId: string): boolean {
  const bookmarks = getBookmarks();
  const exists = bookmarks.includes(novelId);
  const next = exists ? bookmarks.filter((id) => id !== novelId) : [...bookmarks, novelId];
  try {
    localStorage.setItem(STORAGE_KEYS.BOOKMARKS, JSON.stringify(next));
  } catch {
    // ignore
  }
  return !exists;
}

export function isBookmarked(novelId: string): boolean {
  return getBookmarks().includes(novelId);
}

/* ---------------- Local Manuscript Submissions Copy ---------------- */
export function getStorySubmissions(): StorySubmissionRecord[] {
  return readJson<StorySubmissionRecord[]>(STORAGE_KEYS.SUBMISSIONS, []);
}

export function saveStorySubmission(input: StorySubmissionInput): StorySubmissionRecord {
  const existing = getStorySubmissions();
  const record: StorySubmissionRecord = {
    ...input,
    authorName: input.authorName.trim(),
    title: input.title.trim(),
    synopsis: input.synopsis.trim(),
    contact: input.contact.trim(),
    id: `LMN-${Date.now().toString(36).toUpperCase()}`,
    submittedAt: Date.now(),
  };
  try {
    localStorage.setItem(STORAGE_KEYS.SUBMISSIONS, JSON.stringify([record, ...existing].slice(0, 20)));
  } catch {
    // ignore
  }
  return record;
}
