import React, { useState, useEffect, useMemo } from 'react';
import { Novel, Chapter, LIMENA_WEBSITE_URL } from '../data/novels';
import {
  ArrowLeft,
  Heart,
  Bookmark,
  Eye,
  Star,
  ArrowUpDown,
  BookOpen,
  Clock,
  PenTool,
  UserPlus,
  UserCheck,
  Award,
  Bell,
  BellRing,
  BookMarked,
  ExternalLink,
  X,
  Coffee,
  FileEdit,
} from 'lucide-react';
import {
  isBookmarked,
  toggleBookmark,
  isReleaseReminded,
  toggleReleaseReminder,
} from '../utils/storage';
import {
  filterVisibleChapters,
  getLikeStatusAndCountOnline,
  toggleLikeOnline,
  getFollowStatusAndCountOnline,
  toggleFollowOnline,
  fetchAuthorSaweriaUrlOnline,
  type OnlineReadingHistoryItem,
} from '../services/supabaseDb';
import { isSupabaseConfigured } from '../lib/supabase';
import { getSafeSaweriaHref, resolveSaweriaSupportTarget, type SafeUser } from '../utils/auth';
import { CoverImage } from './CoverImage';
import { formatCompactCount } from '../utils/filtering';
import { countNovelWords } from '../utils/writer';
import {
  formatChapterHeading,
  getChapterWordCount,
  getNovelPublicEligibility,
} from '../utils/eligibility';

interface NovelDetailProps {
  novel: Novel;
  currentUser: SafeUser | null;
  lastRead?: OnlineReadingHistoryItem;
  onOpenAuth: () => void;
  onBack: () => void;
  onSelectChapter: (novel: Novel, chapter: Chapter) => void;
  onOpenSubmit: (defaultPurpose?: string) => void;
  onOpenWriter?: (novelId: string, tab?: 'create' | 'chapter') => void;
}

