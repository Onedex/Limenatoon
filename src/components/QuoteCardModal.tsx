import React, { useEffect, useState } from 'react';
import { Chapter, Novel } from '../data/novels';
import { X, Download, Copy, Check, Quote } from 'lucide-react';
import { trackAnalyticsEvent } from '../utils/analytics';
import { cleanChapterTitle } from '../utils/eligibility';

interface QuoteCardModalProps {
  isOpen: boolean;
  novel: Novel;
  chapter: Chapter;
  initialParagraphIndex?: number;
  onClose: () => void;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export const QuoteCardModal: React.FC<QuoteCardModalProps> = ({
  isOpen,
  novel,
  chapter,
  initialParagraphIndex = 0,
  onClose,
}) => {
  const paragraphs = chapter.content.filter((p) => p.trim().length > 0);
  const safeInitial =
    initialParagraphIndex >= 0 && initialParagraphIndex < paragraphs.length
      ? initialParagraphIndex
      : 0;

  const [selectedIdx, setSelectedIdx] = useState(safeInitial);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setSelectedIdx(safeInitial);
    setCopied(false);
  }, [isOpen, chapter.id, safeInitial]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen || paragraphs.length === 0) return null;

  const selectedQuote = paragraphs[selectedIdx] ?? paragraphs[0];

  const handleCopyQuote = async () => {
    const textToCopy = `"${selectedQuote}"\n\n— ${novel.title} (Bab ${chapter.chapterNumber}) oleh ${novel.author}\nBaca gratis di Limenatoon`;
    try {
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      trackAnalyticsEvent({
        type: 'quote_shared',
        novelId: novel.id,
        chapterId: chapter.id,
      });
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Background gradient (#141414 -> #2B1117 -> #141414)
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#141414');
    grad.addColorStop(0.55, '#2B1117');
    grad.addColorStop(1, '#141414');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Subtle radial maroon glow
    const rad = ctx.createRadialGradient(900, 180, 40, 900, 180, 520);
    rad.addColorStop(0, 'rgba(107, 29, 42, 0.45)');
    rad.addColorStop(1, 'rgba(107, 29, 42, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, 1080, 1350);

    // Frame hairline
    ctx.strokeStyle = 'rgba(247, 245, 240, 0.14)';
    ctx.lineWidth = 3;
    ctx.strokeRect(56, 56, 968, 1238);

    // Accent bar top-left
    ctx.fillStyle = '#6B1D2A';
    ctx.fillRect(108, 118, 96, 8);

    // Header label
    ctx.fillStyle = '#D49FA8';
    ctx.font = 'bold 26px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `${novel.label.toUpperCase()}  ·  BAB ${chapter.chapterNumber}`,
      108,
      172
    );

    // Decorative quote glyph
    ctx.fillStyle = '#6B1D2A';
    ctx.font = 'bold 120px Georgia, serif';
    ctx.fillText('“', 102, 310);

    // Quote prose
    ctx.fillStyle = '#F7F5F0';
    const fontSize = selectedQuote.length > 260 ? 38 : selectedQuote.length > 160 ? 44 : 50;
    const lineHeight = Math.round(fontSize * 1.48);
    ctx.font = `${fontSize}px Georgia, serif`;
    const lines = wrapCanvasText(ctx, selectedQuote, 864).slice(0, 13);
    lines.forEach((line, idx) => {
      const y = 365 + idx * lineHeight;
      ctx.fillText(line, 108, y);
    });

    // Bottom divider
    ctx.strokeStyle = '#6B1D2A';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(108, 1110);
    ctx.lineTo(972, 1110);
    ctx.stroke();

    // Title & Author
    ctx.fillStyle = '#F7F5F0';
    ctx.font = 'bold 34px Georgia, serif';
    ctx.fillText(novel.title.slice(0, 46), 108, 1168);

    ctx.fillStyle = '#D4D4D8';
    ctx.font = '26px system-ui, -apple-system, sans-serif';
    ctx.fillText(
      `Karya ${novel.author}  ·  ${cleanChapterTitle(chapter.title) || `Bab ${chapter.chapterNumber}`}`.slice(0, 58),
      108,
      1212
    );

    // Watermark
    ctx.fillStyle = '#D49FA8';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.fillText('Limenatoon  •  PT Lintas Menara Nalar', 108, 1262);

    const url = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.href = url;
    link.download = `${novel.id}-bab-${chapter.chapterNumber}-kutipan.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    trackAnalyticsEvent({
      type: 'quote_shared',
      novelId: novel.id,
      chapterId: chapter.id,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Kartu Kutipan Limenatoon"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl bg-[#1F1F1F] border border-[#2A2A2A] p-5 sm:p-6 shadow-2xl text-[#F7F5F0] space-y-5 my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#2A2A2A] pb-3.5">
          <div className="flex items-center gap-2">
            <Quote className="w-5 h-5 text-[#D49FA8]" />
            <h2 className="font-editorial text-lg font-semibold">Bagikan Kartu Kutipan</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup kartu kutipan"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Paragraph Picker */}
        <div>
          <label
            htmlFor="quote-paragraph-select"
            className="block text-xs font-semibold text-zinc-300 mb-1.5"
          >
            Pilih Paragraf Kutipan (Bab {chapter.chapterNumber})
          </label>
          <select
            id="quote-paragraph-select"
            value={selectedIdx}
            onChange={(e) => setSelectedIdx(Number(e.target.value))}
            className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-xs sm:text-sm text-[#F7F5F0] focus:border-[#6B1D2A] focus:outline-none"
          >
            {paragraphs.map((p, idx) => (
              <option key={idx} value={idx}>
                Paragraf {idx + 1}: {p.slice(0, 72)}
                {p.length > 72 ? '...' : ''}
              </option>
            ))}
          </select>
        </div>

        {/* Live Card Preview */}
        <div className="relative overflow-hidden rounded-2xl border border-[#F7F5F0]/15 bg-gradient-to-br from-[#141414] via-[#2B1117] to-[#141414] p-6 shadow-xl space-y-4">
          <div className="h-1 w-12 rounded-full bg-[#6B1D2A]" />
          <p className="text-[11px] font-bold tracking-wider uppercase text-[#D49FA8] tabular-nums">
            {novel.label} &bull; Bab {chapter.chapterNumber}
          </p>
          <blockquote className="font-editorial text-base sm:text-lg leading-relaxed text-[#F7F5F0]">
            &ldquo;{selectedQuote}&rdquo;
          </blockquote>
          <div className="border-t border-[#6B1D2A]/80 pt-3 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="font-editorial text-sm font-semibold text-[#F7F5F0] truncate">
                {novel.title}
              </p>
              <p className="text-xs text-zinc-400 truncate">
                Karya {novel.author}
              </p>
            </div>
            <span className="text-[10px] font-semibold text-[#D49FA8] shrink-0">
              Limenatoon
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <button
            type="button"
            onClick={handleCopyQuote}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#3A3A3A] bg-[#141414] px-4 py-3 text-xs font-semibold text-zinc-200 hover:border-[#6B1D2A] hover:text-[#F7F5F0] transition-colors cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Kutipan Disalin' : 'Salin Teks Kutipan'}</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-3 text-xs font-semibold text-[#F7F5F0] hover:bg-[#4A121C] shadow-lg shadow-[#6B1D2A]/30 transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Kartu (PNG)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
