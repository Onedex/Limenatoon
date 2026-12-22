import React from 'react';
import { Heart, ExternalLink } from 'lucide-react';
import { getSafeSaweriaHref } from '../utils/auth';

interface SaweriaSupportCardProps {
  saweriaUrl?: string | null;
  className?: string;
}

export const SaweriaSupportCard: React.FC<SaweriaSupportCardProps> = ({
  saweriaUrl,
  className = '',
}) => {
  const safeHref = getSafeSaweriaHref(saweriaUrl);
  if (!safeHref) return null;

  return (
    <a
      href={safeHref}
      target="_blank"
      rel="noopener noreferrer"
      className={`group flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#24171A] via-[#1F1F1F] to-[#1F1F1F] border border-[#6B1D2A]/60 hover:border-[#6B1D2A] px-4 py-3 text-xs sm:text-sm font-medium text-[#F7F5F0] shadow-md transition-colors ${className}`}
    >
      <span className="flex items-center gap-2.5 min-w-0">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A]/30 border border-[#6B1D2A]/70 text-[#D49FA8]">
          <Heart className="w-4 h-4 fill-[#6B1D2A] text-[#D49FA8]" />
        </span>
        <span className="truncate">Suka cerita ini? Dukung penulis via Saweria</span>
      </span>
      <ExternalLink className="w-4 h-4 shrink-0 text-[#D49FA8] group-hover:text-[#F7F5F0] transition-colors" />
    </a>
  );
};
