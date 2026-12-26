import { updateNovelSEO } from './utils/seo';
import { useEffect, useState, useCallback, useMemo } from 'react';
import { NOVELS_DATA, Novel, Chapter } from './data/novels';
import { Navbar, NavTab } from './components/Navbar';
import { HeroCarousel } from './components/HeroCarousel';
import { TopWeeklyShelf } from './components/TopWeeklyShelf';
import { ScheduleTabs } from './components/ScheduleTabs';
import { GenreFilter } from './components/GenreFilter';
import { LabelFilter } from './components/LabelFilter';
import { NovelCard } from './components/NovelCard';
import { NovelDetail } from './components/NovelDetail';
import { ReaderView } from './components/ReaderView';
import { LibraryView } from './components/LibraryView';
import { WriterStudio, StudioTab } from './components/WriterStudio';
import { SearchView } from './components/SearchView';
import { LimenaPromoCard } from './components/LimenaPromoCard';
import { SubmitStoryModal } from './components/SubmitStoryModal';
import { AuthModal, type AuthMode } from './components/AuthModal';
import { ContinueReadingBanner } from './components/ContinueReadingBanner';
import { ThematicShelves } from './components/ThematicShelves';
import { SkeletonGrid } from './components/SkeletonCard';
import { filterNovels } from './utils/filtering';
import { filterPubliclyEligibleNovels, getNovelPublicEligibility } from './utils/eligibility';
import { getLocalReadingHistory } from './utils/storage';
import type { SafeUser } from './utils/auth';
import {
  isSupabaseConfigured,
  supabase,
  supabaseUrlHost,
  SUPABASE_NOT_CONFIGURED_MESSAGE,
} from './lib/supabase';
import {
  getActiveSessionUser,
  fetchUserProfile,
  signOutFromSupabase,
  fetchAllOnlineNovels,
  insertNovelOnline,
  updateNovelOnline,
  deleteNovelOnline,
  insertChapterOnline,
  updateChapterStatusOnline,
  deleteChapterOnline,
  fetchReadingHistoryOnline,
  getAuthorTotalFollowersOnline,
  filterVisibleChapters,
  type CatalogDebugInfo,
  type OnlineReadingHistoryItem,
} from './services/supabaseDb';
import {
  NewNovelInput,
  NewChapterInput,
  createCommunityNovel,
  appendChapterToNovel,
} from './utils/writer';
import { Calendar, BookMarked, Layers, WifiOff, X } from 'lucide-react';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>('home');
  const [selectedLabel, setSelectedLabel] = useState<string>('Semua');
  const [selectedDay, setSelectedDay] = useState<string>('Sen');
  const [selectedGenre, setSelectedGenre] = useState<string>('Semua');
  const [selectedNovelId, setSelectedNovelId] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [writerNovelId, setWriterNovelId] = useState<string | null>(null);
  const [writerInitialTab, setWriterInitialTab] = useState<StudioTab>('works');
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('login');
  const [submitDefaultPurpose, setSubmitDefaultPurpose] = useState<string>('Serial di Limenatoon');
  const [submissionVersion, setSubmissionVersion] = useState(0);

  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);
  const [onlineNovels, setOnlineNovels] = useState<Novel[]>([]);
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(isSupabaseConfigured);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogDebugInfo, setCatalogDebugInfo] = useState<CatalogDebugInfo | null>(null);
  const [dismissedSyncToast, setDismissedSyncToast] = useState(false);

  useEffect(() => {
    const activeNovel = selectedNovelId
      ? onlineNovels.find((n) => n.id === selectedNovelId) || null
      : null;
    updateNovelSEO(activeNovel);
  }, [selectedNovelId, onlineNovels]);
  const [readingHistory, setReadingHistory] = useState<OnlineReadingHistoryItem[]>([]);
  const [historyRevision, setHistoryRevision] = useState(0);
  const [totalFollowers, setTotalFollowers] = useState<number>(0);

  const loadCatalog = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setCatalogDebugInfo({
        rawNovelsCount: 0,
        rawChaptersCount: 0,
        mappedNovelsCount: 0,
        supabaseConfigured: false,
        supabaseUrlHost,
      });
      setCatalogError(
        'Supabase client belum terkonfigurasi. Pastikan VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY tersedia di environment build.'
      );
      setIsLoadingCatalog(false);
      return;
    }
    setIsLoadingCatalog(true);
    try {
      const { novels, error, debugInfo } = await fetchAllOnlineNovels();
      setCatalogDebugInfo(debugInfo);
      setOnlineNovels(novels);
      setCatalogError(error ?? null);
      setDismissedSyncToast(false);
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan tak terduga saat memuat katalog novel.';
      setCatalogError(message);
      setCatalogDebugInfo({
        rawNovelsCount: 0,
        rawChaptersCount: 0,
        mappedNovelsCount: 0,
        supabaseConfigured: isSupabaseConfigured,
        supabaseUrlHost,
      });
      setOnlineNovels([]);
      setDismissedSyncToast(false);
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  const refreshUserLibrary = useCallback(async (user: SafeUser | null) => {
    if (!isSupabaseConfigured || !user) {
      setReadingHistory([]);
      setTotalFollowers(0);
      return;
    }
    const [historyRes, followers] = await Promise.all([
      fetchReadingHistoryOnline(user.id),
      getAuthorTotalFollowersOnline(user),
    ]);
    setReadingHistory(historyRes.items);
    setTotalFollowers(followers);
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    let mounted = true;
    (async () => {
      const [sessionUser] = await Promise.all([getActiveSessionUser(), loadCatalog()]);
      if (!mounted) return;
      setCurrentUser(sessionUser);
      await refreshUserLibrary(sessionUser);
    })();

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'INITIAL_SESSION') return;
      if (!session?.user) {
        setCurrentUser(null);
        setReadingHistory([]);
        setTotalFollowers(0);
        void loadCatalog();
        return;
      }
      const userId = session.user.id;
      const email = session.user.email ?? '';
      void (async () => {
        const profile = await fetchUserProfile(userId, email);
        if (!mounted) return;
        const resolved = profile ?? (await getActiveSessionUser());
        setCurrentUser(resolved);
        await Promise.all([refreshUserLibrary(resolved), loadCatalog()]);
      })();
    });

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadCatalog, refreshUserLibrary]);

  useEffect(() => {
    void refreshUserLibrary(currentUser);
  }, [currentUser, refreshUserLibrary]);

  const allNovels = useMemo(
    () => (isSupabaseConfigured ? onlineNovels : NOVELS_DATA),
    [onlineNovels]
  );

  const publicNovels = useMemo(
    () => filterPubliclyEligibleNovels(allNovels),
    [allNovels]
  );

  const eligibilityBreakdown = useMemo(() => {
    let statusFailed = 0;
    let coverFailed = 0;
    let chaptersFailed = 0;
    allNovels.forEach((n) => {
      const res = getNovelPublicEligibility(n);
      if (!res.statusOk) statusFailed += 1;
      if (!res.coverOk) coverFailed += 1;
      if (!res.chaptersOk) chaptersFailed += 1;
    });
    return { statusFailed, coverFailed, chaptersFailed };
  }, [allNovels]);

  const effectiveHistory = useMemo(() => {
    if (isSupabaseConfigured && currentUser) return readingHistory;
    if (readingHistory.length > 0) return readingHistory;
    return historyRevision >= 0 ? getLocalReadingHistory() : [];
  }, [currentUser, readingHistory, historyRevision]);

  const communityNovels = useMemo(() => {
    if (!currentUser) return [];
    if (currentUser.role === 'admin') return allNovels;
    return allNovels.filter(
      (n) =>
        n.authorId === currentUser.id ||
        (n.authorUsername && n.authorUsername === currentUser.username)
    );
  }, [allNovels, currentUser]);

  const selectedNovel = useMemo(
    () => (selectedNovelId ? allNovels.find((n) => n.id === selectedNovelId) ?? null : null),
    [allNovels, selectedNovelId]
  );

  const selectedChapter = useMemo(() => {
    if (!selectedNovel || !selectedChapterId) return null;
    return selectedNovel.chapters.find((c) => c.id === selectedChapterId) ?? null;
  }, [selectedNovel, selectedChapterId]);

  const syncFromHash = useCallback(() => {
    const hash = window.location.hash.replace(/^#\/?/, '').trim();
    if (!hash || hash === 'home') {
      setCurrentTab('home');
      setSelectedNovelId(null);
      setSelectedChapterId(null);
      return;
    }
    if (hash === 'jadwal') {
      setCurrentTab('schedule');
      setSelectedNovelId(null);
      setSelectedChapterId(null);
      return;
    }
    if (hash === 'tulis') {
      setCurrentTab('write');
      setSelectedNovelId(null);
      setSelectedChapterId(null);
      return;
    }
    if (hash === 'pustaka') {
      setCurrentTab('library');
      setSelectedNovelId(null);
      setSelectedChapterId(null);
      return;
    }
    if (hash.startsWith('novel/')) {
      const novelId = hash.slice('novel/'.length);
      setSelectedNovelId(novelId);
      setSelectedChapterId(null);
      return;
    }
    if (hash.startsWith('baca/')) {
      const parts = hash.slice('baca/'.length).split('/');
      const [novelId, chapterId] = parts;
      setSelectedNovelId(novelId ?? null);
      setSelectedChapterId(chapterId ?? null);
    }
  }, []);

  useEffect(() => {
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, [syncFromHash]);

  const navigateTab = (tab: NavTab) => {
    setCurrentTab(tab);
    setSelectedNovelId(null);
    setSelectedChapterId(null);
    const hashMap: Record<NavTab, string> = {
      home: '#home',
      schedule: '#jadwal',
      write: '#tulis',
      library: '#pustaka',
    };
    window.location.hash = hashMap[tab];
    window.scrollTo({ top: 0 });
  };

  const openNovel = (novel: Novel) => {
    setSelectedNovelId(novel.id);
    setSelectedChapterId(null);
    window.location.hash = `#novel/${novel.id}`;
  };

  const openChapter = (novel: Novel, chapter: Chapter) => {
    setSelectedNovelId(novel.id);
    setSelectedChapterId(chapter.id);
    window.location.hash = `#baca/${novel.id}/${chapter.id}`;
  };

  const openWriter = (novelId?: string, tab: StudioTab = 'chapter') => {
    setWriterNovelId(novelId ?? null);
    setWriterInitialTab(tab);
    navigateTab('write');
  };

  const openSubmitModal = (defaultPurpose = 'Serial di Limenatoon') => {
    setSubmitDefaultPurpose(defaultPurpose);
    setIsSubmitOpen(true);
  };

  const openAuthModal = (mode: AuthMode = 'login') => {
    setAuthModalMode(mode);
    setIsAuthOpen(true);
  };

  const handleLogout = () => {
    void signOutFromSupabase();
    setCurrentUser(null);
    setReadingHistory([]);
    setTotalFollowers(0);
  };

  const handleCreateNovel = async (
    input: NewNovelInput
  ): Promise<{ novel?: Novel; error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const existingIds = allNovels.map((n) => n.id);
    const created = createCommunityNovel(input, existingIds);
    const { novel: savedNovel, error } = await insertNovelOnline(created);
    if (error) return { error };
    await loadCatalog();
    return { novel: savedNovel ?? created };
  };

  const handleUpdateNovel = async (
    novelId: string,
    patch: Partial<Novel>
  ): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const { error } = await updateNovelOnline(novelId, patch);
    if (error) return { error };
    await loadCatalog();
    return {};
  };

  const handlePublishChapter = async (
    novelId: string,
    input: NewChapterInput
  ): Promise<{ chapter?: Chapter; error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const target = allNovels.find((n) => n.id === novelId);
    if (!target) return { error: 'Novel tidak ditemukan.' };
    const { chapter } = appendChapterToNovel(target, input);
    const { error } = await insertChapterOnline(novelId, chapter, currentUser?.id);
    if (error) return { error };
    const statusUpdateRes = await updateNovelOnline(novelId, {
      status: chapter.isDraft ? target.status : 'UP',
    });
    if (statusUpdateRes.error) {
      await loadCatalog();
      return { chapter, error: statusUpdateRes.error };
    }
    await loadCatalog();
    return { chapter };
  };

  const handleToggleChapterDraft = async (
    _novelId: string,
    chapterId: string,
    isDraft: boolean
  ): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const { error } = await updateChapterStatusOnline(chapterId, isDraft);
    if (error) return { error };
    await loadCatalog();
    return {};
  };

  const handleDeleteNovel = async (novelId: string): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const { error } = await deleteNovelOnline(novelId);
    if (error) return { error };
    if (writerNovelId === novelId) setWriterNovelId(null);
    if (selectedNovelId === novelId) {
      setSelectedNovelId(null);
      setSelectedChapterId(null);
    }
    await loadCatalog();
    return {};
  };

  const handleDeleteChapter = async (
    _novelId: string,
    chapterId: string
  ): Promise<{ error?: string }> => {
    if (!isSupabaseConfigured) {
      return { error: SUPABASE_NOT_CONFIGURED_MESSAGE };
    }
    const { error } = await deleteChapterOnline(chapterId);
    if (error) return { error };
    await loadCatalog();
    return {};
  };

  const homeLabelCounts = {
    Semua: publicNovels.length,
    Originals: publicNovels.filter((n) => n.label === 'Originals').length,
    'Karya Komunitas': publicNovels.filter((n) => n.label === 'Karya Komunitas').length,
  };

  const dayNovels = publicNovels.filter((n) => n.releaseDay === selectedDay);
  const scheduleLabelCounts = {
    Semua: dayNovels.length,
    Originals: dayNovels.filter((n) => n.label === 'Originals').length,
    'Karya Komunitas': dayNovels.filter((n) => n.label === 'Karya Komunitas').length,
  };

  const homeFiltered = filterNovels(publicNovels, {
    label: selectedLabel,
    genre: selectedGenre,
  });

  const scheduleFiltered = filterNovels(publicNovels, {
    label: selectedLabel,
    genre: selectedGenre,
    day: selectedDay,
  });

  const renderMainView = () => {
    if (selectedNovel && selectedChapter) {
      const isAdmin = currentUser?.role === 'admin';
      const isOwner = Boolean(
        currentUser &&
          ((selectedNovel.authorId && selectedNovel.authorId === currentUser.id) ||
            (selectedNovel.authorUsername &&
              selectedNovel.authorUsername === currentUser.username))
      );
      const canManage = isAdmin || isOwner;
      const eligibility = getNovelPublicEligibility(selectedNovel);
      const visibleChapters = filterVisibleChapters(
        selectedNovel.chapters,
        currentUser,
        selectedNovel.authorId,
        selectedNovel.authorUsername
      );
      const canReadChapter = canManage
        ? visibleChapters.some((c) => c.id === selectedChapter.id)
        : eligibility.eligible &&
          eligibility.consecutiveValidChapters.some((c) => c.id === selectedChapter.id);

      if (canReadChapter) {
        return (
          <ReaderView
            novel={selectedNovel}
            chapter={selectedChapter}
            currentUser={currentUser}
            onOpenAuth={() => openAuthModal('login')}
            onBackToDetail={() => openNovel(selectedNovel)}
            onSelectChapter={openChapter}
            onOpenSubmit={openSubmitModal}
            onHistoryUpdated={() => {
              setHistoryRevision((v) => v + 1);
              void refreshUserLibrary(currentUser);
            }}
          />
        );
      }
    }

    if (selectedNovel) {
      return (
        <NovelDetail
          novel={selectedNovel}
          currentUser={currentUser}
          lastRead={effectiveHistory.find((h) => h.novelId === selectedNovel.id)}
          onOpenAuth={() => openAuthModal('login')}
          onBack={() => navigateTab(currentTab)}
          onSelectChapter={openChapter}
          onOpenSubmit={openSubmitModal}
          onOpenWriter={(id, tab) => openWriter(id, tab ?? 'chapter')}
        />
      );
    }

    return (
      <div className="min-h-screen bg-[#141414] text-[#F7F5F0] overflow-x-clip">
        <Navbar
          currentTab={currentTab}
          currentUser={currentUser}
          onSelectTab={navigateTab}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenAuth={() => openAuthModal('login')}
        />

        <main className="mx-auto max-w-7xl px-4 py-4 sm:px-6 pb-28">
          {!isLoadingCatalog &&
            !dismissedSyncToast &&
            (Boolean(catalogError) ||
              (currentTab === 'schedule' ? scheduleFiltered.length === 0 : homeFiltered.length === 0)) && (() => {
              const displayedCount =
                currentTab === 'schedule' ? scheduleFiltered.length : homeFiltered.length;
              const rawNovelsCount = catalogDebugInfo?.rawNovelsCount ?? 0;
              const rawChaptersCount = catalogDebugInfo?.rawChaptersCount ?? 0;
              const mappedNovelsCount = catalogDebugInfo?.mappedNovelsCount ?? allNovels.length;
              const configured = catalogDebugInfo?.supabaseConfigured ?? isSupabaseConfigured;
              const host = catalogDebugInfo?.supabaseUrlHost ?? supabaseUrlHost;
              return (
                <div
                  role="alert"
                  className="mb-4 flex flex-col gap-3 rounded-xl bg-[#2A171A] border border-[#6B1D2A] px-4 py-3 text-xs text-[#F7F5F0]"
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <WifiOff className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div className="min-w-0 space-y-1">
                        <p className="font-semibold text-red-200 leading-snug break-words">
                          {catalogError
                            ? catalogError
                            : 'Katalog menampilkan 0 novel setelah filter publik diterapkan.'}
                        </p>
                        <div className="text-[11px] text-zinc-300 leading-relaxed space-y-0.5 tabular-nums break-words">
                          <p>
                            Supabase:{' '}
                            <strong className={configured ? 'text-emerald-300' : 'text-red-300'}>
                              {configured ? 'terkonfigurasi' : 'tidak terkonfigurasi'}
                            </strong>
                            {host ? ` (${host})` : ''}
                          </p>
                          <p>
                            Baris mentah: novels={rawNovelsCount}, chapters={rawChaptersCount} &bull; Dipetakan={mappedNovelsCount} &bull; Lolos filter UI={displayedCount}
                          </p>
                          {mappedNovelsCount > 0 && publicNovels.length === 0 && (
                            <p className="text-amber-200">
                              Penyaring publik: status draft/rejected ({eligibilityBreakdown.statusFailed}), tanpa cover ({eligibilityBreakdown.coverFailed}), belum ada bab terbit ({eligibilityBreakdown.chaptersFailed}).
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDismissedSyncToast(true)}
                      aria-label="Tutup pemberitahuan sinkronisasi"
                      className="p-1 text-zinc-400 hover:text-white shrink-0 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void loadCatalog()}
                      className="rounded-lg bg-[#6B1D2A] px-3 py-1.5 text-[11px] font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
                    >
                      Muat Ulang
                    </button>
                  </div>
                </div>
              );
            })()}

          {currentTab === 'home' && (
            <>
              <ContinueReadingBanner
                novels={publicNovels}
                readingHistory={effectiveHistory}
                onSelectChapter={openChapter}
                onSelectNovel={openNovel}
              />

              <HeroCarousel novels={publicNovels} onSelectNovel={openNovel} />

              {/* Top Limenatoon Minggu Ini Horizontal Shelf */}
              <TopWeeklyShelf novels={publicNovels} onSelectNovel={openNovel} />

              {/* Spotlight Komunitas Mingguan & Rak Tematik */}
              <ThematicShelves
                novels={publicNovels}
                onSelectNovel={openNovel}
                onOpenWrite={() => navigateTab('write')}
              />

              {/* Quick Schedule Row */}
              <div className="mt-8 mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#D49FA8]" />
                  <h2 className="text-lg font-bold text-[#F7F5F0] tracking-tight">
                    Jadwal Rilis Harian
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTab('schedule')}
                  className="text-xs font-semibold text-[#D49FA8] hover:text-[#F7F5F0] hover:underline cursor-pointer"
                >
                  Lihat Semua &rarr;
                </button>
              </div>
              <ScheduleTabs
                selectedDay={selectedDay}
                onSelectDay={(day) => {
                  setSelectedDay(day);
                  navigateTab('schedule');
                }}
              />

              {/* Label Filter + Genre Filter */}
              <section className="mt-8 space-y-4" aria-label="Filter Katalog">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Layers className="w-4 h-4 text-[#D49FA8]" />
                    <h2 className="text-base font-bold text-[#F7F5F0]">
                      Lini Karya Gratis
                    </h2>
                  </div>
                  <LabelFilter
                    selectedLabel={selectedLabel}
                    onSelectLabel={setSelectedLabel}
                    counts={homeLabelCounts}
                  />
                </div>

                <GenreFilter
                  selectedGenre={selectedGenre}
                  onSelectGenre={setSelectedGenre}
                />
              </section>

              {/* Novel Grid */}
              <section className="mt-2">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2">
                    <BookMarked className="w-4 h-4 text-[#D49FA8]" />
                    <span>
                      {selectedLabel === 'Semua'
                        ? 'Semua Bacaan Gratis'
                        : selectedLabel === 'Originals'
                        ? 'Limenatoon Originals'
                        : 'Karya Komunitas'}
                    </span>
                  </h3>
                  <span className="text-xs text-zinc-400 tabular-nums">
                    {homeFiltered.length} judul
                  </span>
                </div>

                {isLoadingCatalog ? (
                  <SkeletonGrid count={10} />
                ) : homeFiltered.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
                    <BookMarked className="w-10 h-10 text-zinc-500 mb-3" />
                    <h4 className="text-base font-bold text-[#F7F5F0]">
                      {selectedLabel === 'Karya Komunitas'
                        ? 'Belum Ada Karya Komunitas'
                        : 'Belum Ada Karya di Filter Ini'}
                    </h4>
                    <p className="text-sm text-zinc-400 mt-1 max-w-sm">
                      {selectedLabel === 'Karya Komunitas'
                        ? 'Jadilah penulis pertama yang menerbitkan cerita gratis di Studio Penulis Limenatoon.'
                        : 'Coba ubah pilihan lini karya atau genre untuk melihat judul lainnya.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedLabel === 'Karya Komunitas') {
                          navigateTab('write');
                        } else {
                          setSelectedLabel('Semua');
                          setSelectedGenre('Semua');
                        }
                      }}
                      className="mt-4 rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors cursor-pointer"
                    >
                      {selectedLabel === 'Karya Komunitas' ? 'Mulai Menulis Gratis' : 'Reset Filter'}
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
                    {homeFiltered.map((novel) => (
                      <NovelCard
                        key={novel.id}
                        novel={novel}
                        onClick={() => openNovel(novel)}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Soft-Selling Banner */}
              <LimenaPromoCard onOpenSubmit={openSubmitModal} />
            </>
          )}

          {currentTab === 'schedule' && (
            <div className="py-2">
              <div className="mb-5">
                <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F7F5F0]">
                  Jadwal Rilis Limenatoon
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Semua bacaan 100% gratis. Pilih hari rilis, lini karya, dan genre favorit Anda.
                </p>
              </div>

              <ScheduleTabs
                selectedDay={selectedDay}
                onSelectDay={setSelectedDay}
              />

              <div className="mt-5 mb-3">
                <LabelFilter
                  selectedLabel={selectedLabel}
                  onSelectLabel={setSelectedLabel}
                  counts={scheduleLabelCounts}
                />
              </div>

              <div className="mt-3">
                <GenreFilter
                  selectedGenre={selectedGenre}
                  onSelectGenre={setSelectedGenre}
                />
              </div>

              {isLoadingCatalog ? (
                <div className="mt-4">
                  <SkeletonGrid count={5} />
                </div>
              ) : scheduleFiltered.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6 mt-4">
                  <Calendar className="w-10 h-10 text-zinc-500 mb-3" />
                  <h3 className="text-base font-bold text-[#F7F5F0]">
                    Tidak Ada Judul untuk Kombinasi Ini
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">
                    Pilih hari lain atau tampilkan semua lini karya &amp; genre.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedLabel('Semua');
                      setSelectedGenre('Semua');
                    }}
                    className="mt-4 rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors cursor-pointer"
                  >
                    Tampilkan Semua di Hari Ini
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6 mt-4">
                  {scheduleFiltered.map((novel) => (
                    <NovelCard
                      key={novel.id}
                      novel={novel}
                      onClick={() => openNovel(novel)}
                    />
                  ))}
                </div>
              )}

              <LimenaPromoCard onOpenSubmit={openSubmitModal} />
            </div>
          )}

          {currentTab === 'write' && (
            <WriterStudio
              key={`${writerNovelId ?? 'studio'}-${writerInitialTab}-${currentUser?.id ?? 'guest'}`}
              currentUser={currentUser}
              allNovels={allNovels}
              communityNovels={communityNovels}
              initialSelectedNovelId={writerNovelId}
              initialTab={writerInitialTab}
              onOpenAuth={() => openAuthModal('login')}
              onCreateNovel={handleCreateNovel}
              onUpdateNovel={handleUpdateNovel}
              onPublishChapter={handlePublishChapter}
              onToggleChapterDraft={handleToggleChapterDraft}
              onDeleteNovel={handleDeleteNovel}
              onDeleteChapter={handleDeleteChapter}
              onOpenNovel={openNovel}
              onOpenChapter={openChapter}
              onOpenSubmit={openSubmitModal}
            />
          )}

          {currentTab === 'library' && (
            <div className="py-2">
              <div className="mb-5">
                <h1 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#F7F5F0]">
                  Pustaka &amp; Akun
                </h1>
                <p className="text-sm text-zinc-400 mt-1">
                  Kelola profil pembaca/penulis, histori baca, karya tulis, dan unduhan naskah secara gratis.
                </p>
              </div>

              <LibraryView
                novels={allNovels}
                currentUser={currentUser}
                readingHistory={effectiveHistory}
                totalFollowers={totalFollowers}
                submissionVersion={submissionVersion}
                onOpenAuth={() => openAuthModal('login')}
                onOpenAdminPortal={() => openAuthModal('register_admin')}
                onLogout={handleLogout}
                onUserUpdated={setCurrentUser}
                onSelectNovel={openNovel}
                onSelectChapterByHistory={(novel, chapterId) => {
                  const chap =
                    novel.chapters.find((c) => c.id === chapterId) || novel.chapters[0];
                  if (chap) {
                    openChapter(novel, chap);
                  } else {
                    openNovel(novel);
                  }
                }}
                onOpenWriter={(id, tab) => openWriter(id, tab ?? 'chapter')}
                onOpenSubmit={openSubmitModal}
              />
            </div>
          )}
        </main>
      </div>
    );
  };

  return (
    <>
      {renderMainView()}

      {isSearchOpen && (
        <SearchView
          novels={publicNovels}
          isLoading={isLoadingCatalog}
          onClose={() => setIsSearchOpen(false)}
          onSelectNovel={openNovel}
        />
      )}

      <AuthModal
        isOpen={isAuthOpen}
        initialMode={authModalMode}
        currentUser={currentUser}
        onClose={() => setIsAuthOpen(false)}
        onAuthenticated={(user) => {
          setCurrentUser(user);
          void Promise.all([refreshUserLibrary(user), loadCatalog()]);
        }}
      />

      <SubmitStoryModal
        isOpen={isSubmitOpen}
        defaultPurpose={submitDefaultPurpose}
        currentUserId={currentUser?.id ?? null}
        onClose={() => setIsSubmitOpen(false)}
        onSubmitted={() => setSubmissionVersion((v) => v + 1)}
      />
    </>
  );
}
