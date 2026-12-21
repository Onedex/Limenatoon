import type { Novel } from '../data/novels';

export interface FilterCriteria {
  label?: string;
  genre?: string;
  day?: string;
  query?: string;
}

export interface StorySubmissionInput {
  authorName: string;
  title: string;
  genre: string;
  purpose: string;
  synopsis: string;
  contact: string;
}

export interface StorySubmissionRecord extends StorySubmissionInput {
  id: string;
  submittedAt: number;
}

export function filterNovels(novels: Novel[], criteria: FilterCriteria): Novel[] {
  const normalizedQuery = (criteria.query ?? '').trim().toLowerCase();

  return novels.filter((novel) => {
    if (criteria.label && criteria.label !== 'Semua' && novel.label !== criteria.label) {
      return false;
    }

    if (
      criteria.genre &&
      criteria.genre !== 'Semua' &&
      novel.genre !== criteria.genre &&
      !novel.genres.includes(criteria.genre)
    ) {
      return false;
    }

    if (criteria.day && novel.releaseDay !== criteria.day) {
      return false;
    }

    if (normalizedQuery) {
      const haystack = [
        novel.title,
        novel.author,
        novel.genre,
        novel.label,
        ...novel.genres,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

export function formatCompactCount(count: number): string {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1)}K`;
  }
  return String(count);
}

export function validateSubmission(
  input: StorySubmissionInput
): Partial<Record<keyof StorySubmissionInput, string>> {
  const errors: Partial<Record<keyof StorySubmissionInput, string>> = {};

  if (!input.authorName.trim()) {
    errors.authorName = 'Nama penulis wajib diisi.';
  }
  if (!input.title.trim()) {
    errors.title = 'Judul cerita atau naskah wajib diisi.';
  }
  if (!input.genre.trim()) {
    errors.genre = 'Pilih kategori atau genre.';
  }
  if (!input.purpose.trim()) {
    errors.purpose = 'Pilih tujuan pengajuan.';
  }
  if (input.synopsis.trim().length < 20) {
    errors.synopsis = 'Sinopsis singkat minimal 20 karakter.';
  }

  const digitsOnly = input.contact.replace(/\D/g, '');
  if (!input.contact.trim()) {
    errors.contact = 'Nomor WhatsApp atau kontak wajib diisi.';
  } else if (digitsOnly.length < 8) {
    errors.contact = 'Masukkan nomor WhatsApp/kontak yang valid.';
  }

  return errors;
}

export function buildWhatsAppSubmissionUrl(
  submission: StorySubmissionInput,
  adminPhone: string
): string {
  const cleanPhone = adminPhone.replace(/\D/g, '');
  const lines = [
    'Halo Admin Limena, saya ingin mengajukan draf cerita/naskah:',
    '',
    `• Nama Penulis: ${submission.authorName.trim()}`,
    `• Judul Cerita/Naskah: ${submission.title.trim()}`,
    `• Genre: ${submission.genre.trim()}`,
    `• Tujuan Pengajuan: ${submission.purpose.trim()}`,
    `• Kontak/WA Penulis: ${submission.contact.trim()}`,
    '',
    'Sinopsis Singkat:',
    submission.synopsis.trim(),
    '',
    'Dikirim melalui Limenatoon (PT Lintas Menara Nalar).',
  ];

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
