import React, { useState } from 'react';
import { Novel } from '../data/novels';
import { ShieldCheck, Upload, BookOpen, CheckCircle2, XCircle, AlertTriangle, FileText, Check } from 'lucide-react';
import { CoverImage } from './CoverImage';
import { uploadCoverImageOnline, approveDraftNovelOnline, rejectDraftNovelOnline, updateNovelOnline } from '../services/supabaseDb';
import { countNovelWords } from '../utils/writer';
import { formatChapterHeading } from '../utils/eligibility';

interface AdminReviewQueueProps {
  novels: Novel[];
  onCatalogUpdated: () => void;
  onOpenNovel: (novel: Novel) => void;
}

export const AdminReviewQueue: React.FC<AdminReviewQueueProps> = ({
  novels,
  onCatalogUpdated,
  onOpenNovel,
}) => {
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [previewNovel, setPreviewNovel] = useState<Novel | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const draftNovels = novels.filter((n) => n.rawStatus === 'draft' || (n as any).status === 'draft' || !n.status || n.chapters.some(c => c.isDraft));

  const handleFileChange = async (novelId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setUploadingId(novelId);

    const res = await uploadCoverImageOnline(file);
    setUploadingId(null);

    if (res.error || !res.publicUrl) {
      setErrorMsg(res.error ?? 'Gagal mengunggah gambar cover.');
      return;
    }

    const updateRes = await updateNovelOnline(novelId, { coverImage: res.publicUrl } as any);
    if (updateRes.error) {
      setErrorMsg(updateRes.error);
      return;
    }

    setSuccessMsg('Cover berhasil diunggah!');
    onCatalogUpdated();
  };

  const handleApprove = async (novel: Novel) => {
    if (!novel.coverImage) {
      setErrorMsg('Novel belum memiliki cover. Harap unggah cover terlebih dahulu sebelum meluncurkan.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setActionLoadingId(novel.id);

    const res = await approveDraftNovelOnline(novel.id);
    setActionLoadingId(null);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    setSuccessMsg(`Novel "${novel.title}" berhasil disetujui & diluncurkan!`);
    onCatalogUpdated();
  };

  const handleReject = async (novelId: string) => {
    if (!window.confirm('Tolak dan hapus draft novel ini dari antrean?')) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setActionLoadingId(novelId);

    const res = await rejectDraftNovelOnline(novelId);
    setActionLoadingId(null);

    if (res.error) {
      setErrorMsg(res.error);
      return;
    }

    setSuccessMsg('Draft novel berhasil ditolak.');
    onCatalogUpdated();
  };

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F7F5F0] flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#D49FA8]" />
            <span>Antrean Review Naskah AI ({draftNovels.length})</span>
          </h2>
          <p className="text-xs text-zinc-400 mt-1">
            Tinjau hasil draf naskah AI, unggah cover (rasio 2:3), verifikasi standar kata (&gt;= 2.500 kata/bab), lalu setujui untuk meluncurkan ke publik.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="rounded-xl bg-[#2A171A] border border-[#6B1D2A] px-4 py-3 text-xs text-red-300">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div role="status" className="rounded-xl bg-emerald-950/60 border border-emerald-700/60 px-4 py-3 text-xs text-emerald-200">
          {successMsg}
        </div>
      )}

      {draftNovels.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-6">
          <FileText className="w-10 h-10 text-zinc-500 mb-3" />
          <h3 className="text-base font-bold text-[#F7F5F0]">Tidak Ada Draf dalam Antrean</h3>
          <p className="text-sm text-zinc-400 mt-1 max-w-sm">
            Semua naskah telah direview atau belum ada naskah AI baru yang masuk.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {draftNovels.map((novel) => {
            const totalWords = countNovelWords(novel, true);
            const chaptersCount = novel.chapters.length;
            const hasGoodWordCount = chaptersCount > 0 && novel.chapters.every((c) => countNovelWords({ ...novel, chapters: [c] }, true) >= 2500);

            return (
              <div
                key={novel.id}
                className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 shadow-xl flex flex-col justify-between gap-5"
              >
                <div className="flex items-start gap-4">
                  <div className="w-24 aspect-[2/3] shrink-0 rounded-xl overflow-hidden border border-white/10 relative group">
                    <CoverImage
                      src={novel.coverImage}
                      alt={novel.title}
                      author={novel.author}
                      genre={novel.genre}
                      className="h-full w-full object-cover"
                    />
                    {!novel.coverImage && (
                      <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center p-1 text-center">
                        <AlertTriangle className="w-5 h-5 text-amber-400 mb-1" />
                        <span className="text-[9px] font-bold text-amber-200 leading-tight">
                          Belum Ada Cover
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                      <span className="rounded bg-[#6B1D2A] px-2 py-0.5 text-[#F7F5F0]">
                        {novel.label}
                      </span>
                      <span className="rounded bg-zinc-800 border border-zinc-700 px-2 py-0.5 text-zinc-300">
                        {novel.genre}
                      </span>
                    </div>

                    <h3 className="font-editorial text-base sm:text-lg font-semibold text-[#F7F5F0] truncate">
                      {novel.title}
                    </h3>
                    <p className="text-xs text-zinc-400">
                      Oleh <strong className="text-zinc-200">{novel.author}</strong>
                      {novel.authorUsername && <span className="ml-1">@{novel.authorUsername}</span>}
                    </p>
                    <p className="text-xs text-zinc-300 line-clamp-2 mt-1 leading-relaxed">
                      {novel.synopsis}
                    </p>
                  </div>
                </div>

                <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center justify-between text-zinc-300">
                    <span>Jumlah Bab:</span>
                    <span className="font-bold text-[#F7F5F0] tabular-nums">{chaptersCount} Bab</span>
                  </div>
                  <div className="flex items-center justify-between text-zinc-300">
                    <span>Total Kata:</span>
                    <span className="font-mono text-[#D49FA8] tabular-nums">
                      {totalWords.toLocaleString('id-ID')} kata
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-zinc-800">
                    <span className="text-zinc-400">Standar &gt;= 2.500 kata/bab:</span>
                    {hasGoodWordCount ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400 font-semibold">
                        <Check className="w-3.5 h-3.5" /> Lolos Standar
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-amber-400 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" /> Perlu Review Panjang
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#2A2A2A]">
                  <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors cursor-pointer shrink-0">
                    <Upload className="w-3.5 h-3.5 text-[#D49FA8]" />
                    <span>{uploadingId === novel.id ? 'Mengunggah...' : novel.coverImage ? 'Ganti Cover' : 'Upload Cover'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploadingId === novel.id}
                      onChange={(e) => handleFileChange(novel.id, e)}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setPreviewNovel(novel)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2 text-xs font-semibold text-zinc-200 hover:border-zinc-600 hover:text-[#F7F5F0] transition-colors cursor-pointer shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Preview Bab</span>
                  </button>

                  <button
                    type="button"
                    disabled={!novel.coverImage || actionLoadingId === novel.id}
                    onClick={() => handleApprove(novel)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#6B1D2A] px-4 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-50 transition-colors cursor-pointer shadow"
                    title={!novel.coverImage ? 'Unggah cover terlebih dahulu' : 'Setujui dan publikasikan novel'}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>{actionLoadingId === novel.id ? 'Memproses...' : 'Approve & Launch'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionLoadingId === novel.id}
                    onClick={() => handleReject(novel.id)}
                    aria-label="Tolak draft"
                    className="inline-flex items-center justify-center p-2 rounded-xl border border-red-900/50 bg-red-950/20 text-red-300 hover:bg-red-900/30 transition-colors cursor-pointer shrink-0"
                  >
                    <XCircle className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {previewNovel && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
          onClick={() => setPreviewNovel(null)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-6 text-[#F7F5F0] shadow-2xl max-h-[85vh] overflow-y-auto space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-zinc-800">
              <div>
                <span className="text-xs text-[#D49FA8] font-semibold uppercase">{previewNovel.genre}</span>
                <h3 className="font-editorial text-xl font-bold">{previewNovel.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewNovel(null)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white cursor-pointer"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Sinopsis</h4>
                <p className="text-sm text-zinc-300 leading-relaxed">{previewNovel.synopsis}</p>
              </div>

              <div>
                <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-2">Isi Bab (Bab 1–3)</h4>
                {previewNovel.chapters.map((chap) => (
                  <div key={chap.id} className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-4 mb-3 space-y-2">
                    <div className="flex items-center justify-between text-xs font-semibold text-[#D49FA8]">
                      <span>{formatChapterHeading(chap.chapterNumber, chap.title)}</span>
                      <span className="text-zinc-400 tabular-nums">{countNovelWords({ ...previewNovel, chapters: [chap] }, true)} kata</span>
                    </div>
                    <div className="space-y-2 text-xs text-zinc-300 max-h-40 overflow-y-auto pr-2">
                      {chap.content.map((p, idx) => (
                        <p key={idx}>{p}</p>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewNovel(null)}
                className="rounded-xl bg-[#6B1D2A] px-5 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] cursor-pointer"
              >
                Tutup Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
