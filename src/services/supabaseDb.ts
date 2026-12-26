import type { Novel, Chapter, ReleaseDay, WorkLabel, WorkStatus } from '../data/novels';
import { OFFICIAL_GENRES } from '../data/novels';
import type { SafeUser } from '../utils/auth';
import {
  ADMIN_CODE_ERROR_MESSAGE,
  getSafeSaweriaHref,
  mapProfileToSafeUser,
  normalizeSaweriaUrl,
  normalizeUsername,
  validateSaweriaUrl,
} from '../utils/auth';
import type { StorySubmissionInput } from '../utils/filtering';
import {
  isValidReleaseDay,
  normalizeReleaseDay as normalizeReleaseDayAlias,
  toDbReleaseDayCandidates,
} from '../utils/writer';
import {
  isSupabaseConfigured,
  supabase,
  supabaseUrlHost,
  SUPABASE_NOT_CONFIGURED_MESSAGE,
} from '../lib/supabase';
import { cleanChapterTitle } from '../utils/eligibility';

export interface CatalogDebugInfo {
  rawNovelsCount: number;
  rawChaptersCount: number;
  mappedNovelsCount: number;
  supabaseConfigured: boolean;
  supabaseUrlHost?: string;
  novelsError?: string;
  chaptersError?: string;
}

export interface OnlineReadingHistoryItem {
  novelId: string;
  chapterId: string;
  chapterNumber: number;
  chapterTitle: string;
  updatedAt: number;
}

export interface OnlineChapterComment {
  id: string;
  novelId: string;
  chapterId: string;
  userId: string;
  authorName: string;
  authorUsername: string;
  authorRole: 'member' | 'admin';
  text: string;
  createdAt: number;
}

interface ProfileRow {
  id: string;
  full_name: string;
  username: string;
  role: 'member' | 'admin';
  saweria_url?: string | null;
  created_at: string;
}

interface NovelRow {
  id: string;
  title: string;
  author: string;
  author_id: string | null;
  author_username: string | null;
  synopsis: string;
  cover_image?: string | null;
  cover_url?: string | null;
  coverImage?: string | null;
  genre: string;
  genres: string[] | null;
  label: string;
  release_day: string;
  status: string;
  likes_count: number;
  views_count: number;
  rating: number;
  featured_in_hero: boolean;
  editor_pick: boolean;
  created_at: string;
}

interface ChapterRow {
  id: string;
  novel_id: string;
  chapter_number: number;
  title: string;
  content: string[] | string | null;
  word_count?: number | null;
  status: 'draft' | 'published';
  release_date: string;
  likes_count: number;
  author_id: string | null;
  created_at: string;
}

interface ReadingHistoryRow {
  novel_id: string;
  chapter_id: string;
  chapter_number: number;
  chapter_title: string;
  updated_at: string;
}

interface CommentRow {
  id: string;
  novel_id: string;
  chapter_id: string;
  user_id: string;
  author_name: string;
  author_username: string;
  author_role: 'member' | 'admin';
  content: string;
  created_at: string;
}

interface SupabaseErrorLike {
  message?: string;
  code?: string;
  details?: string;
  hint?: string;
}

function logSupabaseError(context: string, error: SupabaseErrorLike | null | undefined): void {
  if (!error) return;
  console.error(`[Limenatoon Supabase] ${context}`, {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
  });
}

function logSupabaseReadWarn(context: string, error: SupabaseErrorLike | null | undefined): void {
  if (!error) return;
  console.warn(`[Limenatoon Supabase] ${context}`, {
    code: error.code ?? null,
    message: error.message ?? null,
    details: error.details ?? null,
    hint: error.hint ?? null,
  });
}

function formatSupabaseError(
  context: string,
  fallbackMessage: string,
  error: SupabaseErrorLike | null | undefined,
  readOnly = false
): string {
  if (!error) return fallbackMessage;
  if (readOnly) {
    logSupabaseReadWarn(context, error);
  } else {
    logSupabaseError(context, error);
  }
  const codePrefix = error.code ? `[${error.code}] ` : '';
  const mainMessage = error.message ? `${codePrefix}${error.message}` : codePrefix.trim();
  const extraParts = [
    error.details ? `Detail: ${error.details}` : '',
    error.hint ? `Petunjuk: ${error.hint}` : '',
  ].filter(Boolean);
  const fullDetail = [mainMessage, ...extraParts].filter(Boolean).join(' — ');
  return fullDetail ? `${fallbackMessage}: ${fullDetail}` : fallbackMessage;
}

async function getActiveAuthUserId(): Promise<{ userId?: string; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    return {
      error: formatSupabaseError('auth.getSession', 'Gagal memeriksa sesi login', error),
    };
  }
  let session = data.session;
  if (session?.expires_at && session.expires_at * 1000 <= Date.now() + 30_000) {
    const refreshed = await supabase.auth.refreshSession();
    if (!refreshed.error && refreshed.data.session) {
      session = refreshed.data.session;
    }
  }
  const uid = session?.user?.id;
  if (!uid || !session?.access_token) {
    return { error: 'Sesi login tidak aktif atau telah berakhir. Silakan masuk kembali.' };
  }
  return { userId: uid };
}

function normalizeLabel(raw: string): WorkLabel {
  return raw === 'Originals' ? 'Originals' : 'Karya Komunitas';
}

function normalizeReleaseDay(raw: string): ReleaseDay {
  return normalizeReleaseDayAlias(raw);
}

