import React from 'react';
import { DAYS_LIST } from '../data/novels';

interface ScheduleTabsProps {
  selectedDay: string;
  onSelectDay: (day: string) => void;
}

export const ScheduleTabs: React.FC<ScheduleTabsProps> = ({ selectedDay, onSelectDay }) => {
  const fullDayNames: Record<string, string> = {
    Sen: 'Senin',
    Sel: 'Selasa',
    Rab: 'Rabu',
    Kam: 'Kamis',
    Jum: 'Jumat',
    Sab: 'Sabtu',
    Min: 'Minggu',
    Tamat: 'Tamat',
  };

  return (
    <div className="w-full overflow-x-auto scrollbar-none py-2">
      <div className="flex items-center gap-2 min-w-max">
        {DAYS_LIST.map((day) => {
          const isActive = selectedDay === day;
          return (
            <button
              key={day}
              type="button"
              aria-pressed={isActive}
              onClick={() => onSelectDay(day)}
              className={`flex flex-col items-center justify-center px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer min-h-[48px] ${
                isActive
                  ? 'bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30'
                  : 'bg-[#1F1F1F] text-zinc-300 border border-[#2A2A2A] hover:border-zinc-600 hover:text-[#F7F5F0]'
              }`}
            >
              <span>{fullDayNames[day]}</span>
              <span className={`text-[10px] mt-0.5 ${isActive ? 'text-[#F7F5F0]/85' : 'text-zinc-500'}`}>
                {day === 'Tamat' ? 'Koleksi' : 'Rilis'}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
