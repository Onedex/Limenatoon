import React from 'react';
import { Novel } from '../data/novels';
import { Heart, Award } from 'lucide-react';
import { CoverImage } from './CoverImage';
import { formatCompactCount } from '../utils/filtering';

interface NovelCardProps {
  novel: Novel;
  onClick: () => void;
}

export const NovelCard: React.FC<NovelCardProps> = ({ novel, onClick }) => {
  const isCommunity = novel.label === 'Karya Komunitas';

  const badgeLabel = isCommunity
    ? novel.status === 'TAMAT'
      ? 'TAMAT'
      : 'KOMUNITAS'
    : novel.status;

  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex flex-col text-left cursor-pointer transition-transform duration-200 hover:-translate-y-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6B1D2A] rounded-xl"
    >
      {/* Portrait Cover Container (2:3) */}
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] shadow-md group-hover:border-[#6B1D2A]/70 transition-colors">
        <CoverImage
          src={(novel as any).cover_url || novel.coverImage}
          alt={novel.title}
          author={novel.author}
          genre={novel.genre}
          className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      {/* Metadata (Clean unboxed typography) */}
      <div className="mt-2.5 flex flex-col w-full min-w-0">
        <span className="text-[11px] font-medium text-[#D49FA8] truncate">
          {novel.editorPick
            ? 'Pilihan Editor • Siap Terbit'
            : isCommunity
            ? 'Karya Komunitas'
            : 'Originals'}
        </span>
        <h3 className="text-sm font-semibold text-[#F7F5F0] tracking-tight line-clamp-1 group-hover:text-[#D49FA8] transition-colors mt-0.5">
          {novel.title}
        </h3>
        <p className="flex items-center gap-1.5 text-xs text-zinc-400 mt-0.5 truncate">
          <span className="truncate">{novel.genre}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate">{novel.author}</span>
        </p>
        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-zinc-400 mt-1 tabular-nums">
          <span className="font-semibold text-[#D49FA8]">{badgeLabel}</span>
          <span aria-hidden="true">·</span>
          <span className="font-semibold text-zinc-300">GRATIS</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1 text-zinc-300">
            <Heart className="w-2.5 h-2.5 text-[#D49FA8] fill-[#6B1D2A]" />
            <span>{formatCompactCount(novel.likes)}</span>
          </span>
          {novel.editorPick && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-0.5 font-semibold text-amber-300">
                <Award className="w-2.5 h-2.5" />
                <span>Editor</span>
              </span>
            </>
          )}
        </div>
      </div>
    </button>
  );
};
