import React from 'react';
import { GENRES_LIST } from '../data/novels';

interface GenreFilterProps {
  selectedGenre: string;
  onSelectGenre: (genre: string) => void;
}

export const GenreFilter: React.FC<GenreFilterProps> = ({ selectedGenre, onSelectGenre }) => {
  return (
    <div className="w-full overflow-x-auto scrollbar-none py-1 mb-6">
      <div className="flex items-center gap-2 min-w-max">
        {GENRES_LIST.map((genre) => {
          const isActive = selectedGenre === genre;
          return (
            <button
              key={genre}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectGenre(genre)}
              className={`px-4 py-2 rounded-full text-xs font-medium transition-all cursor-pointer whitespace-nowrap shrink-0 min-h-[36px] ${
                isActive
                  ? 'bg-[#F7F5F0] text-[#141414] font-bold shadow-md'
                  : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:border-zinc-600 hover:text-[#F7F5F0]'
              }`}
            >
              {genre}
            </button>
          );
        })}
      </div>
    </div>
  );
};
