import React from 'react';
import { Flame, Eye, Heart } from 'lucide-react';
import { Novel } from '../data/novels';
import { getTopNovelsThisWeek } from '../utils/writer';
import { formatCompactCount } from '../utils/filtering';
import { CoverImage } from './CoverImage';

interface TopWeeklyShelfProps {
  novels: Novel[];
  onSelectNovel: (novel: Novel) => void;
}

export const TopWeeklyShelf: React.FC<TopWeeklyShelfProps> = ({ novels, onSelectNovel }) => {
  const top5 = getTopNovelsThisWeek(novels, 5);
  if (top5.length === 0) return null;

  return (
    <section aria-label="Top Limenatoon Minggu Ini" className="mt-8">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Flame className="w-5 h-5 text-[#D49FA8]" />
          <h2 className="text-lg font-bold text-[#F7F5F0] tracking-tight">
            Top Limenatoon Minggu Ini
          </h2>
        </div>
        <span className="text-xs text-zinc-400">5 Populer</span>
      </div>

      <div className="flex gap-3.5 overflow-x-auto scrollbar-none pb-2 -mx-4 px-4 sm:mx-0 sm:px-0">
        {top5.map((novel, index) => (
          <button
            key={novel.id}
            type="button"
            onClick={() => onSelectNovel(novel)}
            className="group flex items-center gap-3 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] hover:border-[#6B1D2A]/70 p-3 min-w-[260px] sm:min-w-[275px] shrink-0 text-left transition-colors cursor-pointer"
          >
            <span className="font-editorial text-3xl font-bold text-[#D49FA8]/90 w-7 text-center shrink-0 tabular-nums">
              {index + 1}
            </span>
            <div className="w-14 aspect-[2/3] shrink-0 rounded-lg overflow-hidden border border-white/10">
              <CoverImage
                src={novel.coverImage}
                alt={novel.title}
                author={novel.author}
                genre={novel.genre}
                compact
                className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            </div>
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-semibold text-[#D49FA8] block truncate">
                {novel.label}
              </span>
              <h3 className="text-sm font-semibold text-[#F7F5F0] group-hover:text-[#D49FA8] transition-colors line-clamp-1 mt-0.5">
                {novel.title}
              </h3>
              <p className="text-[11px] text-zinc-400 truncate mt-0.5">{novel.genre}</p>
              <div className="flex items-center gap-3 mt-1.5 text-[11px] text-zinc-300 tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Heart className="w-3 h-3 text-[#D49FA8] fill-[#6B1D2A]" />
                  {formatCompactCount(novel.likes)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3 h-3 text-zinc-400" />
                  {formatCompactCount(novel.views)}
                </span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </section>
  );
};
