import React, { useEffect, useState } from 'react';
import { Novel, LIMENA_WEBSITE_URL } from '../data/novels';
import {
  getBookmarks,
  getStorySubmissions,
} from '../utils/storage';
import {
  updateUserSaweriaUrlOnline,
  type OnlineReadingHistoryItem,
} from '../services/supabaseDb';
import {
  countNovelWords,
  calculatePublishProgress,
  exportNovelToTxt,
} from '../utils/writer';
import { validateSaweriaUrl, type SafeUser } from '../utils/auth';
import { NovelCard } from './NovelCard';
import {
  Bookmark,
  Clock,
  BookOpen,
  FileText,
  PenTool,
  Download,
  Edit3,
  Plus,
  LogOut,
  LogIn,
  ShieldCheck,
  User,
  Award,
  ExternalLink,
} from 'lucide-react';
import { CoverImage } from './CoverImage';
import { PWAInstallButton } from './PWAInstallButton';
import { AdminReviewQueue } from './AdminReviewQueue';
import { formatChapterHeading } from '../utils/eligibility';

interface LibraryViewProps {
  novels: Novel[];
  currentUser: SafeUser | null;
  readingHistory: OnlineReadingHistoryItem[];
  totalFollowers: number;
  submissionVersion: number;
  onOpenAuth: () => void;
  onOpenAdminPortal: () => void;
  onLogout: () => void;
  onUserUpdated?: (user: SafeUser) => void;
  onSelectNovel: (novel: Novel) => void;
  onSelectChapterByHistory: (novel: Novel, chapterId: string) => void;
  onOpenWriter: (novelId?: string, tab?: 'create' | 'chapter') => void;
  onOpenSubmit: (defaultPurpose?: string) => void;
}

