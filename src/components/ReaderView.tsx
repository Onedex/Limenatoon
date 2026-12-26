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
  Download,
  Quote,
  Bell,
  BellRing,
  Flag,
  ChevronDown,
  ChevronUp,
  Sparkles,
} from 'lucide-react';
import {
  getReaderSettings,
  saveReaderSettings,
  saveLocalReadingHistory,
  isReleaseReminded,
  toggleReleaseReminder,
  saveChapterReport,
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
  fetchAuthorSaweriaUrlOnline,
  type OnlineChapterComment,
} from '../services/supabaseDb';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { countWords, estimateReadingMinutes } from '../utils/writer';
import { generateEpisodeRecap } from '../utils/curation';
import { trackAnalyticsEvent } from '../utils/analytics';
import { getSafeSaweriaHref, type SafeUser } from '../utils/auth';
import { LimenaMark } from './LimenaLogo';
import { QuoteCardModal } from './QuoteCardModal';
import { SaweriaSupportCard } from './SaweriaSupportCard';
import {
  cleanChapterTitle,
  formatChapterHeading,
  getChapterWordCount,
  getConsecutiveValidChaptersFromOne,
} from '../utils/eligibility';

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

const LINE_HEIGHT_PRESETS = [
  { label: 'Rapat', value: 1.6 },
  { label: 'Nyaman', value: 1.85 },
  { label: 'Lega', value: 2.1 },
];