function normalizeStatus(raw: string): WorkStatus {
  if (raw === 'NEW' || raw === 'TAMAT') return raw;
  return 'UP';
}

function normalizeGenre(raw: string): string {
  return (OFFICIAL_GENRES as readonly string[]).includes(raw) ? raw : 'Drama / Slice of Life';
}

function parseChapterContent(rawContent: string[] | string | null | undefined): string[] {
  if (Array.isArray(rawContent)) {
    return rawContent.map((p) => String(p ?? ''));
  }
  if (typeof rawContent === 'string' && rawContent.trim()) {
    try {
      const parsed = JSON.parse(rawContent);
      if (Array.isArray(parsed)) {
        return parsed.map((p) => String(p ?? ''));
      }
    } catch {
      // Not JSON string; split by double newline or single newline
      return rawContent
        .split(/\r?\n\s*\r?\n/)
        .map((p) => p.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function mapChapterRow(row: Partial<ChapterRow>): Chapter {
  const paragraphs = parseChapterContent(row.content);
  const calculatedWords = paragraphs.reduce((acc, p) => acc + p.split(/\s+/).filter(Boolean).length, 0);
  const finalWordCount = typeof row.word_count === 'number' && row.word_count > 0 ? row.word_count : calculatedWords;
  const cleanedTitle = cleanChapterTitle(row.title);

  return {
    id: String(row.id ?? ''),
    chapterNumber: Number(row.chapter_number ?? 1),
    title: cleanedTitle || 'Tanpa Judul',
    releaseDate: String(row.release_date ?? ''),
    likes: Number(row.likes_count ?? 0),
    content: paragraphs,
    wordCount: finalWordCount,
    isDraft: row.status === 'draft',
  };
}

function mapNovelRow(row: Partial<NovelRow>, chapters: Chapter[]): Novel {
  const primaryGenre = normalizeGenre(String(row.genre ?? 'Drama / Slice of Life'));
  const label = normalizeLabel(String(row.label ?? 'Karya Komunitas'));
  const resolvedAuthor =
    (typeof row.author === 'string' && row.author.trim()) ||
    (typeof row.author_username === 'string' && row.author_username.trim()) ||
    'Penulis Limena';
  const rawCoverUrl = typeof row.cover_url === 'string' ? row.cover_url.trim() : undefined;
  const rawStatus = typeof row.status === 'string' ? row.status.trim() : undefined;

  return {
    id: String(row.id ?? ''),
    title: String(row.title ?? 'Tanpa Judul'),
    author: resolvedAuthor,
    authorId: row.author_id ?? undefined,
    authorUsername: row.author_username ?? undefined,
    synopsis: String(row.synopsis ?? ''),
    coverImage: row.cover_url || row.coverImage || row.cover_image || '',
    cover_url: rawCoverUrl,
    genre: primaryGenre,
    genres:
      Array.isArray(row.genres) && row.genres.length > 0
        ? row.genres.map(normalizeGenre)
        : [primaryGenre],
    label,
    releaseDay: normalizeReleaseDay(String(row.release_day ?? 'Sen')),
    status: normalizeStatus(String(row.status ?? 'UP')),
    rawStatus,
    likes: Number(row.likes_count ?? 0),
    views: Number(row.views_count ?? 0),
    rating: Number(row.rating ?? 5.0),
    isCommunity: label === 'Karya Komunitas',
    featuredInHero: Boolean(row.featured_in_hero),
    editorPick: Boolean(row.editor_pick),
    createdAt: row.created_at ? Date.parse(row.created_at) || Date.now() : Date.now(),
    chapters,
  };
}

/* ---------------- Pure Visibility Helper (Testable) ---------------- */
export function filterVisibleChapters(
  chapters: Chapter[],
  currentUser: Pick<SafeUser, 'id' | 'username' | 'role'> | null,
  novelAuthorId?: string,
  novelAuthorUsername?: string
): Chapter[] {
  const isAdmin = currentUser?.role === 'admin';
  const isOwner = Boolean(
    currentUser &&
      ((novelAuthorId && novelAuthorId === currentUser.id) ||
        (novelAuthorUsername && novelAuthorUsername === currentUser.username))
  );
  if (isAdmin || isOwner) return chapters;
  return chapters.filter((c) => !c.isDraft);
}

/* ---------------- Auth & Profiles ---------------- */
export async function fetchUserProfile(userId: string, email: string): Promise<SafeUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error) {
    logSupabaseReadWarn('fetchUserProfile', error);
    return null;
  }
  if (!data) return null;
  const row = data as Partial<ProfileRow>;
  return mapProfileToSafeUser({
    id: String(row.id ?? userId),
    email,
    fullName: String(row.full_name ?? email.split('@')[0] ?? 'Member'),
    username: String(row.username ?? email.split('@')[0] ?? 'member'),
    role: row.role === 'admin' ? 'admin' : 'member',
    saweriaUrl: row.saweria_url ?? null,
    createdAt: row.created_at,
  });
}

export async function updateUserSaweriaUrlOnline(
  rawUrl: string
): Promise<{ saweriaUrl?: string | null; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const validationError = validateSaweriaUrl(rawUrl);
  if (validationError) {
    return { error: validationError };
  }

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const normalizedUrl = normalizeSaweriaUrl(rawUrl);

  const { data, error } = await supabase
    .from('profiles')
    .update({ saweria_url: normalizedUrl })
    .eq('id', session.userId)
    .select('*')
    .maybeSingle();

  if (error) {
    return {
      error: formatSupabaseError(
        'updateUserSaweriaUrlOnline',
        'Gagal menyimpan Link Saweria',
        error
      ),
    };
  }

  const row = (data as Partial<ProfileRow> | null) ?? null;
  const savedUrl =
    typeof row?.saweria_url === 'string' && row.saweria_url.trim()
      ? row.saweria_url.trim()
      : normalizedUrl;

  return { saweriaUrl: savedUrl ?? null };
}

export async function fetchAuthorSaweriaUrlOnline(
  authorId?: string | null,
  authorUsername?: string | null
): Promise<string | null> {
  if (!supabase) return null;

  const cleanId = typeof authorId === 'string' ? authorId.trim() : '';
  const cleanUsername = typeof authorUsername === 'string' ? normalizeUsername(authorUsername) : '';
  if (!cleanId && !cleanUsername) return null;

  if (cleanId) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', cleanId)
      .maybeSingle();

    if (error) {
      logSupabaseReadWarn('fetchAuthorSaweriaUrlOnline.byId', error);
    } else if (data) {
      return getSafeSaweriaHref((data as Partial<ProfileRow>).saweria_url ?? null);
    }
  }

  if (cleanUsername) {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('username', cleanUsername)
      .maybeSingle();

    if (error) {
      logSupabaseReadWarn('fetchAuthorSaweriaUrlOnline.byUsername', error);
      return null;
    }
    if (data) {
      return getSafeSaweriaHref((data as Partial<ProfileRow>).saweria_url ?? null);
    }
  }

  return null;
}

async function ensureMemberProfileIfMissing(params: {
  id: string;
  email: string;
  fullName: string;
  username: string;
}): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.from('profiles').upsert(
    {
      id: params.id,
      full_name: params.fullName,
      username: params.username,
      role: 'member',
    },
    { onConflict: 'id', ignoreDuplicates: true }
  );
  if (error) {
    logSupabaseError('ensureMemberProfileIfMissing', error);
  }
}