export const LibraryView: React.FC<LibraryViewProps> = ({
  novels,
  currentUser,
  readingHistory,
  totalFollowers,
  submissionVersion,
  onOpenAuth,
  onOpenAdminPortal,
  onLogout,
  onUserUpdated,
  onSelectNovel,
  onSelectChapterByHistory,
  onOpenWriter,
  onOpenSubmit,
}) => {
  const [subTab, setSubTab] = useState<'history' | 'myworks' | 'review'>('history');
  const [saweriaInput, setSaweriaInput] = useState(currentUser?.saweriaUrl ?? '');
  const [saweriaSaving, setSaweriaSaving] = useState(false);
  const [saweriaError, setSaweriaError] = useState<string | null>(null);
  const [saweriaSaved, setSaweriaSaved] = useState(false);

  useEffect(() => {
    setSaweriaInput(currentUser?.saweriaUrl ?? '');
    setSaweriaError(null);
    setSaweriaSaved(false);
  }, [currentUser?.id, currentUser?.saweriaUrl]);

  const handleSaveSaweria = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const validationError = validateSaweriaUrl(saweriaInput);
    if (validationError) {
      setSaweriaError(validationError);
      setSaweriaSaved(false);
      return;
    }

    setSaweriaSaving(true);
    setSaweriaError(null);
    setSaweriaSaved(false);

    const res = await updateUserSaweriaUrlOnline(saweriaInput);
    setSaweriaSaving(false);

    if (res.error) {
      setSaweriaError(res.error);
      return;
    }

    const updatedUrl = res.saweriaUrl ?? null;
    setSaweriaInput(updatedUrl ?? '');
    setSaweriaSaved(true);
    onUserUpdated?.({
      ...currentUser,
      saweriaUrl: updatedUrl,
    });
  };

  const bookmarkedIds = getBookmarks();
  const historyItems: OnlineReadingHistoryItem[] = readingHistory;
  const submissions = submissionVersion >= 0 ? getStorySubmissions() : [];

  const myWorks = currentUser
    ? novels.filter(
        (n) =>
          n.authorId === currentUser.id ||
          (n.authorUsername && n.authorUsername === currentUser.username)
      )
    : [];

  const bookmarkedNovels = novels.filter((n) => bookmarkedIds.includes(n.id));

  const handleDownloadTxt = (novel: Novel) => {
    const content = exportNovelToTxt(novel);
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${novel.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="py-2 pb-16">
      {/* Account Profile Card or Login Banner */}
      {currentUser ? (
        <section
          aria-label="Profil Akun"
          className="mb-6 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 shadow-xl"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#6B1D2A] text-xl font-bold text-[#F7F5F0] shadow-md">
                {currentUser.role === 'admin' ? (
                  <ShieldCheck className="w-7 h-7" />
                ) : (
                  currentUser.fullName.charAt(0).toUpperCase()
                )}
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F7F5F0] truncate">
                    {currentUser.fullName}
                  </h2>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      currentUser.role === 'admin'
                        ? 'bg-[#6B1D2A] text-[#F7F5F0]'
                        : 'bg-[#6B1D2A]/25 border border-[#6B1D2A] text-[#D49FA8]'
                    }`}
                  >
                    {currentUser.role === 'admin' ? 'Admin Limena' : 'Member'}
                  </span>
                </div>
                <p className="text-xs text-zinc-400 mt-0.5 truncate">
                  @{currentUser.username} &bull; {currentUser.email}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-4 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Keluar</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-3 mt-5 pt-4 border-t border-[#2A2A2A]">
            <div className="rounded-xl bg-[#141414] p-3 text-center">
              <p className="text-lg font-bold text-[#F7F5F0] tabular-nums">{myWorks.length}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Novel Ditulis</p>
            </div>
            <div className="rounded-xl bg-[#141414] p-3 text-center">
              <p className="text-lg font-bold text-[#F7F5F0] tabular-nums">{historyItems.length}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Histori Baca</p>
            </div>
            <div className="rounded-xl bg-[#141414] p-3 text-center">
              <p className="text-lg font-bold text-[#F7F5F0] tabular-nums">{totalFollowers}</p>
              <p className="text-[11px] text-zinc-400 mt-0.5">Total Pengikut</p>
            </div>
          </div>

          <form
            onSubmit={handleSaveSaweria}
            className="mt-4 pt-4 border-t border-[#2A2A2A] space-y-2"
          >
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="saweria-url-input"
                className="text-xs font-semibold text-[#F7F5F0]"
              >
                Link Saweria{' '}
                <span className="font-normal text-zinc-400">(opsional)</span>
              </label>
              {saweriaSaved && (
                <span className="text-[11px] font-medium text-emerald-300">
                  Tersimpan
                </span>
              )}
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="saweria-url-input"
                type="url"
                value={saweriaInput}
                onChange={(e) => {
                  setSaweriaInput(e.target.value);
                  if (saweriaError) setSaweriaError(null);
                  if (saweriaSaved) setSaweriaSaved(false);
                }}
                placeholder="https://saweria.co/username"
                className="flex-1 rounded-xl border border-[#2A2A2A] bg-[#141414] px-3.5 py-2 text-xs text-[#F7F5F0] placeholder-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={saweriaSaving}
                className="inline-flex items-center justify-center rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-60 transition-colors shrink-0 cursor-pointer"
              >
                {saweriaSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
            {saweriaError && (
              <p role="alert" className="text-[11px] text-red-300">
                {saweriaError}
              </p>
            )}
          </form>
        </section>
      ) : (
        <section
          aria-label="Akses Akun"
          className="mb-6 rounded-2xl bg-[#1F1F1F] border border-[#6B1D2A]/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg"
        >
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A]/25 border border-[#6B1D2A]/60 text-[#D49FA8]">
              <User className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#F7F5F0]">
                Simpan Progres &amp; Mulai Menulis Gratis
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 leading-relaxed">
                Masuk atau daftar akun Pembaca/Penulis (atau Admin Limena) agar histori baca, karya tulis, draf, dan komentar tersimpan rapi pada akunmu.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAuth}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors shrink-0 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Masuk / Daftar Akun</span>
          </button>
        </section>
      )}

          <div className="flex flex-wrap items-center gap-3 border-b border-[#2A2A2A] pb-4 mb-6">
        <button
          type="button"
          onClick={() => setSubTab('history')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer tabular-nums ${
            subTab === 'history'
              ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
              : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Histori Baca ({historyItems.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('myworks')}
          className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer tabular-nums ${
            subTab === 'myworks'
              ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
              : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
          }`}
        >
          <PenTool className="w-4 h-4" />
          <span>Karya Saya ({myWorks.length})</span>
        </button>
        {currentUser?.role === 'admin' && (
          <button
            type="button"
            onClick={() => setSubTab('review')}
            className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer tabular-nums ${
              subTab === 'review'
                ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
                : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:text-[#F7F5F0]'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Antrean Review ({novels.filter((n) => n.rawStatus === 'draft' || (n as any).status === 'draft' || !n.status).length})</span>
          </button>
        )}
      </div>

      {/* Sub-Tab Content */}
      {subTab === 'review' && currentUser?.role === 'admin' ? (
        <AdminReviewQueue novels={novels} onCatalogUpdated={() => window.location.reload()} onOpenNovel={onSelectNovel} />
      ) : subTab === 'history' ? (
        historyItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
            <Clock className="w-10 h-10 text-zinc-500 mb-3" />
            <h3 className="text-base font-bold text-[#F7F5F0]">Belum Ada Histori Baca</h3>
            <p className="text-sm text-zinc-400 mt-1 max-w-sm">
              Mulai membaca bab apa pun secara gratis dan progres bacaan terakhir akan otomatis tersimpan.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-w-3xl">
            {historyItems.map((item) => {
              const novel = novels.find((n) => n.id === item.novelId);
              if (!novel) return null;
              return (
                <div
                  key={item.novelId}
                  className="flex items-center justify-between gap-4 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-4 shadow-md hover:border-zinc-600 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onSelectNovel(novel)}
                    className="flex items-center gap-4 text-left cursor-pointer flex-1 min-w-0"
                  >
                    <div className="w-12 h-16 shrink-0 rounded-lg overflow-hidden shadow">
                      <CoverImage
                        src={novel.coverImage}
                        alt={novel.title}
                        author={novel.author}
                        compact
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#F7F5F0] hover:text-[#D49FA8] transition-colors truncate">
                        {novel.title}
                      </h3>
                      <p className="text-xs text-[#D49FA8] font-medium mt-1 truncate">
                        {formatChapterHeading(item.chapterNumber, item.chapterTitle)}
                      </p>
                      <span className="text-[11px] text-zinc-400 mt-0.5 block">
                        Terakhir dibaca:{' '}
                        {new Date(item.updatedAt).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectChapterByHistory(novel, item.chapterId)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-3.5 py-2.5 text-xs font-semibold text-[#F7F5F0] shadow hover:bg-[#4A121C] transition-colors shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Lanjut Bab {item.chapterNumber}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )
      ) : !currentUser ? (
        <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
          <PenTool className="w-10 h-10 text-[#D49FA8] mb-3" />
          <h3 className="text-base font-bold text-[#F7F5F0]">
            Masuk untuk Mengelola Karya Saya
          </h3>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm">
            Setiap novel, draf bab, progres Siap Terbit 20.000 kata, dan unduhan naskah terikat ke akunmu.
          </p>
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Masuk / Daftar Akun</span>
          </button>
        </div>
      ) : myWorks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
          <PenTool className="w-10 h-10 text-zinc-500 mb-3" />
          <h3 className="text-base font-bold text-[#F7F5F0]">Belum Ada Karya Tertulis</h3>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm">
            Mulai tulis novel serial pertamamu secara gratis di Studio Penulis Limenatoon.
          </p>
          <button
            type="button"
            onClick={() => onOpenWriter(undefined, 'create')}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Novel Baru</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myWorks.map((novel) => {
            const totalWords = countNovelWords(novel, true);
            const progress = calculatePublishProgress(totalWords);
            const draftCount = novel.chapters.filter((c) => c.isDraft).length;
            const publishedCount = novel.chapters.length - draftCount;

            return (
              <div
                key={novel.id}
                className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 shadow-md space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex gap-3.5 min-w-0">
                    <div className="w-14 aspect-[2/3] shrink-0 rounded-lg overflow-hidden border border-white/10">
                      <CoverImage
                        src={novel.coverImage}
                        alt={novel.title}
                        author={novel.author}
                        genre={novel.genre}
                        compact
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                        <span className="rounded bg-[#6B1D2A] px-1.5 py-0.5 text-[#F7F5F0]">
                          {novel.label}
                        </span>
                        <span className="rounded bg-emerald-500/20 border border-emerald-400/50 px-1.5 py-0.5 text-emerald-200">
                          {publishedCount} Terbit
                        </span>
                        {draftCount > 0 && (
                          <span className="rounded bg-amber-500/20 border border-amber-400/50 px-1.5 py-0.5 text-amber-200">
                            {draftCount} Draf
                          </span>
                        )}
                        {novel.editorPick && (
                          <span className="inline-flex items-center gap-0.5 rounded bg-amber-400/20 border border-amber-300/60 px-1.5 py-0.5 text-amber-200">
                            <Award className="w-2.5 h-2.5" />
                            Pilihan Editor
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => onSelectNovel(novel)}
                        className="font-editorial text-base font-semibold text-[#F7F5F0] hover:text-[#D49FA8] transition-colors mt-1 text-left block truncate cursor-pointer"
                      >
                        {novel.title}
                      </button>
                      <p className="text-xs text-zinc-400 mt-0.5">
                        {novel.genre} &bull; Rilis {novel.releaseDay}
                      </p>
                    </div>
                  </div>

                  {/* Actions: Tambah Bab, Edit, Unduh Naskah (.txt) */}
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onOpenWriter(novel.id, 'chapter')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6B1D2A] px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Bab</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenWriter(novel.id, 'create')}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownloadTxt(novel)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D49FA8]" />
                      <span>Unduh Naskah (.txt)</span>
                    </button>
                  </div>
                </div>

                {/* Progress Bar "Siap Terbit" (20.000 kata / ~100 halaman) */}
                <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#F7F5F0]">
                      Progress Siap Terbit (Target 20.000 kata / ~100 hal)
                    </span>
                    <span className="font-mono text-[#D49FA8] tabular-nums">
                      {progress.totalWords.toLocaleString('id-ID')} / 20.000 kata ({progress.percentage}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#2A2A2A] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#6B1D2A] transition-all duration-300"
                      style={{ width: `${progress.percentage}%` }}
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1">
                    <p className="text-[11px] text-zinc-400 leading-relaxed">
                      {progress.message}
                    </p>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
                        className="text-[11px] font-semibold text-[#D49FA8] hover:text-[#F7F5F0] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Konsultasi Terbit ISBN &amp; HKI &rarr;
                      </button>
                      <a
                        href={LIMENA_WEBSITE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="Buka halaman Limena Karya"
                        className="text-zinc-400 hover:text-[#F7F5F0]"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Bookmarked Favorites Compact Section */}
      {bookmarkedNovels.length > 0 && (
        <section className="mt-10" aria-label="Favorit Tersimpan">
          <h2 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2 mb-4">
            <Bookmark className="w-4 h-4 text-[#D49FA8]" />
            <span>Karya Favorit Tersimpan ({bookmarkedNovels.length})</span>
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {bookmarkedNovels.map((novel) => (
              <NovelCard key={novel.id} novel={novel} onClick={() => onSelectNovel(novel)} />
            ))}
          </div>
        </section>
      )}

      {/* Local Manuscript Submissions Summary (if user submitted any) */}
      {submissions.length > 0 && (
        <section className="mt-10" aria-label="Pengajuan Naskah Tersimpan">
          <h2 className="text-base font-bold text-[#F7F5F0] flex items-center gap-2 mb-3">
            <FileText className="w-4 h-4 text-[#D49FA8]" />
            <span>Draf Pengajuan Naskah Anda ({submissions.length})</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {submissions.map((sub) => (
              <div
                key={sub.id}
                className="rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-4 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-mono text-[#D49FA8]">{sub.id}</span>
                  <span className="text-zinc-400">{sub.genre}</span>
                </div>
                <p className="text-sm font-semibold text-[#F7F5F0] truncate">{sub.title}</p>
                <p className="text-xs text-zinc-400 truncate">
                  {sub.authorName} · {sub.purpose}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Footer + Discreet PWA Install & Hidden Portal Tim Limena Link */}
      <footer className="mt-8 pt-6 border-t border-[#2A2A2A] text-center space-y-3 text-xs text-zinc-400 leading-relaxed">
        <p>
          Limenatoon — Platform baca &amp; tulis gratis dalam ekosistem Limena Pustaka &amp; Limena Karya (PT Lintas Menara Nalar).
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <PWAInstallButton />
          {currentUser?.role !== 'admin' && (
            <button
              type="button"
              onClick={onOpenAdminPortal}
              className="text-[11px] text-zinc-500 hover:text-[#D49FA8] transition-colors underline-offset-4 hover:underline cursor-pointer"
            >
              Portal Tim Limena
            </button>
          )}
        </div>
      </footer>
    </div>
  );
};
