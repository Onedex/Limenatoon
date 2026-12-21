import type { Novel, Chapter, ReleaseDay, WorkLabel, WorkStatus } from '../data/novels';
import { OFFICIAL_GENRES } from '../data/novels';
import type { SafeUser } from '../utils/auth';
import { ADMIN_CODE_ERROR_MESSAGE, mapProfileToSafeUser, normalizeUsername } from '../utils/auth';
import type { StorySubmissionInput } from '../utils/filtering';
import { supabase, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';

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
  created_at: string;
}

interface NovelRow {
  id: string;
  title: string;
  author: string;
  author_id: string | null;
  author_username: string | null;
  synopsis: string;
  cover_image: string;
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
  content: string[] | null;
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

function normalizeLabel(raw: string): WorkLabel {
  return raw === 'Originals' ? 'Originals' : 'Karya Komunitas';
}

function normalizeReleaseDay(raw: string): ReleaseDay {
  const allowed: ReleaseDay[] = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min', 'Tamat'];
  return allowed.includes(raw as ReleaseDay) ? (raw as ReleaseDay) : 'Sen';
}

function normalizeStatus(raw: string): WorkStatus {
  if (raw === 'NEW' || raw === 'TAMAT') return raw;
  return 'UP';
}

function normalizeGenre(raw: string): string {
  return (OFFICIAL_GENRES as readonly string[]).includes(raw) ? raw : 'Drama / Slice of Life';
}

function mapChapterRow(row: ChapterRow): Chapter {
  return {
    id: row.id,
    chapterNumber: row.chapter_number,
    title: row.title,
    releaseDate: row.release_date,
    likes: row.likes_count ?? 0,
    content: Array.isArray(row.content) ? row.content : [],
    isDraft: row.status === 'draft',
  };
}

function mapNovelRow(row: NovelRow, chapters: Chapter[]): Novel {
  const primaryGenre = normalizeGenre(row.genre);
  const label = normalizeLabel(row.label);
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    authorId: row.author_id ?? undefined,
    authorUsername: row.author_username ?? undefined,
    synopsis: row.synopsis,
    coverImage: row.cover_image ?? '',
    genre: primaryGenre,
    genres:
      Array.isArray(row.genres) && row.genres.length > 0
        ? row.genres.map(normalizeGenre)
        : [primaryGenre],
    label,
    releaseDay: normalizeReleaseDay(row.release_day),
    status: normalizeStatus(row.status),
    likes: row.likes_count ?? 0,
    views: row.views_count ?? 0,
    rating: Number(row.rating ?? 5.0),
    isCommunity: label === 'Karya Komunitas',
    featuredInHero: Boolean(row.featured_in_hero),
    editorPick: Boolean(row.editor_pick),
    createdAt: Date.parse(row.created_at) || Date.now(),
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
    .select('id, full_name, username, role, created_at')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;
  const row = data as ProfileRow;
  return mapProfileToSafeUser({
    id: row.id,
    email,
    fullName: row.full_name,
    username: row.username,
    role: row.role,
    createdAt: row.created_at,
  });
}

export async function getActiveSessionUser(): Promise<SafeUser | null> {
  if (!supabase) return null;
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) return null;

  const profile = await fetchUserProfile(user.id, user.email ?? '');
  if (profile) return profile;