const REPORT_REASONS = [
  'Kesalahan ketik / format paragraf berat',
  'Konten tidak sesuai pedoman komunitas',
  'Dugaan plagiarisme atau pelanggaran hak cipta',
  'Masalah teknis bab terpotong',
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
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showRecap, setShowRecap] = useState(true);
  const [showBars, setShowBars] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);

  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(chapter.likes);
  const [following, setFollowing] = useState(false);
  const [followerCount, setFollowerCount] = useState(0);
  const [authorSaweriaUrl, setAuthorSaweriaUrl] = useState<string | null>(null);
  const [reminded, setReminded] = useState(() => isReleaseReminded(novel.id));

  const [comments, setComments] = useState<OnlineChapterComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSending, setCommentSending] = useState(false);
  const [interactionError, setInteractionError] = useState<string | null>(null);

  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [reportNotes, setReportNotes] = useState('');
  const [reportSuccess, setReportSuccess] = useState(false);

  const lastScrollTop = useRef(0);
  const maxDepthRef = useRef(0);
  const completedSentRef = useRef(false);
  const isCommunity = novel.label === 'Karya Komunitas';
  const isOwner = Boolean(
    currentUser &&
      ((novel.authorId && novel.authorId === currentUser.id) ||
        (novel.authorUsername && novel.authorUsername === currentUser.username))
  );
  const effectiveSaweriaUrl = getSafeSaweriaHref(
    isOwner && currentUser ? currentUser.saweriaUrl : authorSaweriaUrl
  );

  const isAdmin = currentUser?.role === 'admin';
  const canManage = isAdmin || isOwner;

  const visibleChapters = useMemo(() => {
    const filtered = filterVisibleChapters(
      novel.chapters,
      currentUser,
      novel.authorId,
      novel.authorUsername
    );
    return canManage ? filtered : getConsecutiveValidChaptersFromOne(filtered);
  }, [canManage, novel.chapters, currentUser, novel.authorId, novel.authorUsername]);

  const chapterWords = useMemo(() => getChapterWordCount(chapter), [chapter]);
  const readingMinutes = useMemo(
    () => Math.max(1, Math.ceil(chapterWords / 200)),
    [chapterWords]
  );

  const currentIndex = visibleChapters.findIndex((c) => c.id === chapter.id);
  const prevChapter = currentIndex > 0 ? visibleChapters[currentIndex - 1] : null;
  const nextChapter =
    currentIndex >= 0 && currentIndex < visibleChapters.length - 1
      ? visibleChapters[currentIndex + 1]
      : null;

  const recapText = useMemo(
    () => generateEpisodeRecap(prevChapter),
    [prevChapter]
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
    setScrollProgress(0);
    setCommentText('');
    setCommentError('');
    setShowBars(true);
    setReminded(isReleaseReminded(novel.id));
    maxDepthRef.current = 0;
    completedSentRef.current = false;

    // Always record local resume history so Lanjutkan Membaca works cleanly
    const cleanTitle = cleanChapterTitle(chapter.title) || chapter.title;
    saveLocalReadingHistory({
      novelId: novel.id,
      chapterId: chapter.id,
      chapterNumber: chapter.chapterNumber,
      chapterTitle: cleanTitle,
    });
    onHistoryUpdated?.();

    let cancelled = false;
    if (isSupabaseConfigured) {
      if (currentUser) {
        upsertReadingHistoryOnline(currentUser.id, {
          novelId: novel.id,
          chapterId: chapter.id,
          chapterNumber: chapter.chapterNumber,
          chapterTitle: cleanTitle,
        }).then(() => {
          if (!cancelled) onHistoryUpdated?.();
        });
      }

      Promise.all([
        getLikeStatusAndCountOnline('chapter', chapter.id, currentUser?.id),
        getFollowStatusAndCountOnline(authorKey, currentUser?.id),
        fetchChapterCommentsOnline(chapter.id),
        fetchAuthorSaweriaUrlOnline(novel.authorId, novel.authorUsername),
      ]).then(([likeRes, followRes, commentsList, saweriaRes]) => {
        if (cancelled) return;
        setLiked(likeRes.liked);
        setLikesCount(chapter.likes + likeRes.count);
        setFollowing(followRes.following);
        setFollowerCount(followRes.count);
        setComments(commentsList);
        setAuthorSaweriaUrl(saweriaRes);
      });
    } else {
      setLiked(false);
      setLikesCount(chapter.likes);
      setFollowing(false);
      setFollowerCount(0);
      setComments([]);
      setAuthorSaweriaUrl(null);
    }

    return () => {
      cancelled = true;
      if (maxDepthRef.current > 0) {
        trackAnalyticsEvent({
          type: 'scroll_depth',
          novelId: novel.id,
          chapterId: chapter.id,
          value: Math.round(maxDepthRef.current),
        });
      }
    };
  }, [novel.id, novel.authorId, novel.authorUsername, chapter, authorKey, currentUser?.id]);

  useEffect(() => {
    const handleScroll = () => {
      const st = window.pageYOffset || document.documentElement.scrollTop;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const pct = docHeight > 0 ? Math.min(100, Math.max(0, (st / docHeight) * 100)) : 100;
      setScrollProgress(pct);

      if (pct > maxDepthRef.current) {
        maxDepthRef.current = pct;
      }
      if (!completedSentRef.current && pct >= 85) {
        completedSentRef.current = true;
        trackAnalyticsEvent({
          type: 'chapter_completed',
          novelId: novel.id,
          chapterId: chapter.id,
        });
      }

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
  }, [novel.id, chapter.id]);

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
    setInteractionError(null);
    const res = await toggleLikeOnline('chapter', chapter.id, currentUser.id);
    if (res.error) {
      setInteractionError(res.error);
      return;
    }
    setLiked(res.liked);
    setLikesCount(chapter.likes + res.count);
    if (res.liked) {
      trackAnalyticsEvent({
        type: 'like',
        novelId: novel.id,
        chapterId: chapter.id,
      });
    }
  };

  const handleFollowToggle = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!currentUser) {
      onOpenAuth();
      return;
    }
    if (!isSupabaseConfigured) return;
    setInteractionError(null);
    const res = await toggleFollowOnline(authorKey, currentUser.id);
    if (res.error) {
      setInteractionError(res.error);
      return;
    }
    setFollowing(res.following);
    setFollowerCount(res.count);
  };

  const handleDownloadChapterTxt = () => {
    const lines = [
      `${novel.title.toUpperCase()} — ${formatChapterHeading(chapter.chapterNumber, chapter.title)}`,
      `Penulis: ${novel.author}`,
      `Sumber: Limenatoon (${novel.label})`,
      '',
      ...chapter.content,
    ];
    const blob = new Blob([lines.join('\n\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${novel.id}-bab-${chapter.chapterNumber}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleToggleReminder = () => {
    const next = toggleReleaseReminder(novel.id);
    setReminded(next);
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
    trackAnalyticsEvent({
      type: 'comment',
      novelId: novel.id,
      chapterId: chapter.id,
    });
  };

  const handleReportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveChapterReport({
      novelId: novel.id,
      chapterId: chapter.id,
      reason: reportReason,
      notes: reportNotes,
    });
    trackAnalyticsEvent({
      type: 'chapter_reported',
      novelId: novel.id,
      chapterId: chapter.id,
    });
    setReportSuccess(true);
    setReportNotes('');
    setTimeout(() => {
      setShowReportModal(false);
      setReportSuccess(false);
    }, 1600);
  };

  const isSepia = settings.theme === 'sepia';
  const isLight = settings.theme === 'light';

  const themeClasses = isSepia
    ? 'bg-[#F4ECD8] text-[#2E241E]'
    : isLight
    ? 'bg-[#FAF8F4] text-[#1D1B19]'
    : 'bg-[#141414] text-[#F7F5F0]';

  const barThemeClasses = isSepia
    ? 'bg-[#ECE1C4]/95 border-[#D4C5A9] text-[#2E241E]'
    : isLight
    ? 'bg-[#F2EFE9]/95 border-[#DFDBD2] text-[#1D1B19]'
    : 'bg-[#141414]/95 border-[#2A2A2A] text-[#F7F5F0]';

  const surfaceClasses = isSepia
    ? 'bg-[#EAE0C8] border-[#D4C5A9] text-[#2E241E]'
    : isLight
    ? 'bg-[#EFECE4] border-[#DDD8CD] text-[#1D1B19]'
    : 'bg-[#1F1F1F] border-[#2A2A2A] text-[#F7F5F0]';

  const accentTextClass = isSepia || isLight ? 'text-[#6B1D2A]' : 'text-[#D49FA8]';
  const fontClass = settings.fontFamily === 'serif' ? 'font-editorial' : 'font-sans';

  return (
    <div
      className={`min-h-screen select-none ${themeClasses} transition-colors duration-150`}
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
            <span className="text-sm font-semibold truncate max-w-[140px] sm:max-w-xs">
              {novel.title}
            </span>
          </button>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={handleDownloadChapterTxt}
              aria-label="Unduh bab (.txt)"
              title="Unduh bab (.txt)"
              className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-black/10 transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowQuoteModal(true);
                setShowSettingsModal(false);
              }}
              aria-label="Buat kartu kutipan"
              title="Buat kartu kutipan"
              className="flex h-11 w-11 items-center justify-center rounded-xl hover:bg-black/10 transition-colors cursor-pointer"
            >
              <Quote className="w-4 h-4" />
            </button>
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
          className="fixed top-16 right-4 z-50 w-80 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 shadow-2xl text-[#F7F5F0] space-y-4"
          role="dialog"
          aria-label="Pengaturan Tampilan Baca"
        >
          <div className="flex items-center justify-between">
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

          <div>
            <p className="text-xs text-zinc-400 mb-2">Ukuran Huruf</p>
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

          <div>
            <p className="text-xs text-zinc-400 mb-2">Spasi Baris</p>
            <div className="grid grid-cols-3 gap-2">
              {LINE_HEIGHT_PRESETS.map((preset) => (
                <button
                  key={preset.value}
                  type="button"
                  onClick={() => handleUpdateSettings({ lineHeight: preset.value })}
                  className={`py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                    settings.lineHeight === preset.value
                      ? 'border-[#6B1D2A] bg-[#6B1D2A] text-[#F7F5F0]'
                      : 'border-zinc-700 bg-zinc-900 text-zinc-300 hover:border-zinc-500'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs text-zinc-400 mb-2">Jenis Huruf</p>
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
            <p className="text-xs text-zinc-400 mb-2">Tema Baca</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'dark' })}
                className={`py-2 px-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                  settings.theme === 'dark'
                    ? 'border-[#D49FA8] bg-[#141414] text-[#F7F5F0] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-700 bg-[#141414] text-zinc-300'
                }`}
              >
                Gelap
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'sepia' })}
                className={`py-2 px-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                  settings.theme === 'sepia'
                    ? 'border-[#6B1D2A] bg-[#F4ECD8] text-[#2E241E] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-600 bg-[#F4ECD8] text-[#2E241E]'
                }`}
              >
                Sepia
              </button>
              <button
                type="button"
                onClick={() => handleUpdateSettings({ theme: 'light' })}
                className={`py-2 px-1 rounded-xl text-xs font-semibold border cursor-pointer ${
                  settings.theme === 'light'
                    ? 'border-[#6B1D2A] bg-[#FAF8F4] text-[#1D1B19] ring-1 ring-[#6B1D2A]'
                    : 'border-zinc-400 bg-[#FAF8F4] text-[#1D1B19]'
                }`}
              >
                Terang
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
              <h3 className="font-bold tabular-nums">Daftar Bab ({visibleChapters.length})</h3>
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
                  className={`w-full flex items-center justify-between p-3 rounded-xl text-left text-xs transition-colors cursor-pointer tabular-nums ${
                    c.id === chapter.id
                      ? 'bg-[#6B1D2A] text-[#F7F5F0] font-bold'
                      : 'bg-zinc-900/50 hover:bg-zinc-800 text-zinc-300'
                  }`}
                >
                  <span className="truncate pr-2">
                    {formatChapterHeading(c.chapterNumber, c.title)}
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
        {interactionError && (
          <div
            role="alert"
            onClick={(e) => e.stopPropagation()}
            className="mb-4 flex items-center justify-between gap-2 rounded-xl bg-[#2A171A] border border-[#6B1D2A] px-3.5 py-2.5 text-xs text-red-300"
          >
            <span>{interactionError}</span>
            <button
              type="button"
              onClick={() => setInteractionError(null)}
              className="text-zinc-300 hover:text-white cursor-pointer shrink-0"
            >
              Tutup
            </button>
          </div>
        )}
        <div className="mb-8 text-center border-b border-current/15 pb-6">
          <span
            className={`text-xs font-semibold tracking-wider uppercase block mb-1.5 tabular-nums ${accentTextClass}`}
          >
            {isCommunity
              ? 'Karya Komunitas · Gratis'
              : 'Limenatoon Originals · Gratis'}{' '}
            · Bab {chapter.chapterNumber}
          </span>
          <h1 className="font-editorial text-xl sm:text-2xl font-semibold tracking-tight">
            {cleanChapterTitle(chapter.title) || `Bab ${chapter.chapterNumber}`}
          </h1>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs opacity-75 mt-2.5 tabular-nums">
            <span>{chapter.releaseDate}</span>
            <span aria-hidden="true">&bull;</span>
            <span>{chapterWords.toLocaleString('id-ID')} kata</span>
            <span aria-hidden="true">&bull;</span>
            <span className="inline-flex items-center gap-1 font-medium">
              <Clock className="w-3.5 h-3.5" />
              Estimasi {readingMinutes} menit baca
            </span>
          </div>
        </div>

        {/* Recap Singkat Episode Sebelumnya (for Chapter 2+) */}
        {prevChapter && recapText && (
          <div
            onClick={(e) => e.stopPropagation()}
            className={`mb-7 rounded-2xl border p-4 ${surfaceClasses}`}
          >
            <button
              type="button"
              onClick={() => setShowRecap((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <span className={`inline-flex items-center gap-1.5 text-xs font-bold ${accentTextClass}`}>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Recap Singkat Bab {prevChapter.chapterNumber}</span>
              </span>
              {showRecap ? (
                <ChevronUp className="w-4 h-4 opacity-70" />
              ) : (
                <ChevronDown className="w-4 h-4 opacity-70" />
              )}
            </button>
            {showRecap && (
              <p className="mt-2.5 text-xs sm:text-sm leading-relaxed opacity-85">
                {recapText}
              </p>
            )}
          </div>
        )}

        <article
          className={`${fontClass} space-y-6`}
          style={{
            fontSize: `${settings.fontSize}px`,
            lineHeight: settings.lineHeight,
          }}
        >
          {chapter.content.map((paragraph, idx) => {
            const parts = paragraph.split(/(\*\*.*?\*\*)/g);
            return (
              <p key={idx} className="text-left sm:text-justify">
                {parts.map((part, pIdx) => {
                  if (part.startsWith('**') && part.endsWith('**')) {
                    return <strong key={pIdx} className="font-bold text-current">{part.slice(2, -2)}</strong>;
                  }
                  return part;
                })}
              </p>
            );
          })}
        </article>

        {/* End-of-Chapter Card & Interactions */}
        <section
          aria-label="Akhir Bab"
          onClick={(e) => e.stopPropagation()}
          className="mt-16 pt-8 border-t border-current/15 space-y-6"
        >
          {/* Like, Follow, Quote Card, Download & Reminder Row */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={handleLikeToggle}
              aria-pressed={liked}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full border transition-colors cursor-pointer ${
                liked
                  ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0] shadow-lg'
                  : 'border-current/25 hover:border-[#6B1D2A]'
              }`}
            >
              <Heart className={`w-4 h-4 ${liked ? 'fill-[#F7F5F0]' : ''}`} />
              <span className="text-xs sm:text-sm font-semibold tabular-nums">
                Suka ({likesCount})
              </span>
            </button>

            <button
              type="button"
              onClick={handleFollowToggle}
              aria-pressed={following}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] rounded-full border transition-colors cursor-pointer ${
                following
                  ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0] shadow-lg'
                  : 'border-current/25 hover:border-[#6B1D2A]'
              }`}
            >
              {following ? <UserCheck className="w-4 h-4" /> : <UserPlus className="w-4 h-4" />}
              <span className="text-xs sm:text-sm font-semibold tabular-nums">
                {following ? 'Mengikuti' : 'Ikuti Penulis'}
                {followerCount > 0 ? ` (${followerCount})` : ''}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setShowQuoteModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full border border-current/25 hover:border-[#6B1D2A] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Quote className="w-4 h-4" />
              <span>Kartu Kutipan</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadChapterTxt}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full border border-current/25 hover:border-[#6B1D2A] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Unduh .txt</span>
            </button>

            {novel.status !== 'TAMAT' && novel.releaseDay !== 'Tamat' && (
              <button
                type="button"
                onClick={handleToggleReminder}
                aria-pressed={reminded}
                className={`inline-flex items-center gap-1.5 px-4 py-2.5 min-h-[44px] rounded-full border transition-colors cursor-pointer text-xs sm:text-sm font-semibold ${
                  reminded
                    ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0]'
                    : 'border-current/25 hover:border-[#6B1D2A]'
                }`}
              >
                {reminded ? <BellRing className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
                <span>{reminded ? 'Pengingat Aktif' : 'Ingatkan Saya'}</span>
              </button>
            )}
          </div>

          <SaweriaSupportCard
            saweriaUrl={effectiveSaweriaUrl}
            isLightSurface={isSepia || isLight}
          />

          {/* Primary End-of-Chapter Action Card */}
          <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 text-[#F7F5F0] shadow-xl space-y-5">
            <div className="flex flex-col sm:flex-row gap-3">
              {prevChapter && (
                <button
                  type="button"
                  onClick={() => onSelectChapter(novel, prevChapter)}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#3A3A3A] bg-[#141414] px-5 py-3 min-h-[46px] text-sm font-semibold text-zinc-200 hover:text-[#F7F5F0] hover:border-zinc-500 transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>Bab Sebelumnya</span>
                </button>
              )}
              {nextChapter ? (
                <button
                  type="button"
                  onClick={() => onSelectChapter(novel, nextChapter)}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 min-h-[46px] text-sm font-semibold text-[#F7F5F0] shadow-md hover:bg-[#4A121C] transition-colors cursor-pointer"
                >
                  <span>Lanjut ke Bab Berikutnya</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onBackToDetail}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 min-h-[46px] text-sm font-semibold text-[#F7F5F0] shadow-md hover:bg-[#4A121C] transition-colors cursor-pointer"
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
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6B1D2A] px-4 py-2.5 min-h-[44px] text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors whitespace-nowrap"
                >
                  <span>Lihat Layanan Limena</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>
                <button
                  type="button"
                  onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
                  className="inline-flex items-center justify-center rounded-xl border border-[#3A3A3A] bg-[#141414] px-4 py-2.5 min-h-[44px] text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors whitespace-nowrap cursor-pointer"
                >
                  Kirim Draf
                </button>
                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="sm:ml-auto inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs text-zinc-400 hover:text-red-300 transition-colors cursor-pointer"
                >
                  <Flag className="w-3.5 h-3.5" />
                  <span>Laporkan Bab</span>
                </button>
              </div>
            </div>
          </div>

          {/* Komentar Pembaca Section */}
          <div className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${surfaceClasses}`}>
            <div className="flex items-center gap-2">
              <MessageSquare className={`w-4 h-4 ${accentTextClass}`} />
              <h2 className="text-base font-bold tabular-nums">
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
                      : isLight
                      ? 'bg-[#FAF8F4] border-[#CBC5B9] text-[#1D1B19] placeholder:text-[#78716C]'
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
                  isSepia
                    ? 'bg-[#F4ECD8] border-[#C9B795]'
                    : isLight
                    ? 'bg-[#FAF8F4] border-[#CBC5B9]'
                    : 'bg-[#141414] border-[#2A2A2A]'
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
                      isSepia
                        ? 'bg-[#F4ECD8]/80 border-[#D4C5A9]'
                        : isLight
                        ? 'bg-[#FAF8F4]/90 border-[#DDD8CD]'
                        : 'bg-[#141414]/80 border-[#2A2A2A]'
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

      {/* Quote Card Modal */}
      <QuoteCardModal
        isOpen={showQuoteModal}
        novel={novel}
        chapter={chapter}
        onClose={() => setShowQuoteModal(false)}
      />

      {/* Lightweight Report Chapter Modal */}
      {showReportModal && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Laporkan Bab"
          onClick={() => setShowReportModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 shadow-2xl text-[#F7F5F0] space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3">
              <div className="flex items-center gap-2">
                <Flag className="w-4 h-4 text-[#D49FA8]" />
                <h2 className="font-editorial text-lg font-semibold">Laporkan Bab {chapter.chapterNumber}</h2>
              </div>
              <button
                type="button"
                onClick={() => setShowReportModal(false)}
                aria-label="Tutup modal laporan"
                className="p-1 text-zinc-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {reportSuccess ? (
              <div className="rounded-xl bg-emerald-950/60 border border-emerald-700/60 p-4 text-center space-y-1">
                <Check className="w-6 h-6 text-emerald-400 mx-auto" />
                <p className="text-sm font-semibold text-[#F7F5F0]">Laporan Diterima</p>
                <p className="text-xs text-zinc-300">
                  Terima kasih, catatanmu diteruskan ke tim kurasi Limenatoon.
                </p>
              </div>
            ) : (
              <form onSubmit={handleReportSubmit} className="space-y-3.5">
                <div>
                  <label htmlFor="report-reason" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Alasan Laporan
                  </label>
                  <select
                    id="report-reason"
                    value={reportReason}
                    onChange={(e) => setReportReason(e.target.value)}
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3 py-2.5 text-xs sm:text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
                  >
                    {REPORT_REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="report-notes" className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Catatan Tambahan (Opsional)
                  </label>
                  <textarea
                    id="report-notes"
                    rows={3}
                    value={reportNotes}
                    onChange={(e) => setReportNotes(e.target.value)}
                    placeholder="Jelaskan bagian bab yang perlu ditinjau..."
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none resize-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowReportModal(false)}
                    className="rounded-xl border border-[#3A3A3A] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                  >
                    Kirim Laporan
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
