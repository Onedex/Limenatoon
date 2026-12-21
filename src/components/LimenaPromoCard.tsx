import React from 'react';
import { ExternalLink, Feather } from 'lucide-react';
import { LIMENA_WEBSITE_URL } from '../data/novels';
import { LimenaMark } from './LimenaLogo';

interface LimenaPromoCardProps {
  onOpenSubmit?: (defaultPurpose?: string) => void;
  compact?: boolean;
}

export const LimenaPromoCard: React.FC<LimenaPromoCardProps> = ({
  onOpenSubmit,
  compact = false,
}) => {
  return (
    <section
      aria-label="Promosi Penerbitan Limena"
      className={`relative overflow-hidden rounded-2xl bg-[#1F1F1F] border border-[#3A2328] shadow-xl ${
        compact ? 'p-5 sm:p-6 my-6' : 'p-6 sm:p-8 my-8'
      }`}
    >
      <div className="pointer-events-none absolute -right-12 -bottom-12 h-48 w-48 rounded-full bg-[#6B1D2A]/25 blur-3xl" />

      <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div className="flex flex-col md:flex-row md:items-start gap-3.5 md:gap-4 min-w-0 flex-1">
          {/* Desktop icon column */}
          <div className="hidden md:flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30">
            <LimenaMark size={26} inkColor="#F7F5F0" accentColor="#141414" />
          </div>

          <div className="min-w-0 flex-1">
            {/* Mobile icon + eyebrow row aligned flush with text & buttons below */}
            <div className="flex items-center gap-3 mb-2 md:mb-1">
              <div className="flex md:hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A] text-[#F7F5F0] shadow-md shadow-[#6B1D2A]/30">
                <LimenaMark size={20} inkColor="#F7F5F0" accentColor="#141414" />
              </div>
              <p className="text-[11px] font-semibold leading-snug tracking-wide text-[#D49FA8]">
                Limena Karya &amp; Limena Pustaka &bull; PT Lintas Menara Nalar
              </p>
            </div>

            <h3
              className={`font-editorial font-semibold text-[#F7F5F0] tracking-tight leading-snug ${
                compact ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
              }`}
            >
              Ingin Ceritamu Jadi Buku Cetak?
            </h3>
            <p className="mt-1.5 text-sm text-zinc-300 max-w-2xl leading-relaxed">
              Terbitkan karyamu menjadi buku ber-ISBN &amp; bersertifikat HKI bersama Limena Karya, atau selesaikan naskahmu dengan layanan Ghostwriting kami.
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full md:w-auto shrink-0">
          <a
            href={LIMENA_WEBSITE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 min-h-[44px] text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/30 hover:bg-[#4A121C] transition-colors active:scale-[0.98] whitespace-nowrap"
          >
            <span>Lihat Layanan Limena</span>
            <ExternalLink className="w-4 h-4 shrink-0" />
          </a>
          {onOpenSubmit && (
            <button
              type="button"
              onClick={() => onOpenSubmit('Terbit Buku ber-ISBN di Limena Karya')}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#3A3A3A] bg-[#141414] px-4 py-3 min-h-[44px] text-sm sm:text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Feather className="w-3.5 h-3.5 text-[#D49FA8] shrink-0" />
              <span>Kirim Draf</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
};
