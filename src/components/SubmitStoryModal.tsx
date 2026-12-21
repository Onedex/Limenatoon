import React, { useEffect, useState } from 'react';
import { X, CheckCircle2, MessageCircle, Send, ArrowLeft } from 'lucide-react';
import {
  LIMENA_ADMIN_WHATSAPP,
  SUBMISSION_GENRES,
  SUBMISSION_PURPOSES,
} from '../data/novels';
import {
  buildWhatsAppSubmissionUrl,
  validateSubmission,
  type StorySubmissionInput,
  type StorySubmissionRecord,
} from '../utils/filtering';
import { saveStorySubmission } from '../utils/storage';
import { isSupabaseConfigured } from '../lib/supabase';
import { saveSubmissionOnline } from '../services/supabaseDb';
import { LimenaMark } from './LimenaLogo';

interface SubmitStoryModalProps {
  isOpen: boolean;
  defaultPurpose?: string;
  currentUserId?: string | null;
  onClose: () => void;
  onSubmitted?: (record: StorySubmissionRecord) => void;
}

export const SubmitStoryModal: React.FC<SubmitStoryModalProps> = ({
  isOpen,
  defaultPurpose = 'Serial di Limenatoon',
  currentUserId = null,
  onClose,
  onSubmitted,
}) => {
  const [form, setForm] = useState<StorySubmissionInput>({
    authorName: '',
    title: '',
    genre: SUBMISSION_GENRES[0],
    purpose: defaultPurpose,
    synopsis: '',
    contact: '',
  });
  const [errors, setErrors] = useState<Partial<Record<keyof StorySubmissionInput, string>>>({});
  const [submittedRecord, setSubmittedRecord] = useState<StorySubmissionRecord | null>(null);

  useEffect(() => {
    if (isOpen) {
      setForm((prev) => ({
        ...prev,
        purpose: defaultPurpose || 'Serial di Limenatoon',
      }));
    }
  }, [isOpen, defaultPurpose]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleFieldChange = (field: keyof StorySubmissionInput, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const validationErrors = validateSubmission(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const record = saveStorySubmission(form);
    if (isSupabaseConfigured) {
      saveSubmissionOnline(form, currentUserId).catch(() => {
        // non-blocking archive sync
      });
    }
    setSubmittedRecord(record);
    setErrors({});
    onSubmitted?.(record);
  };

  const handleResetAndClose = () => {
    setSubmittedRecord(null);
    setErrors({});
    setForm({
      authorName: '',
      title: '',
      genre: SUBMISSION_GENRES[0],
      purpose: 'Serial di Limenatoon',
      synopsis: '',
      contact: '',
    });
    onClose();
  };

  const handleSendAnother = () => {
    setSubmittedRecord(null);
    setErrors({});
    setForm({
      authorName: '',
      title: '',
      genre: SUBMISSION_GENRES[0],
      purpose: 'Serial di Limenatoon',
      synopsis: '',
      contact: '',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="submit-story-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl rounded-2xl bg-[#1F1F1F] border border-[#2F2A2B] shadow-2xl text-[#F7F5F0] my-auto max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-[#2A2A2A] bg-[#1F1F1F]/95 backdrop-blur-md px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#6B1D2A]">
              <LimenaMark size={20} inkColor="#F7F5F0" accentColor="#141414" />
            </div>
            <div className="min-w-0">
              <h2
                id="submit-story-modal-title"
                className="text-base sm:text-lg font-bold text-[#F7F5F0] truncate"
              >
                Kirim Naskah ke Limenatoon &amp; Limena Karya
              </h2>
              <p className="text-[11px] text-zinc-400">
                PT Lintas Menara Nalar · Slot Penulis Baru
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup formulir kirim naskah"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 hover:bg-white/10 hover:text-[#F7F5F0] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {submittedRecord ? (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center py-2">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#6B1D2A]/25 border border-[#6B1D2A] text-[#F7F5F0] mb-3">
                  <CheckCircle2 className="w-7 h-7 text-[#D49FA8]" />
                </div>
                <h3 className="font-editorial text-xl font-semibold text-[#F7F5F0]">
                  Pengajuan Berhasil Disimpan
                </h3>
                <p className="mt-1.5 text-sm text-zinc-300 max-w-md leading-relaxed">
                  Terima kasih, <strong>{submittedRecord.authorName}</strong>. Ringkasan draf Anda telah dicatat secara lokal dengan nomor referensi <span className="font-mono text-[#D49FA8]">{submittedRecord.id}</span>.
                </p>
              </div>

              <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4 border-b border-[#2A2A2A] pb-2">
                  <span className="text-zinc-400 shrink-0">Judul</span>
                  <span className="font-semibold text-[#F7F5F0] text-right">{submittedRecord.title}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#2A2A2A] pb-2">
                  <span className="text-zinc-400 shrink-0">Genre</span>
                  <span className="text-[#F7F5F0] text-right">{submittedRecord.genre}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#2A2A2A] pb-2">
                  <span className="text-zinc-400 shrink-0">Tujuan</span>
                  <span className="text-[#D49FA8] font-medium text-right">{submittedRecord.purpose}</span>
                </div>
                <div className="flex justify-between gap-4 border-b border-[#2A2A2A] pb-2">
                  <span className="text-zinc-400 shrink-0">Kontak / WA</span>
                  <span className="text-[#F7F5F0] text-right tabular-nums">{submittedRecord.contact}</span>
                </div>
                <div>
                  <span className="text-zinc-400 block mb-1">Sinopsis Singkat</span>
                  <p className="text-zinc-300 leading-relaxed text-xs sm:text-sm">
                    {submittedRecord.synopsis}
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-3">
                <a
                  href={buildWhatsAppSubmissionUrl(submittedRecord, LIMENA_ADMIN_WHATSAPP)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-5 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/25 hover:bg-[#4A121C] transition-colors"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Kirim Ringkasan ke WhatsApp Admin</span>
                </a>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={handleSendAnother}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2A2A2A] bg-[#141414] px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-[#F7F5F0] hover:border-zinc-600 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>Kirim Naskah Lain</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAndClose}
                    className="flex-1 rounded-xl border border-[#2A2A2A] bg-[#262626] px-4 py-2.5 text-sm font-semibold text-[#F7F5F0] hover:bg-[#303030] transition-colors cursor-pointer"
                  >
                    Selesai
                  </button>
                </div>
              </div>

              <p className="text-center text-[11px] text-zinc-500">
                Nomor WhatsApp admin saat ini menggunakan placeholder untuk uji coba.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="author-name" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Nama Penulis <span className="text-[#D49FA8]">*</span>
                  </label>
                  <input
                    id="author-name"
                    type="text"
                    value={form.authorName}
                    onChange={(e) => handleFieldChange('authorName', e.target.value)}
                    placeholder="Contoh: Dina Larasati"
                    className="w-full rounded-xl bg-[#141414] border border-[#2F2F2F] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder-zinc-500 focus:outline-none focus:border-[#6B1D2A]"
                  />
                  {errors.authorName && (
                    <p className="mt-1 text-xs text-[#F2A6B1]">{errors.authorName}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="story-title" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Judul Cerita / Naskah <span className="text-[#D49FA8]">*</span>
                  </label>
                  <input
                    id="story-title"
                    type="text"
                    value={form.title}
                    onChange={(e) => handleFieldChange('title', e.target.value)}
                    placeholder="Contoh: Senja di Stasiun Gubeng"
                    className="w-full rounded-xl bg-[#141414] border border-[#2F2F2F] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder-zinc-500 focus:outline-none focus:border-[#6B1D2A]"
                  />
                  {errors.title && (
                    <p className="mt-1 text-xs text-[#F2A6B1]">{errors.title}</p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="story-genre" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Kategori / Genre <span className="text-[#D49FA8]">*</span>
                  </label>
                  <select
                    id="story-genre"
                    value={form.genre}
                    onChange={(e) => handleFieldChange('genre', e.target.value)}
                    className="w-full rounded-xl bg-[#141414] border border-[#2F2F2F] px-3.5 py-2.5 text-sm text-[#F7F5F0] focus:outline-none focus:border-[#6B1D2A]"
                  >
                    {SUBMISSION_GENRES.map((genre) => (
                      <option key={genre} value={genre}>
                        {genre}
                      </option>
                    ))}
                  </select>
                  {errors.genre && (
                    <p className="mt-1 text-xs text-[#F2A6B1]">{errors.genre}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="author-contact" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Nomor WhatsApp / Kontak <span className="text-[#D49FA8]">*</span>
                  </label>
                  <input
                    id="author-contact"
                    type="tel"
                    value={form.contact}
                    onChange={(e) => handleFieldChange('contact', e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full rounded-xl bg-[#141414] border border-[#2F2F2F] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder-zinc-500 focus:outline-none focus:border-[#6B1D2A] tabular-nums"
                  />
                  {errors.contact && (
                    <p className="mt-1 text-xs text-[#F2A6B1]">{errors.contact}</p>
                  )}
                </div>
              </div>

              <fieldset>
                <legend className="block text-xs font-semibold text-zinc-200 mb-2">
                  Tujuan Pengajuan <span className="text-[#D49FA8]">*</span>
                </legend>
                <div className="grid grid-cols-1 gap-2">
                  {SUBMISSION_PURPOSES.map((purpose) => {
                    const selected = form.purpose === purpose;
                    return (
                      <label
                        key={purpose}
                        className={`flex items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm cursor-pointer transition-colors ${
                          selected
                            ? 'bg-[#6B1D2A]/20 border-[#6B1D2A] text-[#F7F5F0] font-medium'
                            : 'bg-[#141414] border-[#2F2F2F] text-zinc-300 hover:border-zinc-600'
                        }`}
                      >
                        <input
                          type="radio"
                          name="submission-purpose"
                          value={purpose}
                          checked={selected}
                          onChange={() => handleFieldChange('purpose', purpose)}
                          className="accent-[#6B1D2A]"
                        />
                        <span>{purpose}</span>
                      </label>
                    );
                  })}
                </div>
                {errors.purpose && (
                  <p className="mt-1 text-xs text-[#F2A6B1]">{errors.purpose}</p>
                )}
              </fieldset>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="story-synopsis" className="block text-xs font-semibold text-zinc-200">
                    Sinopsis Singkat <span className="text-[#D49FA8]">*</span>
                  </label>
                  <span className="text-[11px] text-zinc-500 tabular-nums">
                    {form.synopsis.trim().length} karakter (min. 20)
                  </span>
                </div>
                <textarea
                  id="story-synopsis"
                  rows={4}
                  value={form.synopsis}
                  onChange={(e) => handleFieldChange('synopsis', e.target.value)}
                  placeholder="Ceritakan premis utama, konflik, dan daya tarik naskah Anda secara singkat..."
                  className="w-full rounded-xl bg-[#141414] border border-[#2F2F2F] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder-zinc-500 focus:outline-none focus:border-[#6B1D2A] resize-y"
                />
                {errors.synopsis && (
                  <p className="mt-1 text-xs text-[#F2A6B1]">{errors.synopsis}</p>
                )}
              </div>

              <div className="flex flex-col-reverse sm:flex-row gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#2F2F2F] bg-[#141414] px-5 py-3 text-sm font-medium text-zinc-300 hover:text-[#F7F5F0] hover:border-zinc-600 transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-6 py-3 text-sm font-semibold text-[#F7F5F0] shadow-lg shadow-[#6B1D2A]/25 hover:bg-[#4A121C] transition-colors active:scale-[0.98] cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>Kirim Pengajuan</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
