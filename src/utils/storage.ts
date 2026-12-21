import type { StorySubmissionInput, StorySubmissionRecord } from './filtering';
import type { OnlineReadingHistoryItem } from '../services/supabaseDb';

export interface ReaderSettings {
  fontSize: number; // 15 (Kecil), 18 (Sedang), 22 (Besar)
  lineHeight: number; // 1.6 (Rapat), 1.85 (Nyaman), 2.1 (Lega)
  fontFamily: 'sans' | 'serif';
  theme: 'dark' | 'sepia' | 'light';
}

export interface WriterAutosaveDraft {
  novelId: string;
  title: string;
  contentText: string;
  savedAt: number;
}

export interface ChapterReportRecord {
  id: string;
  novelId: string;
  chapterId: string;
  reason: string;
  notes: string;
  createdAt: number;
}

const STORAGE_KEYS = {
  SETTINGS: 'limenatoon_reader_settings',
  BOOKMARKS: 'limenatoon_bookmarks',
  SUBMISSIONS: 'limenatoon_submissions',
  REMINDERS: 'limenatoon_release_reminders',
  LOCAL_HISTORY: 'limenatoon_local_reading_history',
  WRITER_AUTOSAVE_PREFIX: 'limenatoon_writer_autosave_',
  CHAPTER_REPORTS: 'limenatoon_chapter_reports',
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
    saved.theme === 'sepia'
      ? 'sepia'
      : saved.theme === 'light'
      ? 'light'
      : 'dark';
  const lineHeight =
    saved.lineHeight === 1.6 || saved.lineHeight === 1.85 || saved.lineHeight === 2.1
      ? saved.lineHeight
      : 1.85;
  return {
    fontSize: typeof saved.fontSize === 'number' ? saved.fontSize : 18,
    lineHeight,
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

/* ---------------- Release Reminders ("Ingatkan Saya") ---------------- */
export function getReleaseReminders(): string[] {
  return readJson<string[]>(STORAGE_KEYS.REMINDERS, []);
}

export function isReleaseReminded(novelId: string): boolean {
  return getReleaseReminders().includes(novelId);
}

export function toggleReleaseReminder(novelId: string): boolean {
  const current = getReleaseReminders();
  const exists = current.includes(novelId);
  const next = exists ? current.filter((id) => id !== novelId) : [...current, novelId];
  try {
    localStorage.setItem(STORAGE_KEYS.REMINDERS, JSON.stringify(next));
  } catch {
    // ignore
  }
  return !exists;
}

/* ---------------- Local Reading History Fallback ---------------- */
export function getLocalReadingHistory(): OnlineReadingHistoryItem[] {
  return readJson<OnlineReadingHistoryItem[]>(STORAGE_KEYS.LOCAL_HISTORY, []);
}

export function saveLocalReadingHistory(
  item: Omit<OnlineReadingHistoryItem, 'updatedAt'>
): void {
  try {
    const existing = getLocalReadingHistory().filter((h) => h.novelId !== item.novelId);
    const updated: OnlineReadingHistoryItem = {
      ...item,
      updatedAt: Date.now(),
    };
    localStorage.setItem(
      STORAGE_KEYS.LOCAL_HISTORY,
      JSON.stringify([updated, ...existing].slice(0, 30))
    );
  } catch {
    // ignore
  }
}

/* ---------------- Writer Auto-save Drafts ---------------- */
export function getWriterAutosave(
  userId: string,
  novelId: string
): WriterAutosaveDraft | null {
  if (!userId || !novelId) return null;
  return readJson<WriterAutosaveDraft | null>(
    `${STORAGE_KEYS.WRITER_AUTOSAVE_PREFIX}${userId}_${novelId}`,
    null
  );
}

export function saveWriterAutosave(
  userId: string,
  draft: Omit<WriterAutosaveDraft, 'savedAt'>
): WriterAutosaveDraft {
  const record: WriterAutosaveDraft = {
    ...draft,
    savedAt: Date.now(),
  };
  try {
    localStorage.setItem(
      `${STORAGE_KEYS.WRITER_AUTOSAVE_PREFIX}${userId}_${draft.novelId}`,
      JSON.stringify(record)
    );
  } catch {
    // ignore
  }
  return record;
}

export function clearWriterAutosave(userId: string, novelId: string): void {
  try {
    localStorage.removeItem(`${STORAGE_KEYS.WRITER_AUTOSAVE_PREFIX}${userId}_${novelId}`);
  } catch {
    // ignore
  }
}

/* ---------------- Lightweight Chapter Reports ---------------- */
export function saveChapterReport(params: {
  novelId: string;
  chapterId: string;
  reason: string;
  notes: string;
}): ChapterReportRecord {
  const existing = readJson<ChapterReportRecord[]>(STORAGE_KEYS.CHAPTER_REPORTS, []);
  const record: ChapterReportRecord = {
    id: `RPT-${Date.now().toString(36).toUpperCase()}`,
    novelId: params.novelId,
    chapterId: params.chapterId,
    reason: params.reason,
    notes: params.notes.trim(),
    createdAt: Date.now(),
  };
  try {
    localStorage.setItem(
      STORAGE_KEYS.CHAPTER_REPORTS,
      JSON.stringify([record, ...existing].slice(0, 50))
    );
  } catch {
    // ignore
  }
  return record;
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
