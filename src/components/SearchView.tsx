import React, { useEffect, useState } from 'react';
import { Novel } from '../data/novels';
import { Search, BookOpen, Heart, X } from 'lucide-react';
import { filterNovels, formatCompactCount } from '../utils/filtering';
import { CoverImage } from './CoverImage';
import { GenreFilter } from './GenreFilter';

interface SearchViewProps {
  novels: Novel[];
  isLoading?: boolean;
  onClose: () => void;
  onSelectNovel: (novel: Novel) => void;
}

export const SearchView: React.FC<SearchViewProps> = ({
  novels,
  isLoading = false,
  onClose,
  onSelectNovel,
}) => {
  const [query, setQuery] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('Semua');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filtered = filterNovels(novels, { query, genre: selectedGenre });

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col w-full max-w-full overflow-x-clip bg-[#141414]/97 backdrop-blur-md p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Cari novel di Limenatoon"
    >
      {/* Top Search Bar */}
      <div className="mx-auto w-full max-w-3xl flex items-center gap-2.5 sm:gap-3">
        <div className="relative flex-1 min-w-0">
          <label htmlFor="limena-search-input" className="sr-only">
            Cari judul novel, penulis, atau genre
          </label>
          <Search className="absolute left-3.5 sm:left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#D49FA8]" />
          <input
            id="limena-search-input"
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari judul, penulis, atau genre..."
            className="w-full min-w-0 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] pl-11 sm:pl-12 pr-3 sm:pr-4 py-3.5 text-sm text-[#F7F5F0] placeholder-zinc-500 focus:outline-none focus:border-[#6B1D2A] shadow-xl"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup pencarian"
          className="flex h-12 items-center gap-1.5 rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] px-3.5 sm:px-5 text-sm font-semibold text-zinc-300 hover:text-[#F7F5F0] hover:bg-[#2A2A2A] transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
          <span className="hidden sm:inline">Tutup</span>
        </button>
      </div>

      {/* Genre Filter Row in Search */}
      <div className="mx-auto w-full max-w-3xl mt-4">
        <GenreFilter selectedGenre={selectedGenre} onSelectGenre={setSelectedGenre} />
      </div>

      {/* Results Container */}
      <div className="mx-auto w-full max-w-3xl flex-1 overflow-y-auto mt-2 pb-20">
        <p className="text-xs text-zinc-400 mb-4 tabular-nums">
          {isLoading
            ? 'Memuat katalog Limenatoon...'
            : `Menemukan ${filtered.length} karya${query.trim() ? ` untuk "${query.trim()}"` : ''}${
                selectedGenre !== 'Semua' ? ` · Genre ${selectedGenre}` : ''
              }`}
        </p>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center gap-4 rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-4 animate-pulse"
              >
                <div className="w-12 h-16 shrink-0 rounded-lg bg-[#2A2A2A]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-32 rounded bg-[#2A2A2A]" />
                  <div className="h-4 w-56 rounded bg-[#2A2A2A]" />
                  <div className="h-3 w-28 rounded bg-[#2A2A2A]" />
                </div>
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <Search className="w-12 h-12 text-zinc-600 mb-4" />
            <h3 className="text-lg font-bold text-[#F7F5F0]">Tidak Ada Karya Ditemukan</h3>
            <p className="text-sm text-zinc-400 mt-1">
              Coba kata kunci judul, nama penulis, atau genre yang lain.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((novel) => (
                <button
                  key={novel.id}
                  type="button"
                  onClick={() => {
                    onSelectNovel(novel);
                    onClose();
                  }}
                  className="group w-full flex items-center justify-between text-left rounded-xl bg-[#1F1F1F] border border-[#2A2A2A] p-4 cursor-pointer hover:border-[#6B1D2A]/70 hover:bg-[#252528] transition-colors shadow-md"
                >
                  <div className="flex items-center gap-4 min-w-0">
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
                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-400 mb-0.5">
                        <span className="font-semibold text-[#D49FA8]">
                          {novel.label === 'Karya Komunitas'
                            ? 'Karya Komunitas · Gratis'
                            : `Originals · ${novel.status}`}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{novel.genre}</span>
                      </div>
                      <h4 className="text-sm font-bold text-[#F7F5F0] group-hover:text-[#D49FA8] transition-colors truncate">
                        {novel.title}
                      </h4>
                      <p className="text-xs text-zinc-400 mt-0.5 truncate">Karya {novel.author}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0 ml-3">
                    <span className="hidden sm:flex items-center gap-1 text-xs text-zinc-300 tabular-nums">
                      <Heart className="w-3.5 h-3.5 text-[#D49FA8] fill-[#6B1D2A]" />
                      <span>{formatCompactCount(novel.likes)}</span>
                    </span>
                    <BookOpen className="w-5 h-5 text-zinc-500 group-hover:text-[#D49FA8] transition-colors" />
                  </div>
                </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
