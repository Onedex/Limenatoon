import React, { useState } from 'react';
import { Novel } from '../data/novels';
import { Sparkles, Users, PenTool, Layers } from 'lucide-react';
import { buildThematicShelves, getCommunitySpotlight } from '../utils/curation';
import { NovelCard } from './NovelCard';

interface ThematicShelvesProps {
  novels: Novel[];
  onSelectNovel: (novel: Novel) => void;
  onOpenWrite: () => void;
}

export const ThematicShelves: React.FC<ThematicShelvesProps> = ({
  novels,
  onSelectNovel,
  onOpenWrite,
}) => {
  const shelves = buildThematicShelves(novels);
  const communitySpotlight = getCommunitySpotlight(novels, 5);
  const [activeShelfId, setActiveShelfId] = useState<'one-night' | 'light-comedy' | 'fast-twist'>(
    shelves[0]?.id ?? 'one-night'
  );

  const activeShelf = shelves.find((s) => s.id === activeShelfId) ?? shelves[0];

  return (
    <div className="space-y-8 mt-8">
      {/* Spotlight Komunitas Mingguan — separated clearly from Originals */}
      <section
        aria-label="Spotlight Komunitas Mingguan"
        className="rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-4 sm:p-6 shadow-lg"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D49FA8] mb-1">
              <Users className="w-4 h-4" />
              <span>Spotlight Komunitas Mingguan</span>
            </div>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F7F5F0]">
              Suara Penulis Karya Komunitas
            </h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Cerita serial gratis pilihan dari penulis komunitas Limenatoon — terpisah dari lini Originals.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWrite}
            className="inline-flex items-center justify-center gap-1.5 self-start sm:self-auto rounded-xl border border-[#6B1D2A] bg-[#6B1D2A]/15 px-3.5 py-2 text-xs font-semibold text-[#F7F5F0] hover:bg-[#6B1D2A] transition-colors shrink-0 cursor-pointer"
          >
            <PenTool className="w-3.5 h-3.5" />
            <span>Kirim Karya Komunitas</span>
          </button>
        </div>

        {communitySpotlight.length === 0 ? (
          <p className="text-xs text-zinc-400 py-4">
            Belum ada karya komunitas minggu ini. Jadilah penulis pertama di Studio Penulis.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {communitySpotlight.map((novel) => (
              <NovelCard key={novel.id} novel={novel} onClick={() => onSelectNovel(novel)} />
            ))}
          </div>
        )}
      </section>

      {/* Rak Tematik / Starter Pack */}
      {shelves.length > 0 && activeShelf && (
        <section aria-label="Rak Tematik Starter Pack">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#D49FA8] mb-1">
                <Sparkles className="w-4 h-4" />
                <span>Rak Tematik &bull; Starter Pack</span>
              </div>
              <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#F7F5F0]">
                {activeShelf.title}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5">{activeShelf.subtitle}</p>
            </div>

            <div
              role="tablist"
              aria-label="Pilih Rak Tematik"
              className="flex flex-wrap items-center gap-2"
            >
              {shelves.map((shelf) => {
                const isActive = shelf.id === activeShelf.id;
                return (
                  <button
                    key={shelf.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    onClick={() => setActiveShelfId(shelf.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold border transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#6B1D2A] border-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/25'
                        : 'bg-[#1F1F1F] border-[#2A2A2A] text-zinc-300 hover:border-zinc-500 hover:text-[#F7F5F0]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>{shelf.title}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
            {activeShelf.novels.slice(0, 5).map((novel) => (
              <NovelCard key={novel.id} novel={novel} onClick={() => onSelectNovel(novel)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
