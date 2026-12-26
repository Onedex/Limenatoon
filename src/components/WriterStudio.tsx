import React, { useState, useMemo, useEffect } from 'react';
import {
  Novel,
  Chapter,
  ReleaseDay,
  WorkLabel,
  DAYS_LIST,
  GENRES_LIST,
} from '../data/novels';
import { SafeUser } from '../utils/auth';
import {
  NewNovelInput,
  NewChapterInput,
  DAY_LABELS_ID,
  normalizeReleaseDay,
  validateNewNovel,
  validateNewChapter,
  countWords,
  countNovelWords,
  calculatePublishProgress,
  estimateReadingMinutes,
  splitChapterParagraphs,
} from '../utils/writer';
import {
  getWriterAutosave,
  saveWriterAutosave,
  clearWriterAutosave,
} from '../utils/storage';
import { analyzeAdminChapterStock } from '../utils/curation';
import { getAnalyticsSummary } from '../utils/analytics';
import { LimenaPromoCard } from './LimenaPromoCard';
import { formatChapterHeading } from '../utils/eligibility';
import {
  PenTool,
  Plus,
  BookOpen,
  Trash2,
  CheckCircle2,
  Calendar,
  FileText,
  Sparkles,
  LogIn,
  ShieldCheck,
  Star,
  Award,
  Edit3,
  Save,
  Send,
  AlertCircle,
  Eye,
  BarChart3,
  AlertTriangle,
  Clock,
} from 'lucide-react';

interface WriterStudioProps {
  currentUser: SafeUser | null;
  allNovels: Novel[];
  communityNovels: Novel[];
  onOpenAuth: () => void;
  onCreateNovel: (input: NewNovelInput) => Promise<{ novel?: Novel; error?: string }>;
  onUpdateNovel: (novelId: string, patch: Partial<Novel>) => Promise<{ error?: string }>;
  onPublishChapter: (
    novelId: string,
    input: NewChapterInput
  ) => Promise<{ chapter?: Chapter; error?: string }>;
  onToggleChapterDraft: (
    novelId: string,
    chapterId: string,
    isDraft: boolean
  ) => Promise<{ error?: string }>;
  onDeleteNovel: (novelId: string) => Promise<{ error?: string }>;
  onDeleteChapter: (novelId: string, chapterId: string) => Promise<{ error?: string }>;
  onOpenNovel: (novel: Novel) => void;
  onOpenChapter: (novel: Novel, chapter: Chapter) => void;
  onOpenSubmit: (defaultPurpose?: string) => void;
  initialSelectedNovelId?: string | null;
  initialTab?: StudioTab;
}

type AdminLabelChoice = 'originals' | 'komunitas';
export type StudioTab = 'works' | 'create' | 'chapter' | 'curate';

const DAY_LABELS: Record<ReleaseDay, string> = DAY_LABELS_ID;

const WRITER_GENRES = GENRES_LIST.filter((g) => g !== 'Semua');

function resolveAdminLabel(choice: AdminLabelChoice): WorkLabel {
  return choice === 'komunitas' ? 'Karya Komunitas' : 'Originals';
}

function getChoiceFromNovel(novel: Novel): AdminLabelChoice {
  return novel.label === 'Karya Komunitas' ? 'komunitas' : 'originals';
}