export async function getActiveSessionUser(): Promise<SafeUser | null> {
  if (!supabase) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) {
    logSupabaseError('getActiveSessionUser', error);
    return null;
  }
  const user = data.session?.user;
  if (!user) return null;

  const profile = await fetchUserProfile(user.id, user.email ?? '');
  if (profile) return profile;

  const metaName = String(user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'Member');
  const metaUsername = normalizeUsername(
    String(user.user_metadata?.username ?? user.email?.split('@')[0] ?? 'member')
  );
  await ensureMemberProfileIfMissing({
    id: user.id,
    email: user.email ?? '',
    fullName: metaName,
    username: metaUsername,
  });
  return mapProfileToSafeUser({
    id: user.id,
    email: user.email ?? '',
    fullName: metaName,
    username: metaUsername,
    role: 'member',
    createdAt: user.created_at,
  });
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ user?: SafeUser; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });

  if (error || !data.user) {
    if (error) logSupabaseError('signInWithSupabase', error);
    return { error: 'Email atau password tidak sesuai.' };
  }

  const profile = await fetchUserProfile(data.user.id, data.user.email ?? email);
  if (profile) {
    return { user: profile };
  }

  const fallbackName = String(data.user.user_metadata?.full_name ?? email.split('@')[0]);
  const fallbackUsername = normalizeUsername(
    String(data.user.user_metadata?.username ?? email.split('@')[0])
  );
  await ensureMemberProfileIfMissing({
    id: data.user.id,
    email: data.user.email ?? email,
    fullName: fallbackName,
    username: fallbackUsername,
  });

  return {
    user: mapProfileToSafeUser({
      id: data.user.id,
      email: data.user.email ?? email,
      fullName: fallbackName,
      username: fallbackUsername,
      role: 'member',
      createdAt: data.user.created_at,
    }),
  };
}

export async function signUpMemberWithSupabase(params: {
  fullName: string;
  username: string;
  email: string;
  password: string;
}): Promise<{ user?: SafeUser; error?: string; needsEmailVerification?: boolean }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const cleanEmail = params.email.trim().toLowerCase();
  const cleanUsername = normalizeUsername(params.username);
  const cleanFullName = params.fullName.trim();

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        full_name: cleanFullName,
        username: cleanUsername,
      },
    },
  });

  if (error) {
    logSupabaseError('signUpMemberWithSupabase', error);
    const msg = error.message.toLowerCase();
    if (msg.includes('already') || msg.includes('registered')) {
      return { error: 'Email sudah terdaftar.' };
    }
    return {
      error: formatSupabaseError(
        'signUpMemberWithSupabase',
        'Gagal mendaftar akun',
        error
      ),
    };
  }

  if (!data.user) {
    return { error: 'Pendaftaran belum berhasil. Silakan coba lagi.' };
  }

  // Upsert profile with role 'member' explicitly when session exists
  if (data.session) {
    const { error: profileError } = await supabase.from('profiles').upsert(
      {
        id: data.user.id,
        full_name: cleanFullName,
        username: cleanUsername,
        role: 'member',
      },
      { onConflict: 'id' }
    );

    if (profileError) {
      logSupabaseError('signUpMemberWithSupabase.profiles', profileError);
      if (profileError.message.toLowerCase().includes('username')) {
        return { error: 'Username sudah digunakan.' };
      }
    }

    const profile = await fetchUserProfile(data.user.id, cleanEmail);
    return {
      user:
        profile ??
        mapProfileToSafeUser({
          id: data.user.id,
          email: cleanEmail,
          fullName: cleanFullName,
          username: cleanUsername,
          role: 'member',
        }),
    };
  }

  return {
    needsEmailVerification: true,
    error: 'Akun berhasil dibuat. Periksa email Anda untuk konfirmasi sebelum masuk.',
  };
}

