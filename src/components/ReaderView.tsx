import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Novel, Chapter, LIMENA_WEBSITE_URL } from '../data/novels';
import {
  ArrowLeft,
  Heart,
  ChevronLeft,
  ChevronRight,
  List,
  Check,
  ExternalLink,
  X,
  Clock,
  MessageSquare,
  Send,
  UserPlus,
  UserCheck,
  ShieldCheck,
} from 'lucide-react';
import {
  getReaderSettings,
  saveReaderSettings,
  ReaderSettings,
} from '../utils/storage';
import {
  filterVisibleChapters,
  getLikeStatusAndCountOnline,
  toggleLikeOnline,
  getFollowStatusAndCountOnline,
  toggleFollowOnline,
  fetchChapterCommentsOnline,
  addChapterCommentOnline,
  upsertReadingHistoryOnline,
  type OnlineChapterComment,
} from '../services/supabaseDb';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { estimateReadingMinutes } from '../utils/writer';
import type { SafeUser } from '../utils/auth';
import { LimenaMark } from './LimenaLogo';

interface ReaderViewProps {
  novel: Novel;
  chapter: Chapter;
  currentUser: SafeUser | null;
  onOpenAuth: () => void;
  onBackToDetail: () => void;
  onSelectChapter: (novel: Novel, chapter: Chapter) => void;
  onOpenSubmit: (defaultPurpose?: string) => void;
  onHistoryUpdated?: () => void;
}

const FONT_SIZE_PRESETS = [
  { label: 'Kecil', value: 15 },
  { label: 'Sedang', value: 18 },
  { label: 'Besar', value: 22 },
];

