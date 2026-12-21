import React, { useState } from 'react';
import { LimenaMark } from './LimenaLogo';

interface CoverImageProps {
  src: string;
  alt: string;
  author?: string;
  genre?: string;
  compact?: boolean;
  className?: string;
}

/**
 * Resilient portrait cover component that gracefully falls back to an editorial
 * Limena-styled cover plate when external imagery cannot load offline.
 */
export const CoverImage: React.FC<CoverImageProps> = ({
  src,
  alt,
  author,
  genre,
  compact = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    if (compact) {
      return (
        <div
          className={`flex flex-col items-center justify-center p-2 text-center bg-gradient-to-br from-[#2B1519] via-[#1A1A1D] to-[#141414] ${className}`}
          role="img"
          aria-label={alt}
        >
          <LimenaMark
            size={24}
            inkColor="#F7F5F0"
            accentColor="#6B1D2A"
            variant="solid"
          />
          <span className="mt-1.5 h-[2px] w-6 rounded-full bg-[#6B1D2A]" />
        </div>
      );
    }

    return (
      <div
        className={`flex flex-col justify-end gap-2.5 p-3.5 pt-10 text-left bg-gradient-to-br from-[#1F1F1F] via-[#19191C] to-[#141414] ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex flex-col items-start gap-1.5 mt-auto">
          <LimenaMark
            size={22}
            inkColor="#F7F5F0"
            accentColor="#6B1D2A"
            variant="solid"
          />
          {genre && (
            <span className="text-[9px] font-semibold tracking-[0.12em] uppercase text-[#D49FA8] truncate max-w-full">
              {genre}
            </span>
          )}
        </div>
        <div className="border-t border-[#6B1D2A]/80 pt-2">
          <p className="font-editorial text-sm font-semibold leading-snug text-[#F7F5F0] line-clamp-3">
            {alt}
          </p>
          {author && (
            <p className="mt-1 text-[10px] text-zinc-400 truncate">{author}</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      className={className}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
    />
  );
};