export async function upgradeAccountToAdminWithRpc(
  secretCode: string
): Promise<{ success: boolean; error?: string }> {
  if (!supabase) return { success: false, error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const trimmed = secretCode.trim();
  if (!trimmed) {
    return { success: false, error: ADMIN_CODE_ERROR_MESSAGE };
  }

  const { data, error } = await supabase.rpc('upgrade_to_admin', {
    secret_code: trimmed,
  });

  if (error) {
    logSupabaseError('upgradeAccountToAdminWithRpc', error);
    return { success: false, error: ADMIN_CODE_ERROR_MESSAGE };
  }

  if (data !== true) {
    return { success: false, error: ADMIN_CODE_ERROR_MESSAGE };
  }

  return { success: true };
}

export async function signOutFromSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

/* ---------------- Novels & Chapters ---------------- */
export async function fetchAllOnlineNovels(): Promise<{
  novels: Novel[];
  error?: string;
  debugInfo: CatalogDebugInfo;
}> {
  if (!supabase) {
    return {
      novels: [],
      error:
        'Supabase client belum terkonfigurasi. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY tersedia di environment build.',
      debugInfo: {
        rawNovelsCount: 0,
        rawChaptersCount: 0,
        mappedNovelsCount: 0,
        supabaseConfigured: isSupabaseConfigured,
        supabaseUrlHost,
      },
    };
  }

  let [novelsRes, chaptersRes] = await Promise.all([
    supabase.from('novels').select('*').order('created_at', { ascending: false }),
    supabase.from('chapters').select('*').order('chapter_number', { ascending: true }),
  ]);

  if (novelsRes.error?.code === '42703') {
    novelsRes = await supabase.from('novels').select('*');
  }
  if (chaptersRes.error?.code === '42703') {
    chaptersRes = await supabase.from('chapters').select('*');
  }

  const rawNovelsRows = Array.isArray(novelsRes.data)
    ? (novelsRes.data as Partial<NovelRow>[])
    : [];
  const rawChaptersRows = Array.isArray(chaptersRes.data)
    ? (chaptersRes.data as Partial<ChapterRow>[])
    : [];

  if (novelsRes.error) {
    const novelsError = formatSupabaseError(
      'fetchAllOnlineNovels.novels',
      'Gagal memuat katalog novel dari Supabase',
      novelsRes.error,
      false
    );
    return {
      novels: [],
      error: novelsError,
      debugInfo: {
        rawNovelsCount: rawNovelsRows.length,
        rawChaptersCount: rawChaptersRows.length,
        mappedNovelsCount: 0,
        supabaseConfigured: true,
        supabaseUrlHost,
        novelsError,
      },
    };
  }

  let chaptersError: string | undefined;
  const chaptersByNovel = new Map<string, Chapter[]>();

  if (chaptersRes.error) {
    chaptersError = formatSupabaseError(
      'fetchAllOnlineNovels.chapters',
      'Gagal memuat daftar bab dari Supabase (daftar novel tetap ditampilkan)',
      chaptersRes.error,
      false
    );
  } else {
    rawChaptersRows.forEach((row) => {
      if (!row.novel_id) return;
      const existing = chaptersByNovel.get(row.novel_id) ?? [];
      existing.push(mapChapterRow(row));
      chaptersByNovel.set(row.novel_id, existing);
    });
    chaptersByNovel.forEach((list) => list.sort((a, b) => a.chapterNumber - b.chapterNumber));
  }

  const novels = rawNovelsRows
    .filter((row) => Boolean(row.id))
    .map((row) => mapNovelRow(row, chaptersByNovel.get(String(row.id)) ?? []));

  const debugInfo: CatalogDebugInfo = {
    rawNovelsCount: rawNovelsRows.length,
    rawChaptersCount: rawChaptersRows.length,
    mappedNovelsCount: novels.length,
    supabaseConfigured: true,
    supabaseUrlHost,
    chaptersError,
  };

  if (rawNovelsRows.length === 0) {
    return {
      novels: [],
      error:
        'Query tabel novels berhasil tetapi mengembalikan 0 baris untuk pengunjung anonim (kemungkinan RLS memblokir SELECT publik atau tabel novels masih kosong).',
      debugInfo,
    };
  }

  return {
    novels,
    error: chaptersError,
    debugInfo,
  };
}

export async function uploadCoverImageOnline(
  file: File
): Promise<{ publicUrl?: string; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const fileExt = file.name.split('.').pop() || 'jpg';
  const fileName = `cover_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${fileExt}`;
  const filePath = `covers/${fileName}`;

  const { error: uploadError } = await supabase.storage.from('covers').upload(filePath, file, {
    upsert: true,
  });

  if (uploadError) {
    return {
      error: formatSupabaseError('uploadCoverImageOnline', 'Gagal mengunggah cover ke bucket covers', uploadError),
    };
  }

  const { data: publicUrlData } = supabase.storage.from('covers').getPublicUrl(filePath);
  return { publicUrl: publicUrlData.publicUrl };
}

export async function approveDraftNovelOnline(novelId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  // 1. Update novel status to ongoing
  const { error: novelError } = await supabase
    .from('novels')
    .update({ status: 'ongoing' })
    .eq('id', novelId);

  if (novelError) {
    return {
      error: formatSupabaseError('approveDraftNovelOnline.novel', 'Gagal menyetujui novel', novelError),
    };
  }

  // 2. Publish all chapters for this novel
  const { error: chaptersError } = await supabase
    .from('chapters')
    .update({ status: 'published' })
    .eq('novel_id', novelId);

  if (chaptersError) {
    return {
      error: formatSupabaseError('approveDraftNovelOnline.chapters', 'Gagal mempublikasikan bab novel', chaptersError),
    };
  }

  return {};
}

export async function rejectDraftNovelOnline(novelId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const { error } = await supabase
    .from('novels')
    .update({ status: 'rejected' })
    .eq('id', novelId);

  if (error) {
    return {
      error: formatSupabaseError('rejectDraftNovelOnline', 'Gagal menolak/menghapus draft novel', error),
    };
  }

  return {};
}

function isReleaseDayCheckError(error: SupabaseErrorLike | null | undefined): boolean {
  if (!error || error.code !== '23514') return false;
  const hay = `${error.message ?? ''} ${error.details ?? ''}`.toLowerCase();
  return hay.includes('release_day');
}

function buildNovelDbPayload(novel: Novel, authorId: string, dbReleaseDay?: string) {
  const safeLabel: WorkLabel = novel.label === 'Originals' ? 'Originals' : 'Karya Komunitas';
  const cleanGenre = normalizeGenre(novel.genre);
  const canonicalDay = normalizeReleaseDay(novel.releaseDay);
  return {
    id: novel.id,
    title: novel.title.trim(),
    author: novel.author.trim(),
    author_id: authorId,
    author_username: novel.authorUsername ?? null,
    synopsis: novel.synopsis.trim(),
    cover_image: novel.coverImage ?? '',
    genre: cleanGenre,
    genres: [cleanGenre],
    label: safeLabel,
    release_day: dbReleaseDay ?? canonicalDay,
    status: novel.status,
    likes_count: novel.likes,
    views_count: novel.views,
    rating: novel.rating,
    featured_in_hero: Boolean(novel.featuredInHero),
    editor_pick: Boolean(novel.editorPick),
  };
}

async function insertNovelWithReleaseDayFallback(
  novel: Novel,
  authorId: string
): Promise<{ error: SupabaseErrorLike | null }> {
  if (!supabase) return { error: { message: SUPABASE_NOT_CONFIGURED_MESSAGE } };
  const candidates = toDbReleaseDayCandidates(novel.releaseDay);
  let lastError: SupabaseErrorLike | null = null;

  for (const candidateDay of candidates) {
    const payload = buildNovelDbPayload(novel, authorId, candidateDay);
    const { error } = await supabase.from('novels').insert(payload);
    if (!error) return { error: null };
    lastError = error;
    if (!isReleaseDayCheckError(error)) {
      return { error };
    }
  }
  return { error: lastError };
}

export async function insertNovelOnline(
  novel: Novel
): Promise<{ novel?: Novel; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  if (!isValidReleaseDay(String(novel.releaseDay))) {
    return {
      error: `Nilai jadwal rilis "${novel.releaseDay}" tidak valid. Gunakan Sen–Min atau Tamat.`,
    };
  }

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const canonicalDay = normalizeReleaseDay(novel.releaseDay);
  const normalizedNovel: Novel = {
    ...novel,
    releaseDay: canonicalDay,
    authorId: session.userId,
  };

  const { error } = await insertNovelWithReleaseDayFallback(normalizedNovel, session.userId);

  if (error?.code === '23505') {
    const uniqueNovel: Novel = {
      ...normalizedNovel,
      id: `${normalizedNovel.id}-${Math.random().toString(36).slice(2, 6)}`,
    };
    const retryRes = await insertNovelWithReleaseDayFallback(uniqueNovel, session.userId);
    if (retryRes.error) {
      return {
        error: formatSupabaseError(
          'insertNovelOnline.retry',
          'Gagal menyimpan novel ke server',
          retryRes.error
        ),
      };
    }
    return { novel: uniqueNovel };
  }

  if (error?.code === '22P02' && typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    const uuidNovel: Novel = {
      ...normalizedNovel,
      id: crypto.randomUUID(),
    };
    const retryRes = await insertNovelWithReleaseDayFallback(uuidNovel, session.userId);
    if (retryRes.error) {
      return {
        error: formatSupabaseError(
          'insertNovelOnline.uuidFallback',
          'Gagal menyimpan novel ke server',
          retryRes.error
        ),
      };
    }
    return { novel: uuidNovel };
  }

  if (error) {
    return {
      error: formatSupabaseError('insertNovelOnline', 'Gagal menyimpan novel ke server', error),
    };
  }

  return { novel: normalizedNovel };
}

export async function upsertNovelOnline(novel: Novel): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  if (!isValidReleaseDay(String(novel.releaseDay))) {
    return {
      error: `Nilai jadwal rilis "${novel.releaseDay}" tidak valid. Gunakan Sen–Min atau Tamat.`,
    };
  }

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const candidates = toDbReleaseDayCandidates(novel.releaseDay);
  let lastError: SupabaseErrorLike | null = null;
  for (const candidateDay of candidates) {
    const payload = buildNovelDbPayload(novel, novel.authorId || session.userId, candidateDay);
    const { error } = await supabase.from('novels').upsert(payload, { onConflict: 'id' });
    if (!error) return {};
    lastError = error;
    if (!isReleaseDayCheckError(error)) break;
  }

  return {
    error: formatSupabaseError('upsertNovelOnline', 'Gagal menyimpan novel ke server', lastError),
  };
}

