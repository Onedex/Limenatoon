export type UserRole = 'member' | 'admin';

export interface SafeUser {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: UserRole;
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

export function mapProfileToSafeUser(params: {
  id: string;
  email: string;
  fullName: string;
  username: string;
  role: string;
  createdAt?: string | number | null;
}): SafeUser {
  const normalizedRole: UserRole = params.role === 'admin' ? 'admin' : 'member';
  const parsedTime =
    typeof params.createdAt === 'number'
      ? params.createdAt
      : params.createdAt
      ? Date.parse(params.createdAt) || Date.now()
      : Date.now();

  return {
    id: params.id,
    email: params.email,
    fullName: params.fullName,
    username: params.username,
    role: normalizedRole,
    createdAt: parsedTime,
  };
}