  const metaName = String(user.user_metadata?.full_name ?? user.email?.split('@')[0] ?? 'Member');
  const metaUsername = normalizeUsername(
    String(user.user_metadata?.username ?? user.email?.split('@')[0] ?? 'member')
  );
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
    return { error: 'Email atau password tidak sesuai.' };
  }

  const profile = await fetchUserProfile(data.user.id, data.user.email ?? email);
  return {
    user:
      profile ??
      mapProfileToSafeUser({
        id: data.user.id,
        email: data.user.email ?? email,
        fullName: String(data.user.user_metadata?.full_name ?? email.split('@')[0]),
        username: normalizeUsername(
          String(data.user.user_metadata?.username ?? email.split('@')[0])
        ),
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
    const msg = error.message.toLowerCase();
    if (msg.includes('already') || msg.includes('registered')) {
      return { error: 'Email sudah terdaftar.' };
    }
    return { error: 'Gagal mendaftar akun. Periksa kembali data Anda.' };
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

    if (profileError && profileError.message.toLowerCase().includes('username')) {
      return { error: 'Username sudah digunakan.' };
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

  if (error || data !== true) {
    return { success: false, error: ADMIN_CODE_ERROR_MESSAGE };
  }

  return { success: true };
}

export async function signOutFromSupabase(): Promise<void> {
  if (!supabase) return;
  await supabase.auth.signOut();
}

/* ---------------- Novels & Chapters ---------------- */
export async function fetchAllOnlineNovels(): Promise<{ novels: Novel[]; error?: string }> {
  if (!supabase) return { novels: [] };

  const [novelsRes, chaptersRes] = await Promise.all([
    supabase.from('novels').select('*').order('created_at', { ascending: false }),
    supabase.from('chapters').select('*').order('chapter_number', { ascending: true }),
  ]);

  if (novelsRes.error) {
    return { novels: [], error: 'Gagal memuat katalog novel dari Supabase.' };
  }

  const chaptersByNovel = new Map<string, Chapter[]>();
  if (!chaptersRes.error && Array.isArray(chaptersRes.data)) {
    (chaptersRes.data as ChapterRow[]).forEach((row) => {
      const existing = chaptersByNovel.get(row.novel_id) ?? [];
      existing.push(mapChapterRow(row));
      chaptersByNovel.set(row.novel_id, existing);
    });
  }

  const novels = ((novelsRes.data ?? []) as NovelRow[]).map((row) =>
    mapNovelRow(row, chaptersByNovel.get(row.id) ?? [])
  );

  return { novels };
}

export async function upsertNovelOnline(novel: Novel): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const safeLabel: WorkLabel = novel.label === 'Originals' ? 'Originals' : 'Karya Komunitas';

  const { error } = await supabase.from('novels').upsert({
    id: novel.id,
    title: novel.title.trim(),
    author: novel.author.trim(),
    author_id: novel.authorId ?? null,
    author_username: novel.authorUsername ?? null,
    synopsis: novel.synopsis.trim(),
    cover_image: novel.coverImage ?? '',
    genre: normalizeGenre(novel.genre),
    genres: [normalizeGenre(novel.genre)],
    label: safeLabel,
    release_day: novel.releaseDay,
    status: novel.status,
    likes_count: novel.likes,
    views_count: novel.views,
    rating: novel.rating,
    featured_in_hero: Boolean(novel.featuredInHero),
    editor_pick: Boolean(novel.editorPick),
  });

  if (error) {
    return { error: 'Gagal menyimpan novel ke server. Pastikan hak akses akun sesuai.' };
  }
  return {};
}

export async function updateNovelOnline(
  novelId: string,
  patch: Partial<Novel>
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const dbPatch: Record<string, unknown> = {};
  if (patch.title !== undefined) dbPatch.title = patch.title.trim();
  if (patch.synopsis !== undefined) dbPatch.synopsis = patch.synopsis.trim();
  if (patch.genre !== undefined) {
    const cleanGenre = normalizeGenre(patch.genre);
    dbPatch.genre = cleanGenre;
    dbPatch.genres = [cleanGenre];
  }
  if (patch.releaseDay !== undefined) dbPatch.release_day = patch.releaseDay;
  if (patch.status !== undefined) dbPatch.status = patch.status;
  if (patch.label !== undefined) {
    dbPatch.label = patch.label === 'Originals' ? 'Originals' : 'Karya Komunitas';
  }
  if (patch.featuredInHero !== undefined) dbPatch.featured_in_hero = patch.featuredInHero;
  if (patch.editorPick !== undefined) dbPatch.editor_pick = patch.editorPick;

  const { error } = await supabase.from('novels').update(dbPatch).eq('id', novelId);
  if (error) {
    return { error: 'Gagal memperbarui informasi novel.' };
  }
  return {};
}

export async function deleteNovelOnline(novelId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const { error } = await supabase.from('novels').delete().eq('id', novelId);
  if (error) {
    return { error: 'Gagal menghapus novel.' };
  }
  return {};
}

export async function insertChapterOnline(
  novelId: string,
  chapter: Chapter,
  authorId?: string
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const { error } = await supabase.from('chapters').insert({
    id: chapter.id,
    novel_id: novelId,
    chapter_number: chapter.chapterNumber,
    title: chapter.title.trim(),
    content: chapter.content,
    status: chapter.isDraft ? 'draft' : 'published',
    release_date: chapter.releaseDate,
    likes_count: chapter.likes,
    author_id: authorId ?? null,
  });

  if (error) {
    return { error: 'Gagal menyimpan bab ke server.' };
  }
  return {};
}

export async function updateChapterStatusOnline(
  chapterId: string,
  isDraft: boolean
): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const { error } = await supabase
    .from('chapters')
    .update({ status: isDraft ? 'draft' : 'published' })
    .eq('id', chapterId);

  if (error) {
    return { error: 'Gagal mengubah status bab.' };
  }
  return {};
}

export async function deleteChapterOnline(chapterId: string): Promise<{ error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
  const { error } = await supabase.from('chapters').delete().eq('id', chapterId);
  if (error) {
    return { error: 'Gagal menghapus bab.' };
  }
  return {};
}

/* ---------------- Reading History ---------------- */
export async function fetchReadingHistoryOnline(
  userId: string
): Promise<OnlineReadingHistoryItem[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('reading_history')
    .select('novel_id, chapter_id, chapter_number, chapter_title, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(30);

  if (error || !data) return [];
  return (data as ReadingHistoryRow[]).map((row) => ({
    novelId: row.novel_id,
    chapterId: row.chapter_id,
    chapterNumber: row.chapter_number,
    chapterTitle: row.chapter_title,
    updatedAt: Date.parse(row.updated_at) || Date.now(),
  }));
}

export async function upsertReadingHistoryOnline(
  userId: string,
  item: Omit<OnlineReadingHistoryItem, 'updatedAt'>
): Promise<void> {
  if (!supabase) return;
  await supabase.from('reading_history').upsert(
    {
      user_id: userId,
      novel_id: item.novelId,
      chapter_id: item.chapterId,
      chapter_number: item.chapterNumber,
      chapter_title: item.chapterTitle,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,novel_id' }
  );
}

/* ---------------- Likes (Novels & Chapters) ---------------- */
export async function getLikeStatusAndCountOnline(
  targetType: 'novel' | 'chapter',
  targetId: string,
  userId?: string | null
): Promise<{ liked: boolean; count: number }> {
  if (!supabase) return { liked: false, count: 0 };

  const [countRes, userLikeRes] = await Promise.all([
    supabase
      .from('likes')
      .select('id', { count: 'exact', head: true })
      .eq('target_type', targetType)
      .eq('target_id', targetId),
    userId
      ? supabase
          .from('likes')
          .select('id')
          .eq('target_type', targetType)
          .eq('target_id', targetId)
          .eq('user_id', userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    liked: Boolean(userLikeRes.data),
    count: countRes.count ?? 0,
  };
}

export async function toggleLikeOnline(
  targetType: 'novel' | 'chapter',
  targetId: string,
  userId: string
): Promise<{ liked: boolean; count: number; error?: string }> {
  if (!supabase) return { liked: false, count: 0, error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const { data: existing } = await supabase
    .from('likes')
    .select('id')
    .eq('target_type', targetType)
    .eq('target_id', targetId)
    .eq('user_id', userId)
    .maybeSingle();

  if (existing) {
    await supabase.from('likes').delete().eq('id', existing.id);
  } else {
    await supabase.from('likes').insert({
      user_id: userId,
      target_type: targetType,
      target_id: targetId,
    });
  }

  const next = await getLikeStatusAndCountOnline(targetType, targetId, userId);
  return next;
}

/* ---------------- Follows ---------------- */
export async function getFollowStatusAndCountOnline(
  authorKey: string,
  userId?: string | null
): Promise<{ following: boolean; count: number }> {
  if (!supabase) return { following: false, count: 0 };

  const [countRes, userFollowRes] = await Promise.all([
    supabase
      .from('follows')
      .select('id', { count: 'exact', head: true })
      .eq('author_key', authorKey),
    userId
      ? supabase
          .from('follows')
          .select('id')
          .eq('author_key', authorKey)
          .eq('follower_id', userId)
          .maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  return {
    following: Boolean(userFollowRes.data),
    count: countRes.count ?? 0,
  };
}

export async function toggleFollowOnline(
  authorKey: string,
  userId: string
): Promise<{ following: boolean; count: number; error?: string }> {
  if (!supabase) return { following: false, count: 0, error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const { data: existing } = await supabase
    .from('follows')
    .select('id')
    .eq('author_key', authorKey)
    .eq('follower_id', userId)
    .maybeSingle();

  if (existing) {
    await supabase.from('follows').delete().eq('id', existing.id);
  } else {
    await supabase.from('follows').insert({
      follower_id: userId,
      author_key: authorKey,
    });
  }

  return getFollowStatusAndCountOnline(authorKey, userId);
}

export async function getAuthorTotalFollowersOnline(user: SafeUser): Promise<number> {
  if (!supabase) return 0;
  const keys = Array.from(new Set([user.username, user.fullName].filter(Boolean)));
  if (keys.length === 0) return 0;

  const { count } = await supabase
    .from('follows')
    .select('id', { count: 'exact', head: true })
    .in('author_key', keys);

  return count ?? 0;
}

/* ---------------- Comments ---------------- */
export async function fetchChapterCommentsOnline(
  chapterId: string
): Promise<OnlineChapterComment[]> {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('comments')
    .select('id, novel_id, chapter_id, user_id, author_name, author_username, author_role, content, created_at')
    .eq('chapter_id', chapterId)
    .order('created_at', { ascending: false });

  if (error || !data) return [];
  return (data as CommentRow[]).map((row) => ({
    id: row.id,
    novelId: row.novel_id,
    chapterId: row.chapter_id,
    userId: row.user_id,
    authorName: row.author_name,
    authorUsername: row.author_username,
    authorRole: row.author_role === 'admin' ? 'admin' : 'member',
    text: row.content,
    createdAt: Date.parse(row.created_at) || Date.now(),
  }));
}

export async function addChapterCommentOnline(params: {
  novelId: string;
  chapterId: string;
  user: SafeUser;
  text: string;
}): Promise<{ comment?: OnlineChapterComment; error?: string }> {
  if (!supabase) return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };

  const cleanText = params.text.trim();
  if (cleanText.length < 2) {
    return { error: 'Tulis minimal 2 karakter untuk komentar.' };
  }

  const { data, error } = await supabase
    .from('comments')
    .insert({
      novel_id: params.novelId,
      chapter_id: params.chapterId,
      user_id: params.user.id,
      author_name: params.user.fullName,
      author_username: params.user.username,
      author_role: params.user.role,
      content: cleanText,
    })
    .select('id, novel_id, chapter_id, user_id, author_name, author_username, author_role, content, created_at')
    .single();

  if (error || !data) {
    return { error: 'Gagal mengirim komentar.' };
  }

  const row = data as CommentRow;
  return {
    comment: {
      id: row.id,
      novelId: row.novel_id,
      chapterId: row.chapter_id,
      userId: row.user_id,
      authorName: row.author_name,
      authorUsername: row.author_username,
      authorRole: row.author_role === 'admin' ? 'admin' : 'member',
      text: row.content,
      createdAt: Date.parse(row.created_at) || Date.now(),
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

  if (error) return { error: 'Gagal menyimpan pengajuan naskah.' };
  return {};
}