export async function updateNovelOnline(
  novelId: string,
  patch: Partial<Novel>
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title.trim();
  if (patch.synopsis !== undefined) dbPatch.synopsis = patch.synopsis.trim();
  if (patch.genre !== undefined) {
    const cleanGenre = normalizeGenre(patch.genre);
    dbPatch.genre = cleanGenre;
    dbPatch.genres = [cleanGenre];
  }
  if (patch.releaseDay !== undefined) {
    if (!isValidReleaseDay(String(patch.releaseDay))) {
      return {
        error: `Nilai jadwal rilis "${patch.releaseDay}" tidak valid. Gunakan Sen–Min atau Tamat.`,
      };
    }
    dbPatch.release_day = normalizeReleaseDay(patch.releaseDay);
  }
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.label !== undefined) {
    dbPatch.label = patch.label === 'Originals' ? 'Originals' : 'Karya Komunitas';
  }
  if (patch.featuredInHero !== undefined) dbPatch.featured_in_hero = patch.featuredInHero;
  if (patch.editorPick !== undefined) dbPatch.editor_pick = patch.editorPick;

  const dayCandidates =
    patch.releaseDay !== undefined ? toDbReleaseDayCandidates(patch.releaseDay) : [undefined];
  let lastError: SupabaseErrorLike | null = null;
  let updatedRow: { id: string } | null = null;

  for (const candidateDay of dayCandidates) {
    const payload =
      candidateDay !== undefined ? { ...dbPatch, release_day: candidateDay } : dbPatch;
    const { data, error } = await supabase
      .from('novels')
      .update(payload)
      .eq('id', novelId)
      .select('id')
      .maybeSingle();

    if (!error) {
      updatedRow = data as { id: string } | null;
      lastError = null;
      break;
    }
    lastError = error;
    if (!isReleaseDayCheckError(error)) break;
  }

  if (lastError) {
    return {
      error: formatSupabaseError('updateNovelOnline', 'Gagal memperbarui informasi novel', lastError),
    };
  }
  if (!updatedRow) {
    return {
      error:
        'Perubahan novel tidak tersimpan. Pastikan akun Anda memiliki izin penulis/admin atas karya ini.',
    };
  }
  return {};
}

