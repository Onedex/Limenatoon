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

const COVER_TONES = [
  'from-[#2E1319] via-[#1C1719] to-[#141414]',
  'from-[#1F1F1F] via-[#27151A] to-[#141414]',
  'from-[#35151E] via-[#1B191B] to-[#141414]',
  'from-[#241A1D] via-[#1A1A1D] to-[#141414]',
  'from-[#29171E] via-[#18181B] to-[#141414]',
];

function getToneClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return COVER_TONES[hash % COVER_TONES.length];
}

/**
 * Uniform 2:3 Limena CoverArt component.
 * Renders an editorial charcoal-maroon cover plate with clear top-corner badge
 * safe space, subtle ornament hairline, typography, and optional custom cover URL.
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
    const tone = getToneClass(`${alt}-${genre ?? ''}`);

    // Pure background scrim usage (empty alt)
    if (!alt) {
      return (
        <div
          aria-hidden="true"
          className={`bg-gradient-to-br ${tone} ${className}`}
        />
      );
    }

    if (compact) {
      return (
        <div
          className={`relative flex flex-col items-center justify-center p-2 text-center bg-gradient-to-br ${tone} overflow-hidden ${className}`}
          role="img"
          aria-label={alt}
        >
          <div className="pointer-events-none absolute inset-1 rounded-md border border-[#F7F5F0]/10" />
          <LimenaMark
            size={22}
            inkColor="#F7F5F0"
            accentColor="#6B1D2A"
            variant="solid"
          />
          <span className="mt-1.5 h-[2px] w-5 rounded-full bg-[#6B1D2A]" />
        </div>
      );
    }

    return (
      <div
        className={`relative flex flex-col justify-end p-3.5 pt-11 text-left bg-gradient-to-br ${tone} overflow-hidden ${className}`}
        role="img"
        aria-label={alt}
      >
        {/* Subtle editorial inner hairline frame & radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-2 rounded-lg border border-[#F7F5F0]/[0.08]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 -right-10 h-28 w-28 rounded-full bg-[#6B1D2A]/25 blur-2xl"
        />

        <div className="relative z-10 flex flex-col items-start gap-1.5 mt-auto w-full min-w-0">
          <div className="flex items-center gap-1.5 w-full min-w-0">
            <LimenaMark
              size={18}
              inkColor="#F7F5F0"
              accentColor="#6B1D2A"
              variant="solid"
              className="shrink-0"
            />
            {genre && (
              <span className="min-w-0 flex-1 text-[9px] font-semibold tracking-[0.1em] uppercase text-[#D49FA8] truncate">
                {genre}
              </span>
            )}
          </div>
          <div className="w-full border-t border-[#6B1D2A]/85 pt-2">
            <p className="font-editorial text-sm sm:text-[15px] font-semibold leading-snug text-[#F7F5F0] line-clamp-3 text-balance">
              {alt}
            </p>
            {author && (
              <p className="mt-1 text-[10px] font-medium text-zinc-300/85 truncate">
                {author}
              </p>
            )}
          </div>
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
