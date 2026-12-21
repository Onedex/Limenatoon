import React, { useState, useEffect } from 'react';
import { X, LogIn, UserPlus, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';
import {
  SafeUser,
  ADMIN_CODE_ERROR_MESSAGE,
  validateLoginForm,
  validateRegistration,
} from '../utils/auth';
import {
  signInWithSupabase,
  signUpMemberWithSupabase,
  upgradeAccountToAdminWithRpc,
  fetchUserProfile,
} from '../services/supabaseDb';
import { isSupabaseConfigured, SUPABASE_NOT_CONFIGURED_MESSAGE } from '../lib/supabase';
import { LimenaMark } from './LimenaLogo';

export type AuthMode = 'login' | 'register_member' | 'register_admin';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: AuthMode;
  currentUser: SafeUser | null;
  onClose: () => void;
  onAuthenticated: (user: SafeUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'login',
  currentUser,
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Member registration fields
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regErrors, setRegErrors] = useState<Record<string, string | undefined>>({});
  const [regNotice, setRegNotice] = useState('');

  // Admin portal fields (hidden unless opened from footer link "Portal Tim Limena")
  const [adminCode, setAdminCode] = useState('');
  const [adminError, setAdminError] = useState('');
  const [adminHasAccount, setAdminHasAccount] = useState(true);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setLoginError('');
      setRegErrors({});
      setRegNotice('');
      setAdminError('');
      setAdminCode('');
      setSubmitting(false);
    }
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setLoginError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }
    const validation = validateLoginForm({ email: loginEmail, password: loginPassword });
    if (validation.email || validation.password) {
      setLoginError(validation.email || validation.password || 'Periksa kembali data login.');
      return;
    }

    setSubmitting(true);
    setLoginError('');
    const result = await signInWithSupabase(loginEmail, loginPassword);
    setSubmitting(false);

    if (result.error || !result.user) {
      setLoginError(result.error ?? 'Email atau password tidak sesuai.');
      return;
    }

    onAuthenticated(result.user);
    setLoginEmail('');
    setLoginPassword('');
    onClose();
  };

  const handleMemberRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setRegErrors({ form: SUPABASE_NOT_CONFIGURED_MESSAGE });
      return;
    }

    const validation = validateRegistration({
      fullName,
      username,
      email: regEmail,
      password: regPassword,
    });
    setRegErrors(validation);
    if (Object.keys(validation).length > 0) return;

    setSubmitting(true);
    setRegNotice('');
    const result = await signUpMemberWithSupabase({
      fullName,
      username,
      email: regEmail,
      password: regPassword,
    });
    setSubmitting(false);

    if (result.needsEmailVerification) {
      setRegNotice(result.error ?? 'Periksa email Anda untuk mengaktifkan akun.');
      return;
    }

    if (result.error || !result.user) {
      setRegErrors({ form: result.error ?? 'Gagal membuat akun member.' });
      return;
    }

    onAuthenticated(result.user);
    setFullName('');
    setUsername('');
    setRegEmail('');
    setRegPassword('');
    onClose();
  };

  const handleAdminPortalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSupabaseConfigured) {
      setAdminError(SUPABASE_NOT_CONFIGURED_MESSAGE);
      return;
    }

    if (!adminCode.trim()) {
      setAdminError(ADMIN_CODE_ERROR_MESSAGE);
      return;
    }

    setSubmitting(true);
    setAdminError('');

    let activeUser = currentUser;

    if (!activeUser) {
      if (adminHasAccount) {
        const validation = validateLoginForm({ email: loginEmail, password: loginPassword });
        if (validation.email || validation.password) {
          setSubmitting(false);
          setAdminError('Masukkan email dan password yang valid terlebih dahulu.');
          return;
        }
        const signInRes = await signInWithSupabase(loginEmail, loginPassword);
        if (signInRes.error || !signInRes.user) {
          setSubmitting(false);
          setAdminError(signInRes.error ?? 'Email atau password tidak sesuai.');
          return;
        }
        activeUser = signInRes.user;
      } else {
        const validation = validateRegistration({
          fullName,
          username,
          email: regEmail,
          password: regPassword,
        });
        if (Object.keys(validation).length > 0) {
          setSubmitting(false);
          setAdminError(
            validation.fullName ||
              validation.username ||
              validation.email ||
              validation.password ||
              'Periksa kembali data pendaftaran.'
          );
          return;
        }
        const signUpRes = await signUpMemberWithSupabase({
          fullName,
          username,
          email: regEmail,
          password: regPassword,
        });
        if (signUpRes.needsEmailVerification) {
          setSubmitting(false);
          setAdminError(
            'Konfirmasi email Anda terlebih dahulu, lalu masuk kembali melalui Portal Tim Limena.'
          );
          return;
        }
        if (signUpRes.error || !signUpRes.user) {
          setSubmitting(false);
          setAdminError(signUpRes.error ?? 'Gagal membuat akun.');
          return;
        }
        activeUser = signUpRes.user;
      }
    }

    const upgradeRes = await upgradeAccountToAdminWithRpc(adminCode);
    if (!upgradeRes.success) {
      setSubmitting(false);
      // Selalu pesan netral tanpa petunjuk kode rahasia
      setAdminError(ADMIN_CODE_ERROR_MESSAGE);
      onAuthenticated(activeUser);
      return;
    }

    const refreshed = await fetchUserProfile(activeUser.id, activeUser.email);
    setSubmitting(false);
    onAuthenticated(refreshed ?? { ...activeUser, role: 'admin' });
    setAdminCode('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl bg-[#1F1F1F] border border-[#2F2A2B] shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#2A2A2A] bg-[#181818]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#6B1D2A] text-[#F7F5F0]">
              <LimenaMark size={18} inkColor="#F7F5F0" accentColor="#141414" />
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="font-editorial text-lg font-semibold text-[#F7F5F0] leading-tight"
              >
                {mode === 'login'
                  ? 'Masuk ke Limenatoon'
                  : mode === 'register_admin'
                  ? 'Portal Tim Limena'
                  : 'Daftar Member Baru'}
              </h2>
              <p className="text-[11px] text-[#D49FA8]">
                BY LIMENA &bull; PT LINTAS MENARA NALAR
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela akun"
            className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Public Mode Tabs (Only Masuk & Daftar Member — Admin Portal is hidden in Pustaka footer) */}
        {mode !== 'register_admin' && (
          <div
            className="grid grid-cols-2 gap-1.5 p-2 bg-[#141414] border-b border-[#2A2A2A]"
            role="tablist"
            aria-label="Mode Autentikasi"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              onClick={() => {
                setMode('login');
                setLoginError('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'login'
                  ? 'bg-[#6B1D2A] text-[#F7F5F0]'
                  : 'text-zinc-400 hover:text-[#F7F5F0]'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register_member'}
              onClick={() => {
                setMode('register_member');
                setRegErrors({});
                setRegNotice('');
              }}
              className={`py-2 px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'register_member'
                  ? 'bg-[#6B1D2A] text-[#F7F5F0]'
                  : 'text-zinc-400 hover:text-[#F7F5F0]'
              }`}
            >
              Daftar Member
            </button>
          </div>
        )}

        <div className="p-5 sm:p-6">
          {!isSupabaseConfigured && (
            <div className="mb-4 rounded-xl bg-[#2A191D] border border-[#6B1D2A]/70 px-3.5 py-3 text-xs text-[#F7F5F0] leading-relaxed">
              {SUPABASE_NOT_CONFIGURED_MESSAGE}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLoginSubmit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  value={loginEmail}
                  onChange={(e) => {
                    setLoginEmail(e.target.value);
                    setLoginError('');
                  }}
                  placeholder="nama@email.com"
                  className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="auth-password" className="block text-xs font-semibold text-zinc-200 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => {
                      setLoginPassword(e.target.value);
                      setLoginError('');
                    }}
                    placeholder="Masukkan password"
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 pr-10 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              {loginError && <p className="text-xs text-red-400">{loginError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-3 text-sm font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <LogIn className="w-4 h-4" />
                <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
              </button>
            </form>
          )}

          {mode === 'register_member' && (
            <form onSubmit={handleMemberRegisterSubmit} className="space-y-3.5" noValidate>
              <div>
                <label htmlFor="reg-fullname" className="block text-xs font-semibold text-zinc-200 mb-1">
                  Nama Lengkap *
                </label>
                <input
                  id="reg-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    setRegErrors((p) => ({ ...p, fullName: undefined, form: undefined }));
                  }}
                  placeholder="Nama lengkap Anda"
                  className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                />
                {regErrors.fullName && <p className="mt-1 text-xs text-red-400">{regErrors.fullName}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="reg-username" className="block text-xs font-semibold text-zinc-200 mb-1">
                    Username *
                  </label>
                  <input
                    id="reg-username"
                    type="text"
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value);
                      setRegErrors((p) => ({ ...p, username: undefined, form: undefined }));
                    }}
                    placeholder="nama_penulis"
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                  />
                  {regErrors.username && <p className="mt-1 text-xs text-red-400">{regErrors.username}</p>}
                </div>

                <div>
                  <label htmlFor="reg-email" className="block text-xs font-semibold text-zinc-200 mb-1">
                    Email *
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    autoComplete="email"
                    value={regEmail}
                    onChange={(e) => {
                      setRegEmail(e.target.value);
                      setRegErrors((p) => ({ ...p, email: undefined, form: undefined }));
                    }}
                    placeholder="nama@email.com"
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                  />
                  {regErrors.email && <p className="mt-1 text-xs text-red-400">{regErrors.email}</p>}
                </div>
              </div>

              <div>
                <label htmlFor="reg-password" className="block text-xs font-semibold text-zinc-200 mb-1">
                  Password (min. 6 karakter) *
                </label>
                <div className="relative">
                  <input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={regPassword}
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setRegErrors((p) => ({ ...p, password: undefined, form: undefined }));
                    }}
                    placeholder="Buat password aman"
                    className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 pr-10 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {regErrors.password && <p className="mt-1 text-xs text-red-400">{regErrors.password}</p>}
              </div>

              {regErrors.form && <p className="text-xs text-red-400">{regErrors.form}</p>}
              {regNotice && (
                <p className="text-xs text-emerald-300 rounded-xl bg-emerald-950/60 border border-emerald-700/60 p-3">
                  {regNotice}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-3 text-sm font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-60 transition-colors cursor-pointer mt-2"
              >
                <UserPlus className="w-4 h-4" />
                <span>{submitting ? 'Mendaftarkan...' : 'Daftar Akun Gratis'}</span>
              </button>
            </form>
          )}

          {mode === 'register_admin' && (
            <form onSubmit={handleAdminPortalSubmit} className="space-y-4" noValidate>
              {currentUser ? (
                <div className="rounded-xl bg-[#141414] border border-[#2A2A2A] p-3.5 text-xs text-zinc-300">
                  Masuk sebagai <strong className="text-[#F7F5F0]">{currentUser.fullName}</strong> (@{currentUser.username})
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#141414] rounded-xl border border-[#2A2A2A]">
                    <button
                      type="button"
                      onClick={() => {
                        setAdminHasAccount(true);
                        setAdminError('');
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        adminHasAccount ? 'bg-[#6B1D2A] text-[#F7F5F0]' : 'text-zinc-400'
                      }`}
                    >
                      Sudah Punya Akun
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAdminHasAccount(false);
                        setAdminError('');
                      }}
                      className={`py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        !adminHasAccount ? 'bg-[#6B1D2A] text-[#F7F5F0]' : 'text-zinc-400'
                      }`}
                    >
                      Daftar Baru
                    </button>
                  </div>

                  {!adminHasAccount && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="portal-name" className="block text-xs font-semibold text-zinc-200 mb-1">
                          Nama Lengkap
                        </label>
                        <input
                          id="portal-name"
                          type="text"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder="Nama lengkap"
                          className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3 py-2 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label htmlFor="portal-username" className="block text-xs font-semibold text-zinc-200 mb-1">
                          Username
                        </label>
                        <input
                          id="portal-username"
                          type="text"
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="username"
                          className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3 py-2 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label htmlFor="portal-email" className="block text-xs font-semibold text-zinc-200 mb-1">
                      Email
                    </label>
                    <input
                      id="portal-email"
                      type="email"
                      value={adminHasAccount ? loginEmail : regEmail}
                      onChange={(e) =>
                        adminHasAccount
                          ? setLoginEmail(e.target.value)
                          : setRegEmail(e.target.value)
                      }
                      placeholder="nama@email.com"
                      className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="portal-password" className="block text-xs font-semibold text-zinc-200 mb-1">
                      Password
                    </label>
                    <input
                      id="portal-password"
                      type={showPassword ? 'text' : 'password'}
                      value={adminHasAccount ? loginPassword : regPassword}
                      onChange={(e) =>
                        adminHasAccount
                          ? setLoginPassword(e.target.value)
                          : setRegPassword(e.target.value)
                      }
                      placeholder="Masukkan password"
                      className="w-full rounded-xl bg-[#141414] border border-[#333333] px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                    />
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="portal-secret-code"
                  className="flex items-center gap-1.5 text-xs font-semibold text-[#D49FA8] mb-1.5"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Kode Akses *</span>
                </label>
                <input
                  id="portal-secret-code"
                  type="password"
                  autoComplete="off"
                  value={adminCode}
                  onChange={(e) => {
                    setAdminCode(e.target.value);
                    setAdminError('');
                  }}
                  placeholder="Masukkan kode akses"
                  className="w-full rounded-xl bg-[#141414] border border-[#6B1D2A]/70 px-3.5 py-2.5 text-sm text-[#F7F5F0] placeholder:text-zinc-500 focus:border-[#6B1D2A] focus:outline-none"
                />
              </div>

              {adminError && <p className="text-xs text-red-400">{adminError}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#6B1D2A] px-4 py-3 text-sm font-semibold text-[#F7F5F0] hover:bg-[#4A121C] disabled:opacity-60 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>{submitting ? 'Memverifikasi...' : 'Verifikasi Akses'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