export async function deleteNovelOnline(novelId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }
  const { data, error } = await supabase
    .from('novels')
    .delete()
    .eq('id', novelId)
    .select('id')
    .maybeSingle();
  if (error) {
    return {
      error: formatSupabaseError('deleteNovelOnline', 'Gagal menghapus novel', error),
    };
  }
  if (!data) {
    return {
      error: 'Novel tidak terhapus. Pastikan Anda memiliki izin penulis/admin untuk menghapusnya.',
    };
  }
  return {};
}

export async function insertChapterOnline(
  novelId: string,
  chapter: Chapter,
  authorId?: string
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const chapterPayload = {
    id: chapter.id,
    novel_id: novelId,
    chapter_number: chapter.chapterNumber,
    title: chapter.title.trim(),
    content: chapter.content,
    status: chapter.isDraft ? 'draft' : 'published',
    release_date: chapter.releaseDate,
    likes_count: chapter.likes,
    author_id: authorId || session.userId,
  };

  const { error } = await supabase.from('chapters').insert(chapterPayload);

  if (error?.code === '22P02' && typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    const retryRes = await supabase.from('chapters').insert({
      ...chapterPayload,
      id: crypto.randomUUID(),
    });
    if (retryRes.error) {
      return {
        error: formatSupabaseError(
          'insertChapterOnline.uuidFallback',
          'Gagal menyimpan bab ke server',
          retryRes.error
        ),
      };
    }
    return {};
  }

  if (error) {
    return {
      error: formatSupabaseError('insertChapterOnline', 'Gagal menyimpan bab ke server', error),
    };
  }
  return {};
}

export async function updateChapterStatusOnline(
  chapterId: string,
  isDraft: boolean
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }
  const { data, error } = await supabase
    .from('chapters')
    .update({ status: isDraft ? 'draft' : 'published' })
    .eq('id', chapterId)
    .select('id')
    .maybeSingle();

  if (error) {
    return {
      error: formatSupabaseError('updateChapterStatusOnline', 'Gagal mengubah status bab', error),
    };
  }
  if (!data) {
    return {
      error: 'Status bab tidak berubah. Pastikan Anda memiliki izin penulis/admin atas bab ini.',
    };
  }
  return {};
}

export async function deleteChapterOnline(chapterId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }
  const { data, error } = await supabase
    .from('chapters')
    .delete()
    .eq('id', chapterId)
    .select('id')
    .maybeSingle();
  if (error) {
    return {
      error: formatSupabaseError('deleteChapterOnline', 'Gagal menghapus bab', error),
    };
  }
  if (!data) {
    return {
      error: 'Bab tidak terhapus. Pastikan Anda memiliki izin penulis/admin atas bab ini.',
    };
  }
  return {};
}

