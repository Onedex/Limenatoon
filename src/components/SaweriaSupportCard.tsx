import React from 'react';
import { Coffee } from 'lucide-react';
import { resolveSaweriaSupportTarget } from '../utils/auth';

interface SaweriaSupportCardProps {
  saweriaUrl?: string | null;
  isLightSurface?: boolean;
  className?: string;
}

export const SaweriaSupportCard: React.FC<SaweriaSupportCardProps> = ({
  saweriaUrl,
  isLightSurface = false,
  className = '',
}) => {
  const { href } = resolveSaweriaSupportTarget(saweriaUrl);

  return (
    <div
      className={`rounded-xl bg-amber-500/10 border border-amber-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${
            isLightSurface
              ? 'bg-amber-600/15 border-amber-700/30 text-amber-800'
              : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
          }`}
        >
          <Coffee className="w-4 h-4" />
        </span>
        <p
          className={`text-xs sm:text-sm leading-relaxed ${
            isLightSurface ? 'text-[#2E241E]' : 'text-[#F7F5F0]'
          }`}
        >
          Suka dengan cerita ini? Dukung penulis terus berkarya lewat Saweria.
        </p>
      </div>
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 min-h-[42px] text-xs font-semibold transition-colors shrink-0 whitespace-nowrap ${
          isLightSurface
            ? 'border-amber-700/50 bg-amber-600/15 text-amber-900 hover:bg-amber-600/25'
            : 'border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
        }`}
      >
        <Coffee className="w-4 h-4 shrink-0" />
        <span>Dukung via Saweria</span>
      </a>
    </div>
  );
};

