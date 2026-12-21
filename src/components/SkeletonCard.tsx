import React from 'react';

export const SkeletonCard: React.FC = () => {
  return (
    <div className="flex flex-col animate-pulse">
      <div className="aspect-[2/3] w-full rounded-xl bg-[#222226] border border-[#2A2A2A]" />
      <div className="mt-2.5 space-y-2">
        <div className="h-3 w-20 rounded bg-[#2A2A2A]" />
        <div className="h-4 w-full rounded bg-[#222226]" />
        <div className="h-3 w-28 rounded bg-[#222226]" />
      </div>
    </div>
  );
};

export const SkeletonGrid: React.FC<{ count?: number }> = ({ count = 10 }) => {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 sm:gap-6">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
};