/* ---------------- Reading History ---------------- */
export async function fetchReadingHistoryOnline(
  userId: string
): Promise<{ items: OnlineReadingHistoryItem[]; error?: string }> {
  if (!supabase) return { items: [] };
  let res = await supabase
    .from('reading_history')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(30);

  if (res.error?.code === '42703') {
    res = await supabase.from('reading_history').select('*').eq('user_id', userId).limit(30);
  }

  if (res.error) {
    return {
      items: [],
      error: formatSupabaseError(
        'fetchReadingHistoryOnline',
        'Gagal memuat riwayat baca',
        res.error,
        false
      ),
    };
  }
  if (!res.data) return { items: [] };

  const items = (res.data as Partial<ReadingHistoryRow>[])
    .filter((row) => Boolean(row.novel_id))
    .map((row) => ({
      novelId: String(row.novel_id ?? ''),
      chapterId: String(row.chapter_id ?? ''),
      chapterNumber: Number(row.chapter_number ?? 1),
      chapterTitle: cleanChapterTitle(row.chapter_title) || String(row.chapter_title ?? ''),
      updatedAt: row.updated_at ? Date.parse(row.updated_at) || Date.now() : Date.now(),
    }));
  return { items };
}

export async function upsertReadingHistoryOnline(
  userId: string,
  item: Omit<OnlineReadingHistoryItem, 'updatedAt'>
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }
  const effectiveUserId = session.userId || userId;
  const { error } = await supabase.from('reading_history').upsert(
    {
      user_id: effectiveUserId,
      novel_id: item.novelId,
      chapter_id: item.chapterId,
      chapter_number: item.chapterNumber,
      chapter_title: item.chapterTitle,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,novel_id' }
  );

  if (error) {
    return {
      error: formatSupabaseError(
        'upsertReadingHistoryOnline',
        'Gagal menyimpan riwayat baca',
        error
      ),
    };
  }
  return {};
}