export const WriterStudio: React.FC<WriterStudioProps> = ({
  currentUser,
  allNovels,
  communityNovels,
  onOpenAuth,
  onCreateNovel,
  onUpdateNovel,
  onPublishChapter,
  onToggleChapterDraft,
  onDeleteNovel,
  onDeleteChapter,
  onOpenNovel,
  onOpenChapter,
  onOpenSubmit,
  initialSelectedNovelId = null,
  initialTab,
}) => {
  const isAdmin = currentUser?.role === 'admin';

  const myNovels = useMemo(() => {
    if (!currentUser) return [];
    if (isAdmin) return communityNovels;
    return communityNovels.filter(
      (n) =>
        n.authorId === currentUser.id ||
        n.authorUsername === currentUser.username ||
        (!n.authorId && n.author === currentUser.fullName)
    );
  }, [communityNovels, currentUser, isAdmin]);

  const [activeTab, setActiveTab] = useState<StudioTab>(() => {
    if (initialTab) return initialTab;
    if (initialSelectedNovelId) return 'chapter';
    return myNovels.length > 0 ? 'works' : 'create';
  });

  // Edit mode novel tracking
  const [editingNovelId, setEditingNovelId] = useState<string | null>(
    initialTab === 'create' && initialSelectedNovelId ? initialSelectedNovelId : null
  );

  // Novel form
  const [title, setTitle] = useState('');
  const [genre, setGenre] = useState('Romansa');
  const [releaseDay, setReleaseDay] = useState<ReleaseDay>('Sen');
  const [synopsis, setSynopsis] = useState('');
  const [adminLabelChoice, setAdminLabelChoice] = useState<AdminLabelChoice>('originals');
  const [featuredInHero, setFeaturedInHero] = useState(false);
  const [editorPick, setEditorPick] = useState(false);
  const [novelErrors, setNovelErrors] = useState<Partial<Record<keyof NewNovelInput, string>>>({});

  // Chapter form + autosave + preview
  const [selectedNovelId, setSelectedNovelId] = useState<string>(
    initialSelectedNovelId ?? myNovels[0]?.id ?? ''
  );
  const [chapterTitle, setChapterTitle] = useState('');
  const [chapterContent, setChapterContent] = useState('');
  const [chapterErrors, setChapterErrors] = useState<Partial<Record<keyof NewChapterInput, string>>>({});
  const [autosaveAt, setAutosaveAt] = useState<number | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);

  // Feedback & Delete confirmations
  const [bannerNotice, setBannerNotice] = useState<{
    message: string;
    novel?: Novel;
    chapter?: Chapter;
    isError?: boolean;
  } | null>(null);
  const [confirmDeleteNovelId, setConfirmDeleteNovelId] = useState<string | null>(null);
  const [confirmDeleteChapterId, setConfirmDeleteChapterId] = useState<string | null>(null);
  const [isSavingNovel, setIsSavingNovel] = useState(false);
  const [isSavingChapter, setIsSavingChapter] = useState(false);

  useEffect(() => {
    if (editingNovelId) {
      const target = allNovels.find((n) => n.id === editingNovelId);
      if (target) {
        setTitle(target.title);
        setGenre(target.genre);
        setReleaseDay(normalizeReleaseDay(target.releaseDay));
        setSynopsis(target.synopsis);
        setAdminLabelChoice(getChoiceFromNovel(target));
        setFeaturedInHero(Boolean(target.featuredInHero));
        setEditorPick(Boolean(target.editorPick));
      }
    }
  }, [editingNovelId, allNovels]);

  const activeUserId = currentUser?.id ?? '';
  const resolvedSelectedNovelId =
    (isAdmin ? allNovels : myNovels).find((n) => n.id === selectedNovelId)?.id ??
    (isAdmin ? allNovels : myNovels)[0]?.id ??
    '';

  // Restore saved local autosave draft when selecting a novel
  useEffect(() => {
    if (!activeUserId || !resolvedSelectedNovelId) return;
    const saved = getWriterAutosave(activeUserId, resolvedSelectedNovelId);
    if (saved && (saved.title || saved.contentText)) {
      setChapterTitle(saved.title);
      setChapterContent(saved.contentText);
      setAutosaveAt(saved.savedAt);
    } else {
      setAutosaveAt(null);
    }
  }, [activeUserId, resolvedSelectedNovelId]);

  // Debounced auto-save draft while typing
  useEffect(() => {
    if (!activeUserId || !resolvedSelectedNovelId) return;
    if (!chapterTitle.trim() && !chapterContent.trim()) return;
    const timer = window.setTimeout(() => {
      const saved = saveWriterAutosave(activeUserId, {
        novelId: resolvedSelectedNovelId,
        title: chapterTitle,
        contentText: chapterContent,
      });
      setAutosaveAt(saved.savedAt);
    }, 600);
    return () => window.clearTimeout(timer);
  }, [activeUserId, resolvedSelectedNovelId, chapterTitle, chapterContent]);

  // Logged-out Gate
  if (!currentUser) {
    return (
      <div className="py-6 pb-16">
        <div className="mx-auto max-w-xl rounded-2xl bg-[#1F1F1F] border border-[#2F2A2B] p-8 text-center shadow-xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6B1D2A] text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30">
            <PenTool className="w-7 h-7" />
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F7F5F0]">
            Masuk atau Daftar Akun untuk Mulai Menulis
          </h1>
          <p className="mt-2.5 text-sm text-zinc-300 leading-relaxed">
            Simpan draf bab, terbitkan karya serial gratis dengan label <strong>Karya Komunitas</strong>, dan pantau progres naskahmu menuju siap terbit ber-ISBN bersama Limena Karya.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Masuk / Daftar Akun</span>
          </button>
        </div>

        <LimenaPromoCard onOpenSubmit={onOpenSubmit} />
      </div>
    );
  }

  const chapterTargetList = isAdmin ? allNovels : myNovels;
  const selectedNovel =
    chapterTargetList.find((n) => n.id === selectedNovelId) ?? chapterTargetList[0] ?? null;

  const wordCount = countWords(chapterContent);
  const paragraphCount = splitChapterParagraphs(chapterContent).length;

  const resetNovelForm = () => {
    setEditingNovelId(null);
    setTitle('');
    setGenre('Romansa');
    setReleaseDay('Sen');
    setSynopsis('');
    setAdminLabelChoice('originals');
    setFeaturedInHero(false);
    setEditorPick(false);
    setNovelErrors({});
  };

  const handleNovelFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedLabel: WorkLabel = isAdmin
      ? resolveAdminLabel(adminLabelChoice)
      : 'Karya Komunitas';

    const normalizedDay = normalizeReleaseDay(String(releaseDay));
    const input: NewNovelInput = {
      title,
      author: currentUser.fullName,
      genre,
      releaseDay: normalizedDay,
      synopsis,
      label: resolvedLabel,
      featuredInHero: isAdmin ? featuredInHero : false,
      editorPick: isAdmin ? editorPick : false,
      authorId: currentUser.id,
      authorUsername: currentUser.username,
      isCommunity: resolvedLabel === 'Karya Komunitas',
    };

    const errors = validateNewNovel(input);
    setNovelErrors(errors);
    if (Object.keys(errors).length > 0) return;

    if (editingNovelId) {
      setIsSavingNovel(true);
      const res = await onUpdateNovel(editingNovelId, {
        title: input.title.trim(),
        genre: input.genre,
        genres: [input.genre],
        releaseDay: input.releaseDay,
        synopsis: input.synopsis.trim(),
        ...(isAdmin
          ? {
              label: resolvedLabel,
              isCommunity: resolvedLabel === 'Karya Komunitas',
              featuredInHero,
              editorPick,
            }
          : {}),
      });
      setIsSavingNovel(false);
      if (res.error) {
        setNovelErrors({ title: res.error });
        setBannerNotice({ message: res.error, isError: true });
        window.scrollTo({ top: 0 });
        return;
      }
      setBannerNotice({
        message: `Perubahan pada "${input.title.trim()}" berhasil disimpan.`,
      });
      resetNovelForm();
      setActiveTab(isAdmin ? 'curate' : 'works');
      window.scrollTo({ top: 0 });
      return;
    }

    setIsSavingNovel(true);
    const res = await onCreateNovel(input);
    setIsSavingNovel(false);
    if (res.error || !res.novel) {
      const errMsg = res.error ?? 'Gagal membuat novel baru.';
      setNovelErrors({ title: errMsg });
      setBannerNotice({ message: errMsg, isError: true });
      window.scrollTo({ top: 0 });
      return;
    }
    const created = res.novel;
    setSelectedNovelId(created.id);
    resetNovelForm();
    setBannerNotice({
      message: `Cerita "${created.title}" berhasil dibuat (${created.label}) dan masuk jadwal hari ${DAY_LABELS[created.releaseDay]}. Lanjut tulis Bab 1!`,
      novel: created,
    });
    setActiveTab('chapter');
    window.scrollTo({ top: 0 });
  };

  const handleSaveChapter = async (isDraft: boolean) => {
    if (!selectedNovel) return;
    const errors = validateNewChapter({ title: chapterTitle, contentText: chapterContent });
    setChapterErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setIsSavingChapter(true);
    const res = await onPublishChapter(selectedNovel.id, {
      title: chapterTitle,
      contentText: chapterContent,
      isDraft,
    });
    setIsSavingChapter(false);
    if (res.error || !res.chapter) {
      const errMsg = res.error ?? 'Gagal menyimpan bab.';
      setChapterErrors({ title: errMsg });
      setBannerNotice({ message: errMsg, isError: true });
      window.scrollTo({ top: 0 });
      return;
    }
    const saved = res.chapter;

    clearWriterAutosave(currentUser.id, selectedNovel.id);
    setAutosaveAt(null);
    setIsPreviewMode(false);
    setChapterTitle('');
    setChapterContent('');
    setBannerNotice({
      message: isDraft
        ? `Bab ${saved.chapterNumber}: "${saved.title}" disimpan sebagai Draf di "${selectedNovel.title}".`
        : `Bab ${saved.chapterNumber}: "${saved.title}" resmi dipublikasikan gratis ke "${selectedNovel.title}"!`,
      novel: { ...selectedNovel, chapters: [...selectedNovel.chapters, saved] },
      chapter: isDraft ? undefined : saved,
    });
    window.scrollTo({ top: 0 });
  };

  const startEditingNovel = (novel: Novel) => {
    setEditingNovelId(novel.id);
    setActiveTab('create');
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="py-2 pb-16">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#D49FA8] mb-1">
            {isAdmin ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Mode Admin Limena &bull; Kurasi &amp; Rilis Resmi</span>
              </>
            ) : (
              <>
                <Sparkles className="w-3.5 h-3.5" />
                <span>Masuk sebagai @{currentUser.username} &bull; Karya Komunitas</span>
              </>
            )}
          </div>
          <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F7F5F0]">
            Studio Penulis Limenatoon
          </h1>
          <p className="text-sm text-zinc-400 mt-1 max-w-2xl">
            {isAdmin
              ? 'Publikasikan Limenatoon Originals maupun Karya Komunitas, atur sorotan Hero Beranda, dan kurasi cerita.'
              : 'Buat novel serial, simpan draf bab, dan terbitkan gratis. Capai 20.000 kata untuk kesiapan terbit buku cetak ber-ISBN.'}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div
        role="tablist"
        aria-label="Menu Studio Penulis"
        className="flex flex-wrap items-center gap-2 border-b border-[#2A2A2A] pb-4 mb-6"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'works'}
          onClick={() => setActiveTab('works')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer tabular-nums ${
            activeTab === 'works'
              ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
              : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Karya Saya ({myNovels.length})</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'create'}
          onClick={() => {
            if (!editingNovelId) resetNovelForm();
            setActiveTab('create');
          }}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'create'
              ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
              : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
          }`}
        >
          <Plus className="w-4 h-4" />
          <span>{editingNovelId ? 'Edit Novel' : 'Buat Novel Baru'}</span>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'chapter'}
          onClick={() => setActiveTab('chapter')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            activeTab === 'chapter'
              ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
              : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
          }`}
        >
          <PenTool className="w-4 h-4" />
          <span>Tulis Bab</span>
        </button>

        {isAdmin && (
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'curate'}
            onClick={() => setActiveTab('curate')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer tabular-nums ${
              activeTab === 'curate'
                ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
                : 'bg-[#1F1F1F] text-[#D49FA8] border border-[#6B1D2A]/50 hover:text-[#F7F5F0]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Kurasi Admin ({allNovels.length})</span>
          </button>
        )}
      </div>

      {/* Inline Notice */}
      {bannerNotice && (
        <div
          role={bannerNotice.isError ? 'alert' : 'status'}
          className={`mb-6 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
            bannerNotice.isError
              ? 'bg-[#2A171A] border-[#6B1D2A]'
              : 'bg-[#1F2A22] border-[#2F5239]'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {bannerNotice.isError ? (
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5 text-red-400" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5 text-emerald-400" />
            )}
            <p className="text-sm text-[#F7F5F0] leading-relaxed">{bannerNotice.message}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {bannerNotice.novel && bannerNotice.chapter ? (
              <button
                type="button"
                onClick={() => onOpenChapter(bannerNotice.novel!, bannerNotice.chapter!)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Baca Bab</span>
              </button>
            ) : bannerNotice.novel ? (
              <button
                type="button"
                onClick={() => onOpenNovel(bannerNotice.novel!)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] hover:border-[#6B1D2A] cursor-pointer"
              >
                <span>Lihat Detail</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-xs text-zinc-400 hover:text-white px-2 py-1 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* TAB 1: Karya Saya */}
      {activeTab === 'works' && (
        <div>
          {myNovels.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
              <PenTool className="w-10 h-10 text-[#D49FA8] mb-3" />
              <h2 className="text-base font-bold text-[#F7F5F0]">Belum Ada Karya Tertulis</h2>
              <p className="text-sm text-zinc-400 mt-1 max-w-md">
                Mulai tulis novel serial pertamamu sekarang. Simpan sebagai draf atau langsung terbitkan gratis ke Beranda &amp; Jadwal.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 text-sm font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Novel Pertama</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {myNovels.map((novel) => {
                const totalWords = countNovelWords(novel, true);
                const progress = calculatePublishProgress(totalWords);
                const draftCount = novel.chapters.filter((c) => c.isDraft).length;
                const pubCount = novel.chapters.length - draftCount;
                return (
                  <div
                    key={novel.id}
                    className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 flex flex-col justify-between gap-4 shadow-md"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] mb-2">
                        <span className="rounded-md bg-[#6B1D2A] px-2 py-0.5 font-bold text-[#F7F5F0]">
                          {novel.label.toUpperCase()}
                        </span>
                        <span className="rounded-md bg-[#141414] border border-[#6B1D2A]/70 px-2 py-0.5 font-semibold text-[#D49FA8]">
                          GRATIS
                        </span>
                        {novel.editorPick && (
                          <span className="rounded-md bg-amber-500/90 px-2 py-0.5 font-bold text-[#141414]">
                            PILIHAN EDITOR
                          </span>
                        )}
                        <span className="text-zinc-400 flex items-center gap-1 ml-auto text-[11px]">
                          <Calendar className="w-3 h-3" />
                          <span>{DAY_LABELS[novel.releaseDay]}</span>
                        </span>
                      </div>

                      <h2 className="font-editorial text-lg font-semibold text-[#F7F5F0]">
                        {novel.title}
                      </h2>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {novel.genre} &bull; {pubCount} Terbit &bull; {draftCount} Draf
                      </p>

                      {/* Siap Terbit Progress Bar */}
                      <div className="mt-4 rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                        <div className="flex items-center justify-between text-[11px] mb-1.5">
                          <span className="font-semibold text-[#D49FA8]">Siap Terbit (Target 20.000 Kata)</span>
                          <span className="text-zinc-300 tabular-nums">
                            {progress.totalWords.toLocaleString('id-ID')} kata ({progress.percentage}%)
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#2A2A2A]">
                          <div
                            className="h-full rounded-full bg-[#6B1D2A] transition-all"
                            style={{ width: `${progress.percentage}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-zinc-400 mt-1.5 leading-snug">
                          {progress.message}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#2A2A2A]">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedNovelId(novel.id);
                          setActiveTab('chapter');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Tambah Bab</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditingNovel(novel)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
                        className="text-[11px] font-semibold text-[#D49FA8] hover:text-[#F7F5F0] hover:underline ml-auto cursor-pointer"
                      >
                        Konsultasi ISBN &rarr;
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: Buat / Edit Novel */}
      {activeTab === 'create' && (
        <form
          onSubmit={handleNovelFormSubmit}
          className="max-w-2xl rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 space-y-5 shadow-xl"
          noValidate
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="font-editorial text-xl font-semibold text-[#F7F5F0]">
                {editingNovelId ? 'Edit Informasi Novel' : 'Buat Novel Serial Baru'}
              </h2>
              <p className="text-xs text-zinc-400 mt-1">
                Karya otomatis terikat ke akun <strong>{currentUser.fullName}</strong> (@{currentUser.username}).
              </p>
            </div>
            {editingNovelId && (
              <button
                type="button"
                onClick={resetNovelForm}
                className="text-xs text-zinc-400 hover:text-white cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          <div>
            <label htmlFor="novel-title" className="block text-xs font-semibold text-zinc-200 mb-1.5">
              Judul Novel / Cerita *
            </label>
            <input
              id="novel-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setNovelErrors((p) => ({ ...p, title: undefined }));
              }}
              placeholder="Contoh: Hujan di Stasiun Kota"
              className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
            />
            {novelErrors.title && <p className="mt-1 text-xs text-red-400">{novelErrors.title}</p>}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="novel-genre" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                Genre *
              </label>
              <select
                id="novel-genre"
                value={genre}
                onChange={(e) => setGenre(e.target.value)}
                className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
              >
                {WRITER_GENRES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="novel-day" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                Jadwal Rilis (Hari Update) *
              </label>
              <select
                id="novel-day"
                value={releaseDay}
                onChange={(e) => {
                  setReleaseDay(normalizeReleaseDay(e.target.value));
                  setNovelErrors((p) => ({ ...p, releaseDay: undefined }));
                }}
                className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
              >
                {DAYS_LIST.map((day) => (
                  <option key={day} value={day}>
                    {DAY_LABELS[day]}
                  </option>
                ))}
              </select>
              {novelErrors.releaseDay && (
                <p className="mt-1 text-xs text-red-400">{novelErrors.releaseDay}</p>
              )}
            </div>
          </div>

          {isAdmin && (
            <div className="rounded-xl bg-[#141414] border border-[#6B1D2A]/50 p-4 space-y-3">
              <p className="text-xs font-semibold text-[#D49FA8] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4" />
                <span>Pengaturan Resmi Admin Limena</span>
              </p>
              <div>
                <label htmlFor="admin-label-select" className="block text-xs text-zinc-300 mb-1">
                  Label Resmi Karya
                </label>
                <select
                  id="admin-label-select"
                  value={adminLabelChoice}
                  onChange={(e) => setAdminLabelChoice(e.target.value as AdminLabelChoice)}
                  className="w-full rounded-xl bg-[#1F1F1F] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
                >
                  <option value="originals">Limenatoon Originals</option>
                  <option value="komunitas">Karya Komunitas</option>
                </select>
              </div>
              <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={featuredInHero}
                  onChange={(e) => setFeaturedInHero(e.target.checked)}
                  className="accent-[#6B1D2A] h-4 w-4"
                />
                <span>Tampilkan di Hero Beranda</span>
              </label>
              <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={editorPick}
                  onChange={(e) => setEditorPick(e.target.checked)}
                  className="accent-[#6B1D2A] h-4 w-4"
                />
                <span>Aktifkan lencana &ldquo;Pilihan Editor &bull; Siap Terbit&rdquo;</span>
              </label>
            </div>
          )}

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="novel-synopsis" className="text-xs font-semibold text-zinc-200">
                Sinopsis Singkat *
              </label>
              <span className="text-[11px] text-zinc-400 tabular-nums">
                {synopsis.trim().length} karakter (min. 15)
              </span>
            </div>
            <textarea
              id="novel-synopsis"
              rows={4}
              value={synopsis}
              onChange={(e) => {
                setSynopsis(e.target.value);
                setNovelErrors((p) => ({ ...p, synopsis: undefined }));
              }}
              placeholder="Ceritakan premis utama dan daya tarik novelmu..."
              className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-3 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none leading-relaxed"
            />
            {novelErrors.synopsis && <p className="mt-1 text-xs text-red-400">{novelErrors.synopsis}</p>}
          </div>

          <button
            type="submit"
            disabled={isSavingNovel}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] disabled:opacity-60 cursor-pointer"
          >
            {editingNovelId ? <Save className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            <span>
              {isSavingNovel
                ? 'Menyimpan...'
                : editingNovelId
                ? 'Simpan Perubahan'
                : 'Buat Cerita & Tulis Bab 1'}
            </span>
          </button>
        </form>
      )}

      {/* TAB 3: Editor Bab Vertikal (Draf / Terbitkan) */}
      {activeTab === 'chapter' && (
        <div className="max-w-3xl space-y-6">
          {chapterTargetList.length === 0 ? (
            <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-8 text-center">
              <p className="text-sm text-zinc-300">Buat judul novel terlebih dahulu sebelum menulis bab.</p>
              <button
                type="button"
                onClick={() => setActiveTab('create')}
                className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-2.5 text-sm font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Novel Baru</span>
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 space-y-5 shadow-xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="editor-novel-select" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                      Pilih Cerita
                    </label>
                    <select
                      id="editor-novel-select"
                      value={selectedNovel?.id ?? ''}
                      onChange={(e) => setSelectedNovelId(e.target.value)}
                      className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
                    >
                      {chapterTargetList.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.title} ({DAY_LABELS[n.releaseDay]} · {n.chapters.length} Bab)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="chapter-title" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                      Judul Bab {(selectedNovel?.chapters.length ?? 0) + 1} *
                    </label>
                    <input
                      id="chapter-title"
                      type="text"
                      value={chapterTitle}
                      onChange={(e) => {
                        setChapterTitle(e.target.value);
                        setChapterErrors((p) => ({ ...p, title: undefined }));
                      }}
                      placeholder="Contoh: Pertemuan di Bawah Hujan"
                      className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                    />
                    {chapterErrors.title && <p className="mt-1 text-xs text-red-400">{chapterErrors.title}</p>}
                  </div>
                </div>

                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor="chapter-content" className="text-xs font-semibold text-zinc-200">
                        Isi Bab (Editor Vertikal) *
                      </label>
                      {autosaveAt && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-emerald-950/60 border border-emerald-700/50 px-2 py-0.5 text-[11px] text-emerald-300 tabular-nums">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>
                            Draf tersimpan otomatis &bull;{' '}
                            {new Date(autosaveAt).toLocaleTimeString('id-ID', {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[11px] text-zinc-400 tabular-nums">
                        {wordCount.toLocaleString('id-ID')} kata &bull; {paragraphCount} paragraf &bull;{' '}
                        {estimateReadingMinutes(splitChapterParagraphs(chapterContent))} mnt
                      </span>
                      <button
                        type="button"
                        onClick={() => setIsPreviewMode((p) => !p)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                          isPreviewMode
                            ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0]'
                            : 'bg-[#141414] border-[#333333] text-zinc-200 hover:border-[#6B1D2A]'
                        }`}
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>{isPreviewMode ? 'Mode Editor' : 'Mode Pratinjau'}</span>
                      </button>
                    </div>
                  </div>

                  {isPreviewMode ? (
                    <div className="w-full min-h-[300px] rounded-2xl bg-[#141414] border border-[#6B1D2A]/50 px-5 py-6 space-y-5">
                      <div className="border-b border-white/10 pb-4 text-center">
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#D49FA8] tabular-nums">
                          {selectedNovel?.label} &bull; Bab {(selectedNovel?.chapters.length ?? 0) + 1}
                        </p>
                        <h3 className="font-editorial text-xl font-semibold text-[#F7F5F0] mt-1">
                          {chapterTitle.trim() || 'Judul Bab Pratinjau'}
                        </h3>
                        <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-zinc-400 tabular-nums">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            Estimasi {estimateReadingMinutes(splitChapterParagraphs(chapterContent))} menit baca
                          </span>
                        </p>
                      </div>
                      {paragraphCount === 0 ? (
                        <p className="text-sm text-zinc-500 text-center py-8">
                          Belum ada paragraf yang ditulis untuk dipratinjau.
                        </p>
                      ) : (
                        <article className="font-editorial text-[18px] leading-[1.85] text-[#F7F5F0] space-y-5 max-w-[680px] mx-auto">
                          {splitChapterParagraphs(chapterContent).map((p, idx) => (
                            <p key={idx}>{p}</p>
                          ))}
                        </article>
                      )}
                    </div>
                  ) : (
                    <textarea
                      id="chapter-content"
                      rows={12}
                      value={chapterContent}
                      onChange={(e) => {
                        setChapterContent(e.target.value);
                        setChapterErrors((p) => ({ ...p, contentText: undefined }));
                      }}
                      placeholder="Mulai tulis ceritamu di sini... Tekan Enter untuk paragraf baru."
                      className="w-full min-h-[300px] rounded-2xl bg-[#141414] border border-[#333333] px-4 py-4 font-editorial text-base text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none leading-[1.85] resize-y"
                    />
                  )}
                  {chapterErrors.contentText && (
                    <p className="mt-1 text-xs text-red-400">{chapterErrors.contentText}</p>
                  )}
                </div>

                {/* Live Ready-to-Publish Progress for Selected Novel */}
                {selectedNovel && (
                  <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3.5">
                    {(() => {
                      const existingWords = countNovelWords(selectedNovel, true);
                      const combinedProgress = calculatePublishProgress(existingWords + wordCount);
                      return (
                        <>
                          <div className="flex items-center justify-between text-[11px] mb-1.5">
                            <span className="font-semibold text-[#D49FA8]">
                              Progres Siap Terbit &mdash; {selectedNovel.title}
                            </span>
                            <span className="text-zinc-300 tabular-nums">
                              {combinedProgress.totalWords.toLocaleString('id-ID')} / 20.000 kata ({combinedProgress.percentage}%)
                            </span>
                          </div>
                          <div className="h-2 w-full overflow-hidden rounded-full bg-[#2A2A2A]">
                            <div
                              className="h-full rounded-full bg-[#6B1D2A] transition-all"
                              style={{ width: `${combinedProgress.percentage}%` }}
                            />
                          </div>
                        </>
                      );
                    })()}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={isSavingChapter}
                    onClick={() => handleSaveChapter(true)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-5 py-3 text-sm font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] disabled:opacity-60 cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>{isSavingChapter ? 'Menyimpan...' : 'Simpan Draf'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingChapter}
                    onClick={() => handleSaveChapter(false)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] disabled:opacity-60 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{isSavingChapter ? 'Menerbitkan...' : 'Terbitkan Bab'}</span>
                  </button>
                </div>
              </div>

              {selectedNovel && selectedNovel.chapters.length > 0 && (
                <section className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 space-y-3">
                  <h3 className="text-sm font-bold text-[#F7F5F0]">
                    Daftar Bab — {selectedNovel.title} ({selectedNovel.chapters.length})
                  </h3>
                  <div className="space-y-2">
                    {selectedNovel.chapters.map((chap) => (
                      <div
                        key={chap.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#141414] border border-[#2A2A2A] p-3.5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenChapter(selectedNovel, chap)}
                          className="min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <p className="text-sm font-semibold text-[#F7F5F0] group-hover:text-[#D49FA8] truncate flex items-center gap-2">
                            <span>
                              {formatChapterHeading(chap.chapterNumber, chap.title)}
                            </span>
                            {chap.isDraft && (
                              <span className="rounded bg-zinc-700 px-1.5 py-0.5 text-[10px] font-bold text-zinc-200">
                                DRAF
                              </span>
                            )}
                          </p>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            {chap.releaseDate} &bull; {countWords(chap.content.join(' '))} kata
                          </p>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {chap.isDraft ? (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await onToggleChapterDraft(selectedNovel.id, chap.id, false);
                                if (res.error) setBannerNotice({ message: res.error, isError: true });
                              }}
                              className="rounded-lg bg-[#6B1D2A] px-2.5 py-1.5 text-[11px] font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                            >
                              Terbitkan
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await onToggleChapterDraft(selectedNovel.id, chap.id, true);
                                if (res.error) setBannerNotice({ message: res.error, isError: true });
                              }}
                              className="rounded-lg border border-zinc-700 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:text-white cursor-pointer"
                            >
                              Jadikan Draf
                            </button>
                          )}

                          {confirmDeleteChapterId === chap.id ? (
                            <>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await onDeleteChapter(selectedNovel.id, chap.id);
                                  if (res.error) setBannerNotice({ message: res.error, isError: true });
                                  setConfirmDeleteChapterId(null);
                                }}
                                className="rounded-lg bg-red-700 px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteChapterId(null)}
                                className="rounded-lg border border-zinc-700 px-2 py-1 text-[11px] text-zinc-300 cursor-pointer"
                              >
                                Batal
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteChapterId(chap.id)}
                              aria-label={`Hapus Bab ${chap.chapterNumber}`}
                              className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-red-500/10 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {/* TAB 4: Kurasi Admin (Admin Limena Only) */}
      {isAdmin && activeTab === 'curate' && (
        <section aria-label="Panel Kurasi Konten Admin" className="space-y-6">
          {/* Lightweight Analytics KPI Grid */}
          {(() => {
            const metrics = getAnalyticsSummary();
            const stockItems = analyzeAdminChapterStock(allNovels);
            const lowStockItems = stockItems.filter((s) => s.status !== 'healthy');
            return (
              <>
                <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 space-y-4">
                  <div className="flex items-center gap-2 text-sm font-bold text-[#F7F5F0]">
                    <BarChart3 className="w-4 h-4 text-[#D49FA8]" />
                    <span>Analitik Interaksi Pembaca Ringkas</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                    <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                      <p className="text-[11px] text-zinc-400">Bab Selesai</p>
                      <p className="text-lg font-bold text-[#F7F5F0] mt-0.5 tabular-nums">
                        {metrics.chaptersCompleted}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                      <p className="text-[11px] text-zinc-400">Rata-rata Scroll</p>
                      <p className="text-lg font-bold text-[#F7F5F0] mt-0.5 tabular-nums">
                        {metrics.averageScrollDepth}%
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                      <p className="text-[11px] text-zinc-400">Suka Tercatat</p>
                      <p className="text-lg font-bold text-[#F7F5F0] mt-0.5 tabular-nums">
                        {metrics.totalLikes}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                      <p className="text-[11px] text-zinc-400">Komentar</p>
                      <p className="text-lg font-bold text-[#F7F5F0] mt-0.5 tabular-nums">
                        {metrics.totalComments}
                      </p>
                    </div>
                    <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3">
                      <p className="text-[11px] text-zinc-400">Kartu Kutipan</p>
                      <p className="text-lg font-bold text-[#F7F5F0] mt-0.5 tabular-nums">
                        {metrics.totalQuotesShared}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Checklist Stok Bab Serial */}
                <div className="rounded-2xl bg-[#1F1F1F] border border-[#6B1D2A]/50 p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400" />
                      <h2 className="text-sm font-bold text-[#F7F5F0]">
                        Checklist Stok Bab Serial ({lowStockItems.length} perlu cadangan draf)
                      </h2>
                    </div>
                    <span className="text-[11px] text-zinc-400">
                      Target aman minimal 3 bab draf per serial aktif
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {stockItems.map(({ novel, publishedCount, draftCount, status }) => (
                      <div
                        key={novel.id}
                        className="flex items-center justify-between gap-3 rounded-xl bg-[#141414] border border-[#2A2A2A] p-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                                status === 'critical'
                                  ? 'bg-red-700/90 text-white'
                                  : status === 'low'
                                  ? 'bg-amber-500 text-[#141414]'
                                  : 'bg-emerald-700/80 text-white'
                              }`}
                            >
                              {status === 'critical'
                                ? 'Stok Kritis (0 Draf)'
                                : status === 'low'
                                ? `Menipis (${draftCount} Draf)`
                                : `Stok Aman (${draftCount} Draf)`}
                            </span>
                            <span className="text-[11px] text-zinc-400 tabular-nums">
                              {DAY_LABELS[novel.releaseDay]}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#F7F5F0] truncate mt-1">
                            {novel.title}
                          </p>
                          <p className="text-[11px] text-zinc-400 tabular-nums">
                            {publishedCount} terbit &bull; {draftCount} draf siap rilis
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedNovelId(novel.id);
                            setActiveTab('chapter');
                          }}
                          className="shrink-0 rounded-lg bg-[#6B1D2A] px-2.5 py-1.5 text-[11px] font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                        >
                          + Draf Bab
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </>
            );
          })()}

          <div className="space-y-3">
          {allNovels.map((novel) => (
            <div
              key={novel.id}
              className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-4"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-[10px] mb-1">
                  <span className="rounded bg-[#6B1D2A] px-2 py-0.5 font-bold text-[#F7F5F0]">
                    {novel.label.toUpperCase()}
                  </span>
                  {novel.featuredInHero && (
                    <span className="rounded bg-emerald-700 px-2 py-0.5 font-bold text-white">
                      HERO BERANDA
                    </span>
                  )}
                  {novel.editorPick && (
                    <span className="rounded bg-amber-500 px-2 py-0.5 font-bold text-[#141414]">
                      PILIHAN EDITOR
                    </span>
                  )}
                  <span className="text-zinc-400 text-[11px]">{DAY_LABELS[novel.releaseDay]}</span>
                </div>
                <h3 className="font-editorial text-base font-semibold text-[#F7F5F0] truncate">
                  {novel.title}
                </h3>
                <p className="text-xs text-zinc-400 truncate">
                  {novel.author} &bull; {novel.genre} &bull; {novel.chapters.length} Bab
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={async () => {
                    const res = await onUpdateNovel(novel.id, { featuredInHero: !novel.featuredInHero });
                    if (res.error) setBannerNotice({ message: res.error, isError: true });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    novel.featuredInHero
                      ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0]'
                      : 'bg-[#141414] border-[#333333] text-zinc-300 hover:border-[#6B1D2A]'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  <span>{novel.featuredInHero ? 'Hapus Hero' : 'Tampil Hero'}</span>
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const res = await onUpdateNovel(novel.id, { editorPick: !novel.editorPick });
                    if (res.error) setBannerNotice({ message: res.error, isError: true });
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                    novel.editorPick
                      ? 'bg-amber-500/90 border-amber-500 text-[#141414]'
                      : 'bg-[#141414] border-[#333333] text-zinc-300 hover:border-amber-500'
                  }`}
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>Pilihan Editor</span>
                </button>

                <button
                  type="button"
                  onClick={() => startEditingNovel(novel)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#333333] bg-[#141414] px-3 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>

                {confirmDeleteNovelId === novel.id ? (
                  <>
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await onDeleteNovel(novel.id);
                        if (res.error) setBannerNotice({ message: res.error, isError: true });
                        setConfirmDeleteNovelId(null);
                      }}
                      className="rounded-xl bg-red-700 px-3 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      Yakin Hapus
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteNovelId(null)}
                      className="rounded-xl border border-zinc-700 px-2.5 py-2 text-xs text-zinc-300 cursor-pointer"
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteNovelId(novel.id)}
                    aria-label={`Hapus novel ${novel.title}`}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#333333] bg-[#141414] px-2.5 py-2 text-xs text-zinc-400 hover:text-red-400 hover:border-red-500/60 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
          </div>
        </section>
      )}

      <LimenaPromoCard onOpenSubmit={onOpenSubmit} />
    </div>
  );
};
