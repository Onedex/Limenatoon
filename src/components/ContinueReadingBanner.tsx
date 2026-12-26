import React from 'react';
import { Novel, Chapter } from '../data/novels';
import { BookOpen, ArrowRight } from 'lucide-react';
import { CoverImage } from './CoverImage';
import type { OnlineReadingHistoryItem } from '../services/supabaseDb';
import { formatChapterHeading, getConsecutiveValidChaptersFromOne } from '../utils/eligibility';

interface ContinueReadingBannerProps {
  novels: Novel[];
  readingHistory: OnlineReadingHistoryItem[];
  onSelectChapter: (novel: Novel, chapter: Chapter) => void;
  onSelectNovel: (novel: Novel) => void;
}

export const ContinueReadingBanner: React.FC<ContinueReadingBannerProps> = ({
  novels,
  readingHistory,
  onSelectChapter,
  onSelectNovel,
}) => {
  if (!readingHistory || readingHistory.length === 0) return null;

  const latest = readingHistory[0];
  const novel = novels.find((n) => n.id === latest.novelId);
  if (!novel) return null;

  const validChapters = getConsecutiveValidChaptersFromOne(novel.chapters);
  const chapter =
    validChapters.find((c) => c.id === latest.chapterId) || validChapters[0];
  if (!chapter) return null;

  return (
    <div className="mb-6 rounded-2xl bg-gradient-to-r from-[#1F1F1F] via-[#241A1D] to-[#1F1F1F] border border-[#6B1D2A]/60 p-4 sm:p-5 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="w-12 sm:w-14 aspect-[2/3] shrink-0 rounded-xl overflow-hidden shadow-md border border-white/10">
          <CoverImage
            src={novel.coverImage}
            alt={novel.title}
            compact
            className="h-full w-full object-cover"
          />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[11px] text-[#D49FA8] font-semibold mb-0.5">
            <span>Lanjutkan Membaca</span>
            <span aria-hidden="true">&bull;</span>
            <span className="truncate">{novel.title}</span>
          </div>
          <h3 className="text-sm sm:text-base font-bold text-[#F7F5F0] truncate">
            {formatChapterHeading(chapter.chapterNumber, chapter.title)}
          </h3>
          <p className="text-xs text-zinc-400 mt-0.5 truncate">
            {novel.genre} &bull; Karya {novel.author}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={() => onSelectNovel(novel)}
          className="rounded-xl border border-[#3A3A3A] bg-[#141414] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:text-[#F7F5F0] hover:border-[#6B1D2A] transition-colors cursor-pointer"
        >
          Detail
        </button>
        <button
          type="button"
          onClick={() => onSelectChapter(novel, chapter)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-2.5 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] shadow-lg shadow-[#6B1D2A]/30 transition-colors cursor-pointer"
        >
          <BookOpen className="w-4 h-4" />
          <span>Lanjut Baca</span>
          <ArrowRight className="w-3.5 h-3.5 ml-0.5" />
        </button>
      </div>
    </div>
  );
};