export const NovelDetail: React.FC<NovelDetailProps> = ({
  novel,
  currentUser,
  lastRead,
  onOpenAuth,
  onBack,
  onSelectChapter,
  onOpenSubmit,
  onOpenWriter,
}) => {
  const authorKey = novel.authorUsername || novel.author;

  const [bookmarked, setBookmarked] = useState(isBookmarked(novel.id));
  const [reminded, setReminded] = useState(isReleaseReminded(novel.id));
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(novel.likes);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [authorSaweriaUrl, setAuthorSaweriaUrl] = useState<string | null>(null);
  const [sortAsc, setSortAsc] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isCoverOpen, setIsCoverOpen] = useState(false);
  const coverSrc = (novel as any).cover_url || novel.coverImage;

  const isCommunity = novel.label === 'Karya Komunitas';
  const totalWords = useMemo(() => countNovelWords(novel, false), [novel]);
  const showPrintEditionBridge =
    !isCommunity && (novel.editorPick || novel.status === 'TAMAT' || totalWords >= 15000);
  const isAdmin = currentUser?.role === 'admin';
  const isOwner = Boolean(
    currentUser &&
      ((novel.authorId && novel.authorId === currentUser.id) ||
        (novel.authorUsername && novel.authorUsername === currentUser.username))
  );
  const canManage = isAdmin || isOwner;
  const effectiveSaweriaUrl = getSafeSaweriaHref(
    isOwner && currentUser ? currentUser.saweriaUrl : authorSaweriaUrl
  );

  const eligibility = useMemo(() => getNovelPublicEligibility(novel), [novel]);
  const isEditingHeld = !eligibility.eligible;

  const visibleChapters = useMemo(
    () =>
      filterVisibleChapters(
        novel.chapters,
        currentUser,
        novel.authorId,
        novel.authorUsername
      ),
    [novel.chapters, currentUser, novel.authorId, novel.authorUsername]
  );

  const displayedChapters = useMemo(() => {
    if (canManage) return visibleChapters;
    if (!eligibility.eligible) return [];
    return eligibility.consecutiveValidChapters;
  }, [canManage, eligibility.eligible, eligibility.consecutiveValidChapters, visibleChapters]);

  const hasValidPublicChapters = eligibility.eligible && displayedChapters.length > 0;
  const hasChapters = canManage ? visibleChapters.length > 0 : hasValidPublicChapters;
  const validLastRead = useMemo(
    () =>
      lastRead && displayedChapters.some((c) => c.id === lastRead.chapterId)
        ? lastRead
        : undefined,
    [lastRead, displayedChapters]
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setBookmarked(isBookmarked(novel.id));
    setReminded(isReleaseReminded(novel.id));
    let cancelled = false;

    if (isSupabaseConfigured) {
      Promise.all([
        getLikeStatusAndCountOnline('novel', novel.id, currentUser?.id),
        getFollowStatusAndCountOnline(authorKey, currentUser?.id),
        fetchAuthorSaweriaUrlOnline(novel.authorId, novel.authorUsername),
      ]).then(([likeRes, followRes, saweriaRes]) => {
        if (cancelled) return;
        setLiked(likeRes.liked);
        setLikesCount(novel.likes + likeRes.count);
        setFollowing(followRes.following);
        setFollowerCount(followRes.count);
        setAuthorSaweriaUrl(saweriaRes);
      });
    } else {
      setLiked(false);
      setLikesCount(novel.likes);
      setFollowing(false);
      setFollowerCount(0);
      setAuthorSaweriaUrl(null);
    }

    return () => {
      cancelled = true;
    };
  }, [novel.id, novel.likes, novel.authorId, novel.authorUsername, authorKey, currentUser?.id]);

  useEffect(() => {
    setIsCoverOpen(false);
  }, [novel.id]);

  useEffect(() => {
    if (!isCoverOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsCoverOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isCoverOpen]);

  const handleBookmarkToggle = () => {
    const status = toggleBookmark(novel.id);
    setBookmarked(status);
  };

  const handleReminderToggle = () => {
    const status = toggleReleaseReminder(novel.id);
    setReminded(status);
  };

  const handleLikeToggle = async () => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) return;
    setActionError(null);
    const res = await toggleLikeOnline('novel', novel.id, currentUser.id);
    if (res.error) {
      setActionError(res.error);
      return;
    }
    setLiked(res.liked);
    setLikesCount(novel.likes + res.count);
  };

  const handleFollowToggle = async () => {
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) return;
    setActionError(null);
    const result = await toggleFollowOnline(authorKey, currentUser.id);
    if (result.error) {
      setActionError(result.error);
      return;
    }
    setFollowing(result.following);
    setFollowerCount(result.count);
  };

  const sortedChapters = [...displayedChapters].sort((a, b) => {
    return sortAsc ? a.chapterNumber - b.chapterNumber : b.chapterNumber - a.chapterNumber;
  });

  const handleStartOrContinueReading = () => {
    if (!hasChapters || displayedChapters.length === 0) {
      if (canManage && onOpenWriter) {
        onOpenWriter(novel.id, 'chapter');
      }
      return;
    }
    if (validLastRead) {
      const targetChap =
        displayedChapters.find((c) => c.id === validLastRead.chapterId) || displayedChapters[0];
      onSelectChapter(novel, targetChap);
    } else {
      onSelectChapter(novel, displayedChapters[0]);
    }
  };

  return (
    <div className="min-h-screen bg-[#141414] text-[#F7F5F0] pb-20">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between px-4 py-3 bg-[#141414]/95 backdrop-blur-md border-b border-[#2A2A2A]">
        <button
          type="button"
          onClick={onBack}
          className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-[#1F1F1F] text-zinc-200 transition-colors cursor-pointer min-h-[44px]"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-sm font-semibold">Kembali</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleBookmarkToggle}
            aria-label={bookmarked ? 'Hapus dari Pustaka' : 'Simpan ke Pustaka'}
            aria-pressed={bookmarked}
            className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              bookmarked
                ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0]'
                : 'bg-[#1F1F1F] border-[#2A2A2A] text-zinc-300 hover:text-[#F7F5F0]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${bookmarked ? 'fill-[#F7F5F0]' : ''}`} />
          </button>
          <button
            type="button"
            onClick={handleLikeToggle}
            aria-label={liked ? 'Batal sukai karya' : 'Sukai karya'}
            aria-pressed={liked}
            className={`flex h-11 w-11 items-center justify-center rounded-xl border transition-colors cursor-pointer ${
              liked
                ? 'bg-[#6B1D2A]/25 border-[#6B1D2A] text-[#D49FA8]'
                : 'bg-[#1F1F1F] border-[#2A2A2A] text-zinc-300 hover:text-[#F7F5F0]'
            }`}
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-[#6B1D2A] text-[#D49FA8]' : ''}`} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-6">
        {actionError && (
          <div
            role="alert"
            className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-[#2A171A] border border-[#6B1D2A] px-3.5 py-2.5 text-xs text-red-300"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="text-zinc-300 hover:text-white cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        )}
        {/* Header Card */}
        <div className="flex flex-col sm:flex-row gap-6 items-center sm:items-start bg-[#1F1F1F] border border-[#2A2A2A] rounded-2xl p-6 shadow-xl">
          <button
            type="button"
            onClick={() => setIsCoverOpen(true)}
            aria-label={`Perbesar cover ${novel.title}`}
            className="w-40 sm:w-48 aspect-[2/3] shrink-0 rounded-xl overflow-hidden shadow-2xl border border-white/10 cursor-pointer transition-all duration-200 hover:opacity-90 hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A]"
          >
            <CoverImage
              src={coverSrc}
              alt={novel.title}
              author={novel.author}
              genre={novel.genre}
              className="h-full w-full object-cover"
            />
          </button>

          <div className="flex-1 flex flex-col text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 text-xs text-zinc-400 mb-2">
              <span className="rounded-md bg-[#6B1D2A] px-2 py-0.5 font-bold text-[#F7F5F0]">
                {isCommunity ? 'KARYA KOMUNITAS' : novel.status}
              </span>
              <span className="rounded-md bg-[#6B1D2A]/25 border border-[#6B1D2A] px-2 py-0.5 font-bold text-[#F7F5F0]">
                GRATIS
              </span>
              {novel.editorPick && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/20 border border-amber-400/60 px-2 py-0.5 font-bold text-amber-200">
                  <Award className="w-3 h-3" />
                  <span>Pilihan Editor &bull; Siap Terbit</span>
                </span>
              )}
              <span className="font-medium text-[#D49FA8]">
                {isCommunity ? 'Komunitas Limenatoon' : 'Limenatoon Originals'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{novel.genre}</span>
            </div>

            <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F7F5F0] tracking-tight text-balance">
              {novel.title}
            </h1>

            {/* Author + Follow Button */}
            <div className="mt-2.5 flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <span className="text-xs text-zinc-300">
                Karya <strong className="text-[#F7F5F0]">{novel.author}</strong>
                {novel.authorUsername ? (
                  <span className="text-zinc-400 ml-1">@{novel.authorUsername}</span>
                ) : null}
              </span>
              <button
                type="button"
                onClick={handleFollowToggle}
                aria-pressed={following}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                  following
                    ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0]'
                    : 'bg-[#141414] border-[#3A3A3A] text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0]'
                }`}
              >
                {following ? <UserCheck className="w-3.5 h-3.5" /> : <UserPlus className="w-3.5 h-3.5" />}
                <span>{following ? 'Mengikuti' : 'Ikuti Penulis'}</span>
                {followerCount > 0 && <span className="tabular-nums opacity-90">({followerCount})</span>}
              </button>
            </div>

            {/* Stats */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-5 my-4 text-xs text-zinc-300 tabular-nums">
              <span className="flex items-center gap-1.5">
                <Heart className="w-4 h-4 text-[#D49FA8] fill-[#6B1D2A]" />
                <span>{formatCompactCount(likesCount)} Suka</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Eye className="w-4 h-4 text-zinc-400" />
                <span>{formatCompactCount(novel.views)} Pembaca</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                <span>{novel.rating} / 5.0</span>
              </span>
            </div>

            {/* Genres as unboxed inline text */}
            <p className="text-xs text-zinc-400 mb-6">{novel.genres.join(' · ')}</p>

            {/* Primary Actions */}
            <div className="space-y-3">
              {isEditingHeld && (
                <div
                  role="status"
                  className="inline-flex items-center gap-2 rounded-xl border border-amber-500/35 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-200"
                >
                  <FileEdit className="w-4 h-4 shrink-0 text-amber-300" />
                  <span>Sedang dalam tahap penyuntingan</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row flex-wrap gap-3">
                {!isEditingHeld && hasChapters ? (
                  <button
                    type="button"
                    onClick={handleStartOrContinueReading}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] transition-colors active:scale-[0.98] cursor-pointer"
                  >
                    <BookOpen className="w-4 h-4" />
                    <span>
                      {validLastRead
                        ? `Lanjut Bab ${validLastRead.chapterNumber}`
                        : 'Mulai Baca Bab 1 (Gratis)'}
                    </span>
                  </button>
                ) : canManage && !hasChapters && onOpenWriter ? (
                  <button
                    type="button"
                    onClick={() => onOpenWriter(novel.id, 'chapter')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] transition-colors cursor-pointer"
                  >
                    <PenTool className="w-4 h-4" />
                    <span>Tulis Bab 1 di Studio Penulis</span>
                  </button>
                ) : null}

                {novel.status !== 'TAMAT' && novel.releaseDay !== 'Tamat' && (
                  <button
                    type="button"
                    onClick={handleReminderToggle}
                    aria-pressed={reminded}
                    className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-semibold transition-colors cursor-pointer ${
                      reminded
                        ? 'bg-[#6B1D2A]/25 border-[#6B1D2A] text-[#D49FA8]'
                        : 'border-[#3A3A3A] bg-[#141414] text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0]'
                    }`}
                  >
                    {reminded ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                    <span>{reminded ? 'Pengingat Rilis Aktif' : 'Ingatkan Saya'}</span>
                  </button>
                )}

                {canManage && hasChapters && onOpenWriter && (
                  <button
                    type="button"
                    onClick={() => onOpenWriter(novel.id, 'chapter')}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#6B1D2A] bg-[#141414] px-5 py-3 text-sm font-semibold text-[#F7F5F0] hover:bg-[#6B1D2A]/20 transition-colors cursor-pointer"
                  >
                    <PenTool className="w-4 h-4 text-[#D49FA8]" />
                    <span>Tambah Bab Baru</span>
                  </button>
                )}
              </div>

              <div className="flex">
                <a
                  href={resolveSaweriaSupportTarget(effectiveSaweriaUrl).href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-amber-500/60 bg-amber-500/10 px-5 py-3 text-sm font-semibold text-amber-300 hover:bg-amber-500/20 transition-colors active:scale-[0.98]"
                >
                  <Coffee className="w-4 h-4 shrink-0" />
                  <span>Dukung Penulis via Saweria</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Synopsis Section */}
        <section className="mt-6 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-6 shadow-lg">
          <h2 className="text-base font-bold text-[#F7F5F0] mb-2">Sinopsis</h2>
          <p className="text-sm text-zinc-300 leading-relaxed">{novel.synopsis}</p>
        </section>

        {/* Limena Ecosystem Bridge for Originals / Flagship / Siap Terbit */}
        {showPrintEditionBridge && (
          <section
            aria-label="Versi Buku Cetak dan E-Book Limena"
            className="mt-5 rounded-2xl bg-gradient-to-r from-[#24171A] via-[#1F1F1F] to-[#1F1F1F] border border-[#6B1D2A]/60 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
          >
            <div className="flex items-start gap-3.5">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A] text-[#F7F5F0]">
                <BookMarked className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#D49FA8]">
                  Ekosistem Limena Pustaka &amp; Karya
                </p>
                <h2 className="font-editorial text-base sm:text-lg font-semibold text-[#F7F5F0] mt-0.5">
                  Versi Buku Cetak / E-Book Limena
                </h2>
                <p className="text-xs text-zinc-300 mt-1 leading-relaxed">
                  Karya pilihan ini disiapkan dalam ekosistem penerbitan ber-ISBN PT Lintas Menara Nalar.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <a
                href={LIMENA_WEBSITE_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-4 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors whitespace-nowrap"
              >
                <span>Katalog Limena</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}

        {/* Subtle ecosystem footer & CTA */}
        <div className="mt-4 flex flex-col sm:flex-row items-center justify-between gap-2 px-1 text-xs text-zinc-400">
          <p>Limenatoon — Bagian dari ekosistem Limena Pustaka &amp; Limena Karya.</p>
          <button
            type="button"
            onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
            className="font-semibold text-[#D49FA8] hover:text-[#F7F5F0] hover:underline cursor-pointer"
          >
            Punya naskah? Kirim ke Limena &rarr;
          </button>
        </div>

        {/* Chapters Section */}
        <section className="mt-8">
          {!canManage && isEditingHeld ? (
            <div className="rounded-2xl bg-gradient-to-br from-[#24171A] via-[#1F1F1F] to-[#1F1F1F] border border-amber-500/30 p-8 sm:p-10 text-center shadow-lg">
              <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300">
                <FileEdit className="w-6 h-6" />
              </div>
              <h2 className="font-editorial text-xl font-semibold text-[#F7F5F0]">
                Sedang dalam tahap penyuntingan
              </h2>
              <p className="mt-2 mx-auto max-w-md text-sm text-zinc-300 leading-relaxed">
                Cerita ini sedang ditinjau dan dirapikan oleh tim redaksi Limenatoon agar bab-babnya lengkap dan nyaman dibaca.
              </p>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold text-[#F7F5F0] flex items-center gap-2">
                  <span>Daftar Bab</span>
                  <span className="text-xs font-normal text-zinc-400 tabular-nums">
                    ({displayedChapters.length} Bab)
                  </span>
                </h2>
                {displayedChapters.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSortAsc(!sortAsc)}
                    className="flex items-center gap-1.5 rounded-xl border border-[#2A2A2A] bg-[#1F1F1F] px-3.5 py-2 text-xs font-medium text-zinc-200 hover:border-zinc-600 transition-colors cursor-pointer"
                  >
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#D49FA8]" />
                    <span>{sortAsc ? 'Terlama' : 'Terbaru'}</span>
                  </button>
                )}
              </div>

              {canManage && isEditingHeld && (
                <div className="mb-4 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 leading-relaxed">
                  Status publik: <strong>Sedang dalam tahap penyuntingan</strong>. Novel ini disembunyikan dari katalog pembaca hingga berstatus publik (bukan <strong>draft</strong>/<strong>rejected</strong>), memiliki cover, dan minimal 1 bab terbit.
                </div>
              )}

              {displayedChapters.length === 0 ? (
                <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-8 text-center">
                  <p className="text-sm text-zinc-300">
                    Belum ada bab yang dipublikasikan untuk cerita ini.
                  </p>
                  {canManage && onOpenWriter && (
                    <button
                      type="button"
                      onClick={() => onOpenWriter(novel.id, 'chapter')}
                      className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                    >
                      <PenTool className="w-3.5 h-3.5" />
                      <span>Tulis Bab Pertama</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  {sortedChapters.map((chap) => {
                    const isRead = validLastRead?.chapterId === chap.id;
                    const highestNumber = Math.max(...displayedChapters.map((c) => c.chapterNumber));
                    const isFinalSerialChapter = !isCommunity && chap.chapterNumber === highestNumber;
                    const estMins = Math.max(1, Math.ceil(getChapterWordCount(chap) / 200));
                    return (
                      <button
                        key={chap.id}
                        type="button"
                        onClick={() => onSelectChapter(novel, chap)}
                        className={`group w-full flex items-center justify-between text-left rounded-xl border p-4 cursor-pointer transition-colors ${
                          isRead
                            ? 'bg-[#6B1D2A]/15 border-[#6B1D2A]/60'
                            : 'bg-[#1F1F1F] border-[#2A2A2A] hover:border-zinc-600 hover:bg-[#252528]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#2A2A2A] text-sm font-bold text-[#F7F5F0] group-hover:bg-[#6B1D2A] transition-colors tabular-nums">
                            {chap.chapterNumber}
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-sm font-semibold text-[#F7F5F0] group-hover:text-[#D49FA8] transition-colors truncate tabular-nums">
                                {formatChapterHeading(chap.chapterNumber, chap.title)}
                              </h3>
                              {chap.isDraft && (
                                <span className="shrink-0 rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-[10px] font-bold text-amber-200">
                                  DRAF
                                </span>
                              )}
                              {isFinalSerialChapter && !chap.isDraft && (
                                <span className="shrink-0 rounded bg-[#6B1D2A]/30 border border-[#6B1D2A]/60 px-1.5 py-0.5 text-[10px] font-semibold text-[#D49FA8]">
                                  {novel.status === 'TAMAT'
                                    ? 'Bab Terakhir di Serial'
                                    : 'Episode Terbaru • Cuplikan Naskah'}
                                </span>
                              )}
                            </div>
                            <p className="flex flex-wrap items-center gap-2 text-xs text-zinc-400 mt-0.5 tabular-nums">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" /> {chap.releaseDate}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{estMins} mnt baca</span>
                              {isRead && (
                                <span className="text-[#D49FA8] font-semibold">· Terakhir Dibaca</span>
                              )}
                            </p>
                          </div>
                        </div>

                        <span className="flex items-center gap-1 text-xs text-zinc-300 shrink-0 ml-3 tabular-nums">
                          <Heart className="w-3.5 h-3.5 text-[#D49FA8] fill-[#6B1D2A]" />
                          <span>{chap.likes}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {isCoverOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Preview cover ${novel.title}`}
          onClick={() => setIsCoverOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4"
        >
          <button
            type="button"
            onClick={() => setIsCoverOpen(false)}
            aria-label="Tutup preview cover"
            className="fixed top-4 right-4 z-10 flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-[#F7F5F0] hover:bg-white/20 transition-colors cursor-pointer"
          >
            <X className="w-6 h-6" />
          </button>
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex items-center justify-center"
          >
            <CoverImage
              src={coverSrc}
              alt={novel.title}
              author={novel.author}
              genre={novel.genre}
              className={
                coverSrc
                  ? 'max-w-[92vw] max-h-[88vh] w-auto h-auto object-contain rounded-xl shadow-2xl'
                  : 'w-[min(92vw,calc(88vh*2/3))] aspect-[2/3] max-w-[92vw] max-h-[88vh] rounded-xl shadow-2xl'
              }
            />
          </div>
        </div>
      )}
    </div>
  );
};
