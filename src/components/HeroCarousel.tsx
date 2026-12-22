import React, { useState, useEffect, useRef } from 'react';
import { Novel } from '../data/novels';
import { Heart, Eye, ChevronRight, ChevronLeft, BookOpen } from 'lucide-react';
import { CoverImage } from './CoverImage';
import { formatCompactCount } from '../utils/filtering';

interface HeroCarouselProps {
  novels: Novel[];
  onSelectNovel: (novel: Novel) => void;
}

export const HeroCarousel: React.FC<HeroCarouselProps> = ({ novels, onSelectNovel }) => {
  const adminFeatured = novels.filter((n) => n.featuredInHero);
  const defaultFeatured = [
    novels.find((n) => n.id === 'detektif-bayangan'),
    novels.find((n) => n.id === 'ruang-ambang-kesadaran'),
    novels.find((n) => n.id === 'akademi-sihir-aethelgard'),
  ].filter(Boolean) as Novel[];

  const combined = [...adminFeatured];
  defaultFeatured.forEach((n) => {
    if (!combined.some((item) => item.id === n.id)) {
      combined.push(n);
    }
  });
  const slides = combined.slice(0, 5).length > 0 ? combined.slice(0, 5) : novels.slice(0, 3);

  const [currentIndex, setCurrentIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);

  useEffect(() => {
    if (currentIndex >= slides.length) {
      setCurrentIndex(0);
    }
  }, [slides.length, currentIndex]);

  useEffect(() => {
    if (slides.length <= 1) return;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [slides.length]);

  if (!slides.length) return null;

  const current = slides[currentIndex] ?? slides[0];
  const isCommunity = current.label === 'Karya Komunitas';

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % slides.length);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null || slides.length <= 1) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
    const delta = endX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) >= 40) {
      if (delta < 0) {
        handleNext();
      } else {
        handlePrev();
      }
    }
  };

  return (
    <section
      aria-label="Sorotan Limenatoon"
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      className="relative w-full overflow-hidden rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] shadow-xl my-4 touch-pan-y"
    >
      {/* Background Banner with Gradient Scrim */}
      <div className="absolute inset-0 z-0 pointer-events-none">
        <CoverImage
          src={(current as any).cover_url || current.coverImage}
          alt=""
          className="h-full w-full object-cover opacity-20 blur-sm scale-105 transition-all duration-700"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#141414] via-[#141414]/85 to-[#141414]/40" />
        <div className="absolute inset-0 bg-gradient-to-r from-[#141414] via-[#141414]/70 to-transparent" />
      </div>

      {/* Content Container */}
      <div className="relative z-10 flex flex-col md:flex-row items-center gap-5 md:gap-6 px-5 pt-6 pb-5 sm:p-8 min-h-[340px] md:min-h-[360px]">
        {/* Cover Art Thumbnail */}
        <button
          type="button"
          onClick={() => onSelectNovel(current)}
          aria-label={`Lihat detail ${current.title}`}
          className="w-36 sm:w-44 aspect-[2/3] shrink-0 rounded-xl overflow-hidden shadow-2xl border border-white/10 cursor-pointer group relative text-left"
        >
          <CoverImage
            src={(current as any).cover_url || current.coverImage}
            alt={current.title}
            author={current.author}
            genre={current.genre}
            className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
          <span className="absolute top-2.5 left-2.5 rounded-md px-2 py-0.5 text-[10px] font-bold shadow bg-[#6B1D2A] text-[#F7F5F0]">
            {isCommunity ? 'KOMUNITAS' : current.status}
          </span>
          <span className="absolute top-2.5 right-2.5 rounded-md bg-[#6B1D2A]/95 px-1.5 py-0.5 text-[9px] font-bold tracking-wider text-[#F7F5F0] shadow">
            GRATIS
          </span>
        </button>

        {/* Details */}
        <div className="flex-1 flex flex-col justify-center text-center md:text-left">
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs text-zinc-300 mb-2">
            <span className="font-semibold text-[#D49FA8]">
              {isCommunity ? 'Karya Komunitas' : 'Limenatoon Originals'}
            </span>
            {current.editorPick && (
              <>
                <span aria-hidden="true" className="text-zinc-600">·</span>
                <span className="font-semibold text-amber-300">Pilihan Editor</span>
              </>
            )}
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span>{current.genre}</span>
            <span aria-hidden="true" className="text-zinc-600">·</span>
            <span>{current.author}</span>
          </div>

          <h2 className="font-editorial text-2xl sm:text-3xl lg:text-4xl font-semibold text-[#F7F5F0] tracking-tight leading-tight text-balance">
            <button
              type="button"
              onClick={() => onSelectNovel(current)}
              className="hover:text-[#D49FA8] transition-colors cursor-pointer text-center md:text-left"
            >
              {current.title}
            </button>
          </h2>

          <p className="mt-3 text-sm text-zinc-300 line-clamp-3 max-w-2xl leading-relaxed">
            {current.synopsis}
          </p>

          <div className="flex items-center justify-center md:justify-start gap-5 mt-4 text-xs text-zinc-300 tabular-nums">
            <span className="flex items-center gap-1.5">
              <Heart className="w-4 h-4 text-[#D49FA8] fill-[#6B1D2A]" />
              <span>{formatCompactCount(current.likes)} Suka</span>
            </span>
            <span className="flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-zinc-400" />
              <span>{formatCompactCount(current.views)} Pembaca</span>
            </span>
          </div>

          <div className="mt-6 flex items-center justify-center md:justify-start gap-3">
            <button
              type="button"
              onClick={() => onSelectNovel(current)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] transition-colors active:scale-[0.98] cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              <span>Mulai Baca Gratis</span>
            </button>
          </div>

          {/* Mobile Pagination Dots placed cleanly BELOW CTA with safe >=16px margin (no arrows on mobile) */}
          {slides.length > 1 && (
            <div className="mt-5 flex md:hidden items-center justify-center gap-2" aria-label="Navigasi geser sorotan">
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  aria-label={`Tampilkan sorotan ${idx + 1}: ${slide.title}`}
                  aria-current={currentIndex === idx ? 'true' : undefined}
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    currentIndex === idx ? 'w-7 bg-[#6B1D2A]' : 'w-2 bg-zinc-600 hover:bg-zinc-400'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Desktop-only Arrow & Dot Controls */}
      {slides.length > 1 && (
        <div className="hidden md:flex absolute bottom-5 right-6 z-20 items-center gap-2">
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Sorotan sebelumnya"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 border border-white/10 text-[#F7F5F0] hover:bg-[#6B1D2A] transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-1.5 px-1">
            {slides.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`Tampilkan sorotan ${idx + 1}: ${slide.title}`}
                aria-current={currentIndex === idx ? 'true' : undefined}
                onClick={() => setCurrentIndex(idx)}
                className={`h-1.5 rounded-full transition-all cursor-pointer ${
                  currentIndex === idx ? 'w-6 bg-[#6B1D2A]' : 'w-2 bg-zinc-600 hover:bg-zinc-400'
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={handleNext}
            aria-label="Sorotan selanjutnya"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 border border-white/10 text-[#F7F5F0] hover:bg-[#6B1D2A] transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </section>
  );
};
