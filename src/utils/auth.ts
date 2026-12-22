export type UserRole = 'member' | 'admin';

export interface SafeUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
  saweriaUrl?: string | null;
  createdAt: number;
}

export interface RegisterInput {
  fullName: string;
  username: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export const ADMIN_CODE_ERROR_MESSAGE = 'Kode akses tidak valid.';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/^@/, '');
}

export function validateLoginForm(
  input: LoginInput
): Partial<Record<keyof LoginInput, string>> {
  const errors: Partial<Record<keyof LoginInput, string>> = {};
  const cleanEmail = input.email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    errors.email = 'Masukkan alamat email yang valid.';
  }
  if (!input.password) {
    errors.password = 'Password wajib diisi.';
  }

  return errors;
}

export function validateRegistration(
  input: RegisterInput
): Partial<Record<keyof RegisterInput, string>> {
  const errors: Partial<Record<keyof RegisterInput, string>> = {};
  const cleanName = input.fullName.trim();
  const cleanUser = normalizeUsername(input.username);
  const cleanEmail = input.email.trim().toLowerCase();

  if (cleanName.length < 2) {
    errors.fullName = 'Nama lengkap minimal 2 karakter.';
  }
  if (!/^[a-z0-9_]{3,24}$/.test(cleanUser)) {
    errors.username = 'Username 3–24 karakter (huruf kecil, angka, garis bawah).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    errors.email = 'Masukkan alamat email yang valid.';
  }
  if (input.password.length < 6) {
    errors.password = 'Password minimal 6 karakter.';
  }

  return errors;
}

export function normalizeSaweriaUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const lower = trimmed.toLowerCase();
  let canonical = trimmed;
  if (lower.startsWith('https://saweria.co/')) {
    canonical = `https://saweria.co/${trimmed.slice('https://saweria.co/'.length)}`;
  } else if (lower.startsWith('http://saweria.co/')) {
    canonical = `http://saweria.co/${trimmed.slice('http://saweria.co/'.length)}`;
  }

  return canonical;
}

export function validateSaweriaUrl(raw: string): string | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  if (/\s/.test(trimmed)) {
    return 'Link Saweria tidak boleh mengandung spasi.';
  }

  const lower = trimmed.toLowerCase();
  if (!lower.startsWith('https://saweria.co/') && !lower.startsWith('http://saweria.co/')) {
    return 'Link Saweria harus diawali https://saweria.co/ atau http://saweria.co/.';
  }

  const normalized = normalizeSaweriaUrl(trimmed);
  if (!normalized) return undefined;

  try {
    const parsed = new URL(normalized);
    if (
      (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') ||
      parsed.hostname !== 'saweria.co'
    ) {
      return 'Link Saweria harus diawali https://saweria.co/ atau http://saweria.co/.';
    }
    const slug = parsed.pathname.replace(/^\/+|\/+$/g, '');
    if (!slug) {
      return 'Lengkapi link Saweria dengan username Anda (contoh: https://saweria.co/username).';
    }
  } catch {
    return 'Format Link Saweria tidak valid (contoh: https://saweria.co/username).';
  }

  return undefined;
}

export const LIMENATOON_DEFAULT_SAWERIA_URL = 'https://saweria.co/limenatoon';

export function getSafeSaweriaHref(raw?: string | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  if (validateSaweriaUrl(raw)) return null;
  return normalizeSaweriaUrl(raw);
}

export function resolveSaweriaSupportTarget(authorSaweriaUrl?: string | null): {
  href: string;
  label: string;
  isAuthorPersonal: boolean;
} {
  const personalHref = getSafeSaweriaHref(authorSaweriaUrl);
  if (personalHref) {
    return {
      href: personalHref,
      label: 'Suka cerita ini? Dukung penulis via Saweria',
      isAuthorPersonal: true,
    };
  }
  return {
    href: LIMENATOON_DEFAULT_SAWERIA_URL,
    label: 'Suka cerita ini? Dukung tim Limenatoon via Saweria',
    isAuthorPersonal: false,
  };
}

export function mapProfileToSafeUser(params: {
  id: string;
  email: string;
  fullName: string;
  username: string;
  role: string;
  saweriaUrl?: string | null;
  createdAt?: string | number | null;
}): SafeUser {
  const normalizedRole: UserRole = params.role === 'admin' ? 'admin' : 'member';
  const parsedTime =
    typeof params.createdAt === 'number'
      ? params.createdAt
      : params.createdAt
      ? Date.parse(params.createdAt) || Date.now()
      : Date.now();
  const cleanSaweria =
    typeof params.saweriaUrl === 'string' && params.saweriaUrl.trim()
      ? params.saweriaUrl.trim()
      : null;

  return {
    id: params.id,
    email: params.email,
    fullName: params.fullName,
    username: params.username,
    role: normalizedRole,
    saweriaUrl: cleanSaweria,
    createdAt: parsedTime,
  };
}
