import React from 'react';
import { LABELS_LIST } from '../data/novels';

interface LabelFilterProps {
  selectedLabel: string;
  onSelectLabel: (label: string) => void;
  counts?: {
    Semua: number;
    Originals: number;
    'Karya Komunitas': number;
  };
}

export const LabelFilter: React.FC<LabelFilterProps> = ({
  selectedLabel,
  onSelectLabel,
  counts,
}) => {
  return (
    <div
      className="flex items-center gap-1.5 overflow-x-auto scrollbar-none rounded-2xl bg-[#1F1F1F] p-1.5 border border-[#2A2A2A] max-w-full"
      role="tablist"
      aria-label="Filter Lini Karya"
    >
      {LABELS_LIST.map((label) => {
        const isActive = selectedLabel === label;
        const count = counts ? counts[label] : undefined;
        return (
          <button
            key={label}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectLabel(label)}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
              isActive
                ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/25'
                : 'text-zinc-300 hover:text-[#F7F5F0] hover:bg-white/5'
            }`}
          >
            <span>{label}</span>
            {typeof count === 'number' && (
              <span
                className={`text-[11px] tabular-nums ${
                  isActive ? 'text-[#F7F5F0]/85' : 'text-zinc-500'
                }`}
              >
                {count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};