/* ---------------- Likes (Novels & Chapters) ---------------- */
export async function getLikeStatusAndCountOnline(
  targetType: 'novel' | 'chapter',
  targetId: string,
  userId?: string | null
): Promise<{ liked: boolean; count: number; error?: string }> {
  if (!supabase) return { liked: false, count: 0 };

  const [countRes, userLikeRes] = await Promise.all([
    supabase
      .from('likes')
      .select('user_id', { count: 'exact' })
      .eq('target_type', targetType)
      .eq('target_id', targetId)
      .limit(0),
    userId
      ? supabase
          .from('likes')
          .select('user_id')
          .eq('target_type', targetType)
          .eq('target_id', targetId)
          .eq('user_id', userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (countRes.error) {
    logSupabaseReadWarn('getLikeStatusAndCountOnline.count', countRes.error);
  }
  if (userLikeRes.error) {
    logSupabaseReadWarn('getLikeStatusAndCountOnline.user', userLikeRes.error);
  }

  return {
    liked: Boolean(userLikeRes.data),
    count: countRes.count ?? 0,
    error: countRes.error
      ? formatSupabaseError(
          'getLikeStatusAndCountOnline',
          'Gagal memuat data suka',
          countRes.error,
          true
        )
      : undefined,
  };
}

export async function toggleLikeOnline(
  targetType: 'novel' | 'chapter',
  targetId: string,
  userId: string
): Promise<{ liked: boolean; count: number; error?: string }> {
  if (!supabase) return { liked: false, count: 0, error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { liked: false, count: 0, error: session.error };
  }
  const effectiveUserId = session.userId || userId;

  const { data: existing, error: lookupError } = await supabase
    .from('likes')
    .select('user_id')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('user_id', effectiveUserId)
    .maybeSingle();

  if (lookupError) {
    return {
      liked: false,
      count: 0,
      error: formatSupabaseError('toggleLikeOnline.lookup', 'Gagal memeriksa status suka', lookupError),
    };
  }

  if (existing) {
    const { error: deleteError } = await supabase
      .from('likes')
      .delete()
      .eq('user_id', effectiveUserId)
      .eq('target_type', targetType)
      .eq('target_id', targetId);
    if (deleteError) {
      return {
        liked: true,
        count: 0,
        error: formatSupabaseError('toggleLikeOnline.delete', 'Gagal membatalkan suka', deleteError),
      };
    }
  } else {
    const { error: insertError } = await supabase.from('likes').insert({
      user_id: effectiveUserId,
      target_type: targetType,
      target_id: targetId,
    });
    if (insertError) {
      return {
        liked: false,
        count: 0,
        error: formatSupabaseError('toggleLikeOnline.insert', 'Gagal menyukai karya', insertError),
      };
    }
  }

  return getLikeStatusAndCountOnline(targetType, targetId, effectiveUserId);
}

/* ---------------- Follows ---------------- */
export async function getFollowStatusAndCountOnline(
  authorKey: string,
  userId?: string | null
): Promise<{ following: boolean; count: number; error?: string }> {
  if (!supabase) return { following: false, count: 0 };

  const [countRes, userFollowRes] = await Promise.all([
    supabase
      .from('follows')
      .select('follower_id', { count: 'exact' })
      .eq('author_key', authorKey)
      .limit(0),
    userId
      ? supabase
          .from('follows')
          .select('follower_id')
          .eq('author_key', authorKey)
          .eq('follower_id', userId)
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (countRes.error) {
    logSupabaseReadWarn('getFollowStatusAndCountOnline.count', countRes.error);
  }
  if (userFollowRes.error) {
    logSupabaseReadWarn('getFollowStatusAndCountOnline.user', userFollowRes.error);
  }

  return {
    following: Boolean(userFollowRes.data),
    count: countRes.count ?? 0,
    error: countRes.error
      ? formatSupabaseError(
          'getFollowStatusAndCountOnline',
          'Gagal memuat pengikut',
          countRes.error,
          true
        )
      : undefined,
  };
}

export async function toggleFollowOnline(
  authorKey: string,
  userId: string
): Promise<{ following: boolean; count: number; error?: string }> {
  if (!supabase) return { following: false, count: 0, error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { following: false, count: 0, error: session.error };
  }
  const effectiveUserId = session.userId || userId;

  const { data: existing, error: lookupError } = await supabase
    .from('follows')
    .select('follower_id')
    .eq('author_key', authorKey)
    .eq('follower_id', effectiveUserId)
    .maybeSingle();

  if (lookupError) {
    return {
      following: false,
      count: 0,
      error: formatSupabaseError(
        'toggleFollowOnline.lookup',
        'Gagal memeriksa status ikuti penulis',
        lookupError
      ),
    };
  }

  if (existing) {
    const { error: deleteError } = await supabase
      .from('follows')
      .delete()
      .eq('follower_id', effectiveUserId)
      .eq('author_key', authorKey);
    if (deleteError) {
      return {
        following: true,
        count: 0,
        error: formatSupabaseError(
          'toggleFollowOnline.delete',
          'Gagal berhenti mengikuti penulis',
          deleteError
        ),
      };
    }
  } else {
    const { error: insertError } = await supabase.from('follows').insert({
      follower_id: effectiveUserId,
      author_key: authorKey,
    });
    if (insertError) {
      return {
        following: false,
        count: 0,
        error: formatSupabaseError('toggleFollowOnline.insert', 'Gagal mengikuti penulis', insertError),
      };
    }
  }

  return getFollowStatusAndCountOnline(authorKey, effectiveUserId);
}

export async function getAuthorTotalFollowersOnline(user: SafeUser): Promise<number> {
  if (!supabase) return 0;
  const keys = Array.from(new Set([user.username, user.fullName].filter(Boolean)));
  if (keys.length === 0) return 0;

  const { count, error } = await supabase
    .from('follows')
    .select('follower_id', { count: 'exact' })
    .in('author_key', keys)
    .limit(0);

  if (error) {
    logSupabaseReadWarn('getAuthorTotalFollowersOnline', error);
    return 0;
  }

  return count ?? 0;
}

/* ---------------- Comments ---------------- */
export async function fetchChapterCommentsOnline(
  chapterId: string
): Promise<OnlineChapterComment[]> {
  if (!supabase) return [];
  let res = await supabase
    .from('comments')
    .select('*')
    .eq('chapter_id', chapterId)
    .order('created_at', { ascending: false });

  if (res.error?.code === '42703') {
    res = await supabase.from('comments').select('*').eq('chapter_id', chapterId);
  }

  if (res.error) {
    logSupabaseReadWarn('fetchChapterCommentsOnline', res.error);
    return [];
  }
  if (!res.data) return [];

  return (res.data as (Partial<CommentRow> & { text?: string })[])
    .filter((row) => Boolean(row.id))
    .map((row) => ({
      id: String(row.id ?? ''),
      novelId: String(row.novel_id ?? ''),
      chapterId: String(row.chapter_id ?? chapterId),
      userId: String(row.user_id ?? ''),
      authorName: String(row.author_name ?? 'Pembaca Limena'),
      authorUsername: String(row.author_username ?? ''),
      authorRole: row.author_role === 'admin' ? 'admin' : 'member',
      text: String(row.content ?? row.text ?? ''),
      createdAt: row.created_at ? Date.parse(row.created_at) || Date.now() : Date.now(),
    }));
}

export async function addChapterCommentOnline(params: {
  novelId: string;
  chapterId: string;
  user: SafeUser;
  text: string;
}): Promise<{ comment?: OnlineChapterComment; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const session = await getActiveAuthUserId();
  if (!session.userId) {
    return { error: session.error };
  }

  const cleanText = params.text.trim();
  if (cleanText.length < 2) {
    return { error: 'Tulis minimal 2 karakter untuk komentar.' };
  }

  const { data, error } = await supabase
    .from('comments')
    .insert({
      novel_id: params.novelId,
      chapter_id: params.chapterId,
      user_id: session.userId,
      author_name: params.user.fullName,
      author_username: params.user.username,
      author_role: params.user.role,
      content: cleanText,
    })
    .select('*')
    .single();

  if (error || !data) {
    return {
      error: formatSupabaseError('addChapterCommentOnline', 'Gagal mengirim komentar', error),
    };
  }

  const row = data as Partial<CommentRow>;
  return {
    comment: {
      id: String(row.id ?? ''),
      novelId: String(row.novel_id ?? params.novelId),
      chapterId: String(row.chapter_id ?? params.chapterId),
      userId: String(row.user_id ?? params.user.id),
      authorName: String(row.author_name ?? params.user.fullName),
      authorUsername: String(row.author_username ?? params.user.username),
      authorRole: row.author_role === 'admin' ? 'admin' : 'member',
      text: String(row.content ?? cleanText),
      createdAt: row.created_at ? Date.parse(row.created_at) || Date.now() : Date.now(),
    },
  };
}

/* ---------------- Submissions ---------------- */
export async function saveSubmissionOnline(
  input: StorySubmissionInput,
  userId?: string | null
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const { error } = await supabase.from('submissions').insert({
    user_id: userId ?? null,
    author_name: input.authorName.trim(),
    title: input.title.trim(),
    genre: input.genre.trim(),
    purpose: input.purpose.trim(),
    synopsis: input.synopsis.trim(),
    contact: input.contact.trim(),
  });

  if (error) {
    return {
      error: formatSupabaseError('saveSubmissionOnline', 'Gagal menyimpan pengajuan naskah', error),
    };
  }
  return {};
}