export const ReaderView: React.FC<ReaderViewProps> = ({
  novel,
  chapter,
  currentUser,
  onOpenAuth,
  onBackToDetail,
  onSelectChapter,
  onOpenSubmit,
  onHistoryUpdated,
}) => {
  const authorKey = novel.authorUsername || novel.author;
  const [settings, setSettings] = useState<ReaderSettings>(getReaderSettings());
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showChaptersDrawer, setShowChaptersDrawer] = useState(false);
  const [showBars, setShowBars] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(chapter.likes);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);

  const [comments, setComments] = useState<OnlineChapterComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSending, setCommentSending] = useState(false);

  const lastScrollTop = useRef(0);
  const isCommunity = novel.label === 'Karya Komunitas';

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

  const readingMinutes = useMemo(
    () => estimateReadingMinutes(chapter.content),
    [chapter.content]
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setScrollProgress(0);
    setCommentText('');
    setCommentError('');
    setShowBars(true);

    let cancelled = false;
    if (isSupabaseConfigured) {
      if (currentUser) {
        upsertReadingHistoryOnline(currentUser.id, {
          novelId: novel.id,
          chapterId: chapter.id,
          chapterNumber: chapter.chapterNumber,
          chapterTitle: chapter.title,
        }).then(() => {
          if (!cancelled) onHistoryUpdated?.();
        });
      }

      Promise.all([
        getLikeStatusAndCountOnline('chapter', chapter.id, currentUser?.id),
        getFollowStatusAndCountOnline(authorKey, currentUser?.id),
        fetchChapterCommentsOnline(chapter.id),
      ]).then(([likeRes, followRes, commentsList]) => {
        if (cancelled) return;
        setLiked(likeRes.liked);
        setLikesCount(chapter.likes + likeRes.count);
        setFollowing(followRes.following);
        setFollowerCount(followRes.count);
        setComments(commentsList);
      });
    } else {
      setLiked(false);
      setLikesCount(chapter.likes);
      setFollowing(false);
      setFollowerCount(0);
      setComments([]);
    }

    return () => {
      cancelled = true;
    };
  }, [novel.id, chapter, authorKey, currentUser?.id]);

  useEffect(() => {
    const handleScroll = () => {
      const st = window.pageYOffset || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (st / docHeight) * 100)) : 0;
      setScrollProgress(pct);

      if (st > lastScrollTop.current && st > 80) {
        setShowBars(false);
        setShowSettingsModal(false);
      } else {
        setShowBars(true);
      }
      lastScrollTop.current = st <= 0 ? 0 : st;
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const handleUpdateSettings = (newPartial: Partial<ReaderSettings>) => {
    const updated = { ...settings, ...newPartial };
    setSettings(updated);
    saveReaderSettings(updated);
  };

  const handleLikeToggle = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) return;
    const res = await toggleLikeOnline('chapter', chapter.id, currentUser.id);
    setLiked(res.liked);
    setLikesCount(chapter.likes + res.count);
  };

  const handleFollowToggle = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) return;
    const res = await toggleFollowOnline(authorKey, currentUser.id);
    setFollowing(res.following);
    setFollowerCount(res.count);
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) {
      setCommentError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }
    if (commentText.trim().length < 2) {
      setCommentError('Tulis minimal 2 karakter untuk komentar.');
      return;
    }
    setCommentSending(true);
    const res = await addChapterCommentOnline({
      novelId: novel.id,
      chapterId: chapter.id,
      user: currentUser,
      text: commentText,
    });
    setCommentSending(false);
    if (res.error || !res.comment) {
      setCommentError(res.error ?? 'Gagal mengirim komentar.');
      return;
    }
    setComments((prev) => [res.comment!, ...prev]);
    setCommentText('');
    setCommentError('');
  };

  const currentIndex = visibleChapters.findIndex((c) => c.id === chapter.id);
  const prevChapter = currentIndex > 0 ? visibleChapters[currentIndex - 1] : null;
  const nextChapter =
    currentIndex >= 0 && currentIndex < visibleChapters.length - 1
      ? visibleChapters[currentIndex + 1]
      : null;

  const isSepia = settings.theme === 'sepia';
  const themeClasses =
    settings.theme === 'oled'
      ? 'bg-[#000000] text-[#F7F5F0]'
      : isSepia
      ? 'bg-[#F4ECD8] text-[#2E241E]'
      : 'bg-[#141414] text-[#F7F5F0]';

  const barThemeClasses =
    settings.theme === 'oled'
      ? 'bg-[#000000]/95 border-[#222222] text-[#F7F5F0]'
      : isSepia
      ? 'bg-[#ECE1C4]/95 border-[#D4C5A9] text-[#2E241E]'
      : 'bg-[#141414]/95 border-[#2A2A2A] text-[#F7F5F0]';

  const commentCardClasses = isSepia
    ? 'bg-[#EAE0C8] border-[#D4C5A9] text-[#2E241E]'
    : settings.theme === 'oled'
    ? 'bg-[#111111] border-[#262626] text-[#F7F5F0]'
    : 'bg-[#1F1F1F] border-[#2A2A2A] text-[#F7F5F0]';

  const fontClass = settings.fontFamily === 'serif' ? 'font-editorial' : 'font-sans';

  return (
    <div
      className={`min-h-screen select-none ${themeClasses} transition-colors duration-300`}
      onContextMenu={(e) => e.preventDefault()}
    >
      {/* Fixed Maroon Scroll Progress Bar */}
      <div
        className="fixed top-0 left-0 right-0 z-[60] h-[3px] bg-black/20 pointer-events-none"
        role="progressbar"
        aria-label="Progres membaca bab"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(scrollProgress)}
      >
        <div
          className="h-full bg-[#6B1D2A] transition-[width] duration-75 ease-out"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      {/* Floating Top Bar */}
      <header
        className={`fixed top-[3px] left-0 right-0 z-50 transition-transform duration-300 border-b backdrop-blur-md ${barThemeClasses} ${
          showBars ? 'translate-y-0' : '-translate-y-[calc(100%+4px)]'
        }`}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-3 sm:px-4 py-2.5">
          <button
            type="button"
            onClick={onBackToDetail}
            aria-label={`Kembali ke detail ${novel.title}`}
            className="flex items-center gap-2 px-2.5 py-2 rounded-xl hover:bg-black/10 transition-colors cursor-pointer min-h-[44px]"
          >
            <ArrowLeft className="w-5 h-5 shrink-0" />
            <span className="text-sm font-semibold truncate max-w-[170px] sm:max-w-xs">
              {novel.title}
            </span>
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setShowChaptersDrawer(!showChaptersDrawer);
                setShowSettingsModal(false);
              }}
              aria-label="Daftar bab"
              className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-black/10 transition-colors cursor-pointer"
            >
              <List className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSettingsModal(!showSettingsModal);
                setShowChaptersDrawer(false);
              }}
              aria-label="Pengaturan tampilan baca (Aa)"
              className="flex h-11 min-w-[44px] items-center justify-center rounded-xl px-2.5 text-sm font-bold tracking-tight hover:bg-black/10 transition-colors cursor-pointer"
            >
              Aa
            </button>
          </div>
        </div>
      </header>

      {/* Aa Reader Settings Popover */}
      {showSettingsModal && (
        <div
          className="fixed top-16 right-4 z-50 w-80 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 shadow-2xl text-[#F7F5F0]"
          role="dialog"
          aria-label="Pengaturan Tampilan Baca"
        >
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold">Pengaturan Baca (Aa)</h3>
            <button
              type="button"
              onClick={() => setShowSettingsModal(false)}
              aria-label="Tutup pengaturan baca"
              className="p-1 text-zinc-400 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mb-4">
            <p className="text-xs text-zinc-400 mb-2">Ukuran Font</p>
            <div className="grid grid-cols-3 gap-2">
              {FONT_SIZE_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleUpdateSettings({ fontSize: preset.value })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.fontSize === preset.value
                      ? 'border-[#6B1D2A] bg-[#6B1D2A] text-[#F7F5F0]'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <p className="text-xs text-zinc-400 mb-2">Jenis Font</p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleUpdateSettings({ fontFamily: 'sans' })}
                className={`py-2 rounded-xl text-xs font-sans border cursor-pointer ${
                  settings.fontFamily === 'sans'
                    ? 'border-[#6B1D2A] bg-[#6B1D2A] text-[#F7F5F0]'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                Sans-serif
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSettings({ fontFamily: 'serif' })}
                className={`py-2 rounded-xl text-xs font-editorial border cursor-pointer ${
                  settings.fontFamily === 'serif'
                    ? 'border-[#6B1D2A] bg-[#6B1D2A] text-[#F7F5F0]'
                    : 'border-zinc-700 bg-zinc-900 text-zinc-300'
                }`}
              >
                Serif
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs text-zinc-400 mb-2">Tema Latar</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'dark' })}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'border-[#D49FA8] bg-[#141414] text-[#F7F5F0] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-700 bg-[#141414] text-zinc-300'
                }`}
              >
                Gelap Limena
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'oled' })}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                  settings.theme === 'oled'
                    ? 'border-[#D49FA8] bg-[#000000] text-[#F7F5F0] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-700 bg-[#000000] text-zinc-300'
                }`}
              >
                Hitam OLED
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'sepia' })}
                className={`py-2 px-1 rounded-xl text-[11px] font-semibold border cursor-pointer ${
                  settings.theme === 'sepia'
                    ? 'border-[#6B1D2A] bg-[#F4ECD8] text-[#2E241E] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-600 bg-[#F4ECD8] text-[#2E241E]'
                }`}
              >
                Sepia Hangat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chapters Drawer */}
      {showChaptersDrawer && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
          onClick={() => setShowChaptersDrawer(false)}
        >
          <div
            className="w-full max-w-sm h-full bg-[#1F1F1F] border-l border-[#2A2A2A] p-6 flex flex-col text-[#F7F5F0] shadow-2xl"
            role="dialog"
            aria-label="Daftar Bab"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4 pb-3 border-b border-zinc-800">
              <h3 className="font-bold">Daftar Bab ({visibleChapters.length})</h3>
              <button
                type="button"
                onClick={() => setShowChaptersDrawer(false)}
                aria-label="Tutup daftar bab"
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {visibleChapters.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    onSelectChapter(novel, c);
                    setShowChaptersDrawer(false);
                  }}
                  className={`w-full flex items-center justify-between p-3 rounded-xl text-left text-xs transition-colors cursor-pointer ${
                    c.id === chapter.id
                      ? 'bg-[#6B1D2A] text-[#F7F5F0] font-bold'
                      : 'bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <span className="truncate pr-2">
                    Bab {c.chapterNumber}: {c.title}
                    {c.isDraft ? ' [DRAF]' : ''}
                  </span>
                  {c.id === chapter.id && <Check className="w-4 h-4 shrink-0" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Main Reader Content */}
      <main
        className="mx-auto max-w-[680px] px-5 pt-24 pb-36"
        onClick={() => setShowBars((prev) => !prev)}
      >
        <div className="mb-8 text-center border-b border-current/15 pb-6">
          <span
            className={`text-xs font-semibold tracking-wider uppercase block mb-1.5 ${
              isSepia ? 'text-[#6B1D2A]' : 'text-[#D49FA8]'
            }`}
          >
            {isCommunity
              ? 'Karya Komunitas · Gratis'
              : 'Limenatoon Originals · Gratis'}{' '}
            · Bab {chapter.chapterNumber}
          </span>
          <h1 className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight">
            {chapter.title}
          </h1>
          <div className="flex items-center justify-center gap-3 text-xs opacity-75 mt-2.5">
            <span>{chapter.releaseDate}</span>
            <span aria-hidden="true">&bull;</span>
            <span className="inline-flex items-center gap-1 font-medium">
              <Clock className="w-3.5 h-3.5" />
              Estimasi {readingMinutes} menit baca
            </span>
          </div>
        </div>

        <article
          className={`${fontClass} space-y-6 leading-[1.85]`}
          style={{ fontSize: `${settings.fontSize}px` }}
        >
          {chapter.content.map((paragraph, idx) => (
            <p key={idx} className="text-left sm:text-justify">
              {paragraph}
            </p>
          ))}
        </article>

        {/* End-of-Chapter Card & Interactions */}
        <section
          aria-label="Akhir Bab"
          onClick={(e) => e.stopPropagation()}
          className="mt-16 pt-8 border-t border-current/15 space-y-6"
        >
          {/* Like & Follow Author Actions */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleLikeToggle}
              aria-pressed={liked}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border transition-colors cursor-pointer ${
                liked
                  ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0] shadow-lg'
                  : 'border-current/25 hover:border-[#6B1D2A]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-[#F7F5F0]' : ''}`} />
              <span className="text-sm font-semibold tabular-nums">
                Suka ({likesCount})
              </span>
            </button>

            <button
              type="button"
              onClick={handleFollowToggle}
              aria-pressed={following}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-full border transition-colors cursor-pointer ${
                following
                  ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0] shadow-lg'
                  : 'border-current/25 hover:border-[#6B1D2A]'
              }`}
            >
              {following ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span className="text-sm font-semibold">
                {following ? 'Mengikuti' : 'Ikuti Penulis'}
                {followerCount > 0 ? ` (${followerCount})` : ''}
              </span>
            </button>
          </div>

          {/* Primary End-of-Chapter Action Card */}
          <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 text-[#F7F5F0] shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              {prevChapter && (
                <button
                  type="button"
                  onClick={() => onSelectChapter(novel, prevChapter)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3A3A3A] bg-[#141414] px-5 py-3 text-sm font-semibold text-zinc-200 hover:text-[#F7F5F0] hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Bab Sebelumnya</span>
                </button>
              )}
              {nextChapter ? (
                <button
                  type="button"
                  onClick={() => onSelectChapter(novel, nextChapter)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 text-sm font-semibold text-[#F7F5F0] shadow-md hover:bg-[#4A121C] transition-colors cursor-pointer"
                >
                  <span>Lanjut ke Bab Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackToDetail}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 text-sm font-semibold text-[#F7F5F0] shadow-md hover:bg-[#4A121C] transition-colors cursor-pointer"
                >
                  <span>Kembali ke Daftar Bab</span>
                </button>
              )}
            </div>

            {/* Clean stacked promo card inside the 680px column */}
            <div className="border-t border-[#2A2A2A] pt-5 flex flex-col gap-3.5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A]/25 border border-[#6B1D2A]/60">
                  <LimenaMark size={20} inkColor="#F7F5F0" accentColor="#6B1D2A" />
                </div>
                <p className="font-editorial text-sm sm:text-base font-semibold text-[#F7F5F0]">
                  Ingin Ceritamu Jadi Buku Cetak?
                </p>
              </div>
              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed">
                Terbitkan karyamu menjadi buku ber-ISBN &amp; bersertifikat HKI bersama{' '}
                <strong className="text-[#F7F5F0]">Limena Karya</strong>, atau selesaikan naskahmu dengan layanan{' '}
                <strong className="text-[#F7F5F0]">Ghostwriting</strong> kami.
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <a
                  href={LIMENA_WEBSITE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6B1D2A] px-4 py-2.5 min-h-[42px] text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors whitespace-nowrap"
                >
                  <span>Lihat Layanan Limena</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
                  className="inline-flex items-center justify-center rounded-xl border border-[#3A3A3A] bg-[#141414] px-4 py-2.5 min-h-[42px] text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Kirim Draf
                </button>
              </div>
            </div>
          </div>

          {/* Komentar Pembaca Section */}
          <div className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${commentCardClasses}`}>
            <div className="flex items-center gap-2">
              <MessageSquare className={`w-4 h-4 ${isSepia ? 'text-[#6B1D2A]' : 'text-[#D49FA8]'}`} />
              <h2 className="text-base font-bold">
                Komentar Pembaca ({comments.length})
              </h2>
            </div>

            {currentUser ? (
              <form onSubmit={handleCommentSubmit} className="space-y-2.5">
                <textarea
                  rows={3}
                  value={commentText}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                    setCommentError('');
                  }}
                  placeholder={`Tulis komentar sebagai @${currentUser.username}...`}
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:border-[#6B1D2A] focus:outline-none resize-none ${
                    isSepia
                      ? 'bg-[#F4ECD8] border-[#C9B795] text-[#2E241E] placeholder:text-[#7A6855]'
                      : 'bg-[#141414] border-[#333333] text-[#F7F5F0] placeholder:text-zinc-500'
                  }`}
                />
                {commentError && <p className="text-xs text-red-500">{commentError}</p>}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={commentSending}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-60 transition-colors cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{commentSending ? 'Mengirim...' : 'Kirim Komentar'}</span>
                  </button>
                </div>
              </form>
            ) : (
              <div
                className={`rounded-xl border p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                  isSepia ? 'bg-[#F4ECD8] border-[#C9B795]' : 'bg-[#141414] border-[#2A2A2A]'
                }`}
              >
                <p className="text-xs opacity-85">
                  Masuk ke akun Limenatoon untuk ikut berdiskusi dan menyapa penulis.
                </p>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors shrink-0 cursor-pointer"
                >
                  Masuk untuk Berkomentar
                </button>
              </div>
            )}

            {comments.length === 0 ? (
              <p className="text-xs opacity-65 py-2 text-center">
                Belum ada komentar pada bab ini. Jadilah yang pertama memberi tanggapan!
              </p>
            ) : (
              <div className="space-y-3 pt-2">
                {comments.map((cmt) => (
                  <div
                    key={cmt.id}
                    className={`rounded-xl border p-3.5 space-y-1 ${
                      isSepia ? 'bg-[#F4ECD8]/80 border-[#D4C5A9]' : 'bg-[#141414]/80 border-[#2A2A2A]'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-semibold truncate">{cmt.authorName}</span>
                        <span className="opacity-60">@{cmt.authorUsername}</span>
                        {cmt.authorRole === 'admin' && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-[#6B1D2A] px-1.5 py-0.5 text-[10px] font-bold text-[#F7F5F0]">
                            <ShieldCheck className="w-2.5 h-2.5" />
                            Admin Limena
                          </span>
                        )}
                      </div>
                      <span className="text-[11px] opacity-60">
                        {new Date(cmt.createdAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed opacity-95 whitespace-pre-line">
                      {cmt.text}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Floating Bottom Navigation Bar */}
      <footer
        className={`fixed bottom-0 left-0 right-0 z-40 transition-transform duration-300 border-t backdrop-blur-md pb-safe ${barThemeClasses} ${
          showBars ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="mx-auto flex max-w-4xl items-center justify-between px-3 sm:px-4 py-2.5">
          <button
            type="button"
            disabled={!prevChapter}
            onClick={() => prevChapter && onSelectChapter(novel, prevChapter)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
              prevChapter ? 'hover:bg-black/10 cursor-pointer' : 'opacity-40 cursor-not-allowed'
            }`}
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Bab Sebelumnya</span>
          </button>

          <button
            type="button"
            onClick={handleLikeToggle}
            aria-label={`Sukai bab (${likesCount})`}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6B1D2A] text-[#F7F5F0] text-xs font-semibold shadow-md hover:bg-[#4A121C] transition-colors cursor-pointer min-h-[44px] tabular-nums"
          >
            <Heart className={`w-4 h-4 ${liked ? 'fill-[#F7F5F0]' : ''}`} />
            <span>{likesCount}</span>
          </button>

          <button
            type="button"
            disabled={!nextChapter}
            onClick={() => nextChapter && onSelectChapter(novel, nextChapter)}
            className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors min-h-[44px] ${
              nextChapter ? 'hover:bg-black/10 cursor-pointer' : 'opacity-40 cursor-not-allowed'
            }`}
          >
            <span className="hidden sm:inline">Bab Selanjutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </footer>
    </div>
  );
};
