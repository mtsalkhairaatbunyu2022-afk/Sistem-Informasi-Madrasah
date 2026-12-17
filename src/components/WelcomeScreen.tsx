import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Cloud,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  LogOut,
  Mail,
  Power,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
  UserPlus,
  Wifi,
  WifiOff,
  X,
  ChevronRight,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';
import { useAppUpdate } from '../context/UpdateContext';
import MadrasahLogoPair from './MadrasahLogoPair';
import PWAInstallButton from './PWAInstallButton';
import RunningText from './RunningText';

interface Props {
  onEnter: () => void;
  onEnterOffline: () => void;
}

interface SavedAccount {
  email: string;
  displayName: string;
  lastUsedAt: number;
  authMethod?: 'password' | 'google';
}

const SAVED_ACCOUNTS_KEY = 'sim_saved_accounts_v1';

function loadSavedAccounts(): SavedAccount[] {
  try {
    const raw = localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is SavedAccount =>
          Boolean(item) &&
          typeof item.email === 'string' &&
          item.email.includes('@') &&
          typeof item.displayName === 'string'
      )
      .slice(0, 8);
  } catch {
    return [];
  }
}

function persistSavedAccounts(accounts: SavedAccount[]) {
  try {
    localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts.slice(0, 8)));
  } catch {
    // Ignore storage quota errors
  }
}

export default function WelcomeScreen({ onEnter, onEnterOffline }: Props) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const {
    user,
    authReady,
    isSigningIn,
    authError,
    authSuccess,
    clearAuthMessages,
    signInWithGoogle,
    signInWithEmail,
    registerWithEmail,
    sendPasswordReset,
    resendVerificationEmail,
    reloadUserVerification,
    logout,
  } = useAuth();
  const { updateAvailable, isChecking, isUpdating, checkForUpdates, applyUpdate } = useAppUpdate();

  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Saved quick-pick accounts on this device (stores ONLY displayName & email, never password)
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>(loadSavedAccounts);
  const [selectedAccount, setSelectedAccount] = useState<SavedAccount | null>(() => {
    const initial = loadSavedAccounts();
    return initial.length === 1 ? initial[0] : null;
  });
  const [useManualEmail, setUseManualEmail] = useState<boolean>(() => loadSavedAccounts().length === 0);
  const [rememberAccount, setRememberAccount] = useState(true);
  const [closeFallbackNotice, setCloseFallbackNotice] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const addOrUpdateSavedAccount = (
    accountEmail: string,
    displayName: string,
    authMethod?: 'password' | 'google'
  ) => {
    const normalizedEmail = accountEmail.trim();
    if (!normalizedEmail) return;
    const cleanName = displayName.trim() || normalizedEmail.split('@')[0];

    setSavedAccounts((prev) => {
      const existing = prev.find(
        (acc) => acc.email.toLowerCase() === normalizedEmail.toLowerCase()
      );
      const entry: SavedAccount = {
        email: normalizedEmail,
        displayName: cleanName,
        lastUsedAt: Date.now(),
        authMethod: authMethod || existing?.authMethod,
      };
      const filtered = prev.filter(
        (acc) => acc.email.toLowerCase() !== normalizedEmail.toLowerCase()
      );
      const next: SavedAccount[] = [entry, ...filtered].slice(0, 8);
      persistSavedAccounts(next);
      setSelectedAccount(entry);
      return next;
    });
    setUseManualEmail(false);
  };

  // Automatically remember verified user on this device when logged in
  useEffect(() => {
    if (user && user.emailVerified && user.email && rememberAccount) {
      const isGoogle = user.providerData?.some((p) => p.providerId === 'google.com');
      const isPassword = user.providerData?.some((p) => p.providerId === 'password');
      const detectedMethod: 'password' | 'google' | undefined = isPassword
        ? 'password'
        : isGoogle
        ? 'google'
        : undefined;

      addOrUpdateSavedAccount(
        user.email,
        user.displayName || user.email.split('@')[0],
        detectedMethod
      );
    }
  }, [user, rememberAccount]);

  // Auto-focus password field when user clicks a saved account
  useEffect(() => {
    if (selectedAccount && authMode === 'login' && !useManualEmail) {
      window.setTimeout(() => {
        passwordInputRef.current?.focus();
      }, 60);
    }
  }, [selectedAccount, authMode, useManualEmail]);

  const handleRemoveSavedAccount = (
    e: React.MouseEvent,
    accountEmail: string
  ) => {
    e.stopPropagation();
    setSavedAccounts((prev) => {
      const next = prev.filter(
        (acc) => acc.email.toLowerCase() !== accountEmail.toLowerCase()
      );
      persistSavedAccounts(next);
      if (selectedAccount?.email.toLowerCase() === accountEmail.toLowerCase()) {
        setSelectedAccount(next.length === 1 ? next[0] : null);
      }
      if (next.length === 0) {
        setUseManualEmail(true);
      }
      return next;
    });
  };

  const handleSelectSavedAccount = (acc: SavedAccount) => {
    setLocalError(null);
    clearAuthMessages();
    setSelectedAccount(acc);
    setEmail(acc.email);
    setPassword('');
    setUseManualEmail(false);
  };

  const switchMode = (mode: 'login' | 'register') => {
    setAuthMode(mode);
    setLocalError(null);
    clearAuthMessages();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const targetEmail =
      !useManualEmail && selectedAccount ? selectedAccount.email : email;
    const signedUser = await signInWithEmail(targetEmail, password);
    if (signedUser && signedUser.emailVerified) {
      if (rememberAccount && signedUser.email) {
        addOrUpdateSavedAccount(
          signedUser.email,
          signedUser.displayName || signedUser.email.split('@')[0],
          'password'
        );
      }
      setPassword('');
      onEnter();
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    clearAuthMessages();

    if (password.length < 6) {
      setLocalError('Password minimal harus 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('Konfirmasi password tidak sama dengan password.');
      return;
    }

    const createdUser = await registerWithEmail(nama, email, password);
    if (createdUser) {
      addOrUpdateSavedAccount(email, nama, 'password');
      setPassword('');
      setConfirmPassword('');
    }
  };

  const handleGoogleEnter = async () => {
    setLocalError(null);
    const signedUser = await signInWithGoogle();
    if (signedUser && signedUser.emailVerified) {
      if (signedUser.email) {
        addOrUpdateSavedAccount(
          signedUser.email,
          signedUser.displayName || signedUser.email.split('@')[0],
          'google'
        );
      }
      onEnter();
    }
  };

  const handleVerifyCheck = async () => {
    setLocalError(null);
    const verified = await reloadUserVerification();
    if (verified) {
      onEnter();
    }
  };

  const handleCloseApp = async () => {
    setCloseFallbackNotice(false);
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen exit errors
    }

    try {
      window.close();
    } catch {
      // Ignore if browser blocks script close
    }

    window.setTimeout(() => {
      if (!window.closed) {
        setCloseFallbackNotice(true);
      }
    }, 350);
  };

  const displayedError = localError || authError;
  const activeLoginEmail =
    !useManualEmail && selectedAccount ? selectedAccount.email : email;

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col relative overflow-x-hidden">
      {/* Running Text di halaman awal aplikasi */}
      <div className="w-full sticky top-0 z-20 bg-gradient-to-br from-white/90 via-emerald-200/75 to-emerald-600/60 backdrop-blur-md text-green-950 py-3.5 sm:py-4 border-t border-white/90 border-b-2 border-emerald-500/40 shadow-[0_10px_25px_-5px_rgba(6,95,70,0.18),0_4px_10px_-2px_rgba(16,185,129,0.12),inset_0_2px_4px_rgba(255,255,255,0.95),inset_0_-3px_6px_rgba(16,185,129,0.28)] overflow-hidden flex items-center select-none cursor-default">
        <RunningText
          text="MTs Al-Khairaat Bunyu"
          textClassName="font-black text-2xl sm:text-[30px] tracking-widest text-green-950 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)] leading-none"
        />
      </div>

      <div className="flex-1 w-full flex flex-col p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex-1 w-full bg-gradient-to-b from-green-950/85 via-green-900/80 to-emerald-950/85 backdrop-blur-md rounded-2xl shadow-2xl shadow-green-950/30 border border-green-800/60 p-5 sm:p-8 flex flex-col items-center justify-center text-center"
        >
          <div className="w-full max-w-md space-y-4">
            <h1 className="text-2xl sm:text-3xl font-black text-white tracking-tight drop-shadow-md text-3d-animated">
              Sistem Informasi Madrasah
            </h1>

            <div className="flex justify-center">
              <MadrasahLogoPair size="lg" />
            </div>

            <div className="space-y-1.5">
              <div className="inline-flex items-center px-3 py-0.5 text-[10px] sm:text-xs font-black rounded-full bg-green-950/50 text-white border border-green-600/50">
                <span>MTs Al-Khairaat Bunyu</span>
              </div>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {isOnline ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold rounded-full bg-green-950/70 text-green-300 border border-green-600/40">
                    <Wifi size={12} className="text-green-400" />
                    <span>Koneksi Online Aktif</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold rounded-full bg-amber-950/75 text-amber-300 border border-amber-700/40 animate-pulse">
                    <WifiOff size={12} className="text-amber-400" />
                    <span>Mode Offline Aktif</span>
                  </span>
                )}

                {authReady && user && user.emailVerified && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold rounded-full bg-emerald-950/80 text-emerald-200 border border-emerald-500/40">
                    <Cloud size={12} className="text-emerald-300" />
                    <span>{user.displayName || 'Pengguna Madrasah'}</span>
                  </span>
                )}
              </div>
            </div>

            {displayedError && (
              <div className="p-3 rounded-lg bg-red-950/85 border border-red-400/50 text-red-100 text-xs text-left flex items-start gap-2">
                <AlertCircle size={16} className="text-red-300 shrink-0 mt-0.5" />
                <span>{displayedError}</span>
              </div>
            )}

            {authSuccess && (
              <div className="p-3 rounded-lg bg-emerald-950/90 border border-emerald-400/50 text-emerald-100 text-xs text-left flex items-start gap-2">
                <CheckCircle2 size={16} className="text-emerald-300 shrink-0 mt-0.5" />
                <span>{authSuccess}</span>
              </div>
            )}

            <div className="space-y-3 pt-1">
              {!isOnline && !(user && user.emailVerified) && (
                <div className="bg-amber-50/95 rounded-2xl p-4 shadow-xl border border-amber-300 text-left space-y-2.5">
                  <div className="flex items-start gap-2.5">
                    <WifiOff size={18} className="text-amber-700 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="text-xs sm:text-sm font-bold text-amber-950">
                        Mode Offline Siap Digunakan
                      </p>
                      <p className="text-[11px] sm:text-xs text-amber-900 leading-relaxed">
                        Aplikasi dapat langsung dibuka penuh tanpa internet menggunakan penyimpanan perangkat. Data dapat disinkronkan ke Cloud kapan saja saat online.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onEnterOffline}
                    className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-green-950 font-black text-xs sm:text-sm shadow-sm transition-all flex items-center justify-center gap-2"
                  >
                    <WifiOff size={15} />
                    <span>Masuk Mode Offline</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                </div>
              )}

              {!authReady && isOnline ? (
                <div className="w-full py-3 px-6 rounded-xl bg-green-950/50 text-green-200 text-sm font-semibold border border-green-700/40">
                  Memeriksa sesi login...
                </div>
              ) : user && user.emailVerified ? (
                <div className="bg-white/95 rounded-2xl p-5 shadow-xl border border-emerald-200 text-left space-y-3">
                  <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
                    <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center shrink-0">
                      <ShieldCheck size={20} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-emerald-700">Akun Terverifikasi</p>
                      <p className="text-sm font-bold text-slate-800 truncate">
                        {user.displayName || 'Pengguna Madrasah'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onEnter}
                    className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-green-950 font-black py-3 px-6 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm sm:text-base"
                  >
                    <span>Masuk Aplikasi</span>
                    <span aria-hidden="true">&rarr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="w-full py-2.5 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs sm:text-sm font-bold border border-red-200 transition-all flex items-center justify-center gap-2"
                  >
                    <LogOut size={15} />
                    <span>Keluar / Ganti Akun</span>
                  </button>
                </div>
              ) : user && !user.emailVerified ? (
                <div className="bg-white/95 rounded-2xl p-5 shadow-xl border border-amber-200 text-left space-y-3">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-800">
                      Verifikasi Email Diperlukan
                    </h2>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Demi keamanan akses data madrasah, buka email{' '}
                      <strong className="text-slate-800">{user.email}</strong> lalu klik tautan
                      verifikasi dari Firebase. Setelah diklik, tekan tombol di bawah ini.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void handleVerifyCheck()}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
                  >
                    <CheckCircle2 size={16} />
                    <span>{isSigningIn ? 'Memeriksa...' : 'Saya Sudah Verifikasi (Masuk)'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => void resendVerificationEmail()}
                    className="w-full py-2 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    Kirim Ulang Email Verifikasi
                  </button>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="w-full py-2 px-4 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <LogOut size={14} />
                    <span>Keluar / Gunakan Email Lain</span>
                  </button>
                </div>
              ) : (
                <div className="bg-white/95 rounded-2xl p-5 shadow-2xl border border-emerald-200 text-left space-y-4">
                  {/* Switcher Masuk vs Daftar Akun */}
                  <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-xl">
                    <button
                      type="button"
                      onClick={() => switchMode('login')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                        authMode === 'login'
                          ? 'bg-emerald-800 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <LogIn size={15} />
                      <span>Login</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('register')}
                      className={`py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 ${
                        authMode === 'register'
                          ? 'bg-emerald-800 text-white shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <UserPlus size={15} />
                      <span>Daftar Akun</span>
                    </button>
                  </div>

                  {authMode === 'login' ? (
                    <form onSubmit={handleLoginSubmit} className="space-y-3">
                      {!useManualEmail && savedAccounts.length > 0 ? (
                        <>
                          {selectedAccount ? (
                            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <div className="w-9 h-9 rounded-full bg-emerald-700 text-white font-bold text-sm flex items-center justify-center shrink-0">
                                  {selectedAccount.displayName.charAt(0).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <p className="text-sm font-bold text-slate-800 truncate">
                                    {selectedAccount.displayName}
                                  </p>
                                  <p className="text-[11px] text-emerald-700 truncate">
                                    Masukkan password untuk masuk
                                  </p>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedAccount(null);
                                  setPassword('');
                                }}
                                className="text-[11px] font-bold text-emerald-700 hover:text-emerald-900 px-2 py-1 rounded-md hover:bg-emerald-100 shrink-0"
                              >
                                Ganti
                              </button>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <label className="block text-xs font-bold text-slate-700">
                                Pilih Akun Terdaftar
                              </label>
                              <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                                {savedAccounts.map((acc) => (
                                  <div
                                    key={acc.email}
                                    onClick={() => handleSelectSavedAccount(acc)}
                                    className="w-full p-2.5 rounded-xl bg-slate-50 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 cursor-pointer transition-all flex items-center justify-between gap-2 group"
                                  >
                                    <div className="flex items-center gap-2.5 min-w-0">
                                      <div className="w-8 h-8 rounded-full bg-emerald-700 text-white font-bold text-xs flex items-center justify-center shrink-0">
                                        {acc.displayName.charAt(0).toUpperCase()}
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-slate-800 truncate">
                                          {acc.displayName}
                                        </p>
                                      </div>
                                    </div>
                                    <div className="flex items-center gap-1 shrink-0">
                                      <button
                                        type="button"
                                        onClick={(e) => handleRemoveSavedAccount(e, acc.email)}
                                        className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md"
                                        title="Hapus akun dari daftar cepat perangkat ini"
                                        aria-label={`Hapus ${acc.displayName}`}
                                      >
                                        <X size={14} />
                                      </button>
                                      <ChevronRight
                                        size={15}
                                        className="text-slate-400 group-hover:text-emerald-700"
                                      />
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {selectedAccount && (
                            <>
                              {selectedAccount.authMethod === 'google' && (
                                <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 leading-relaxed">
                                  Akun ini terakhir masuk lewat <strong>Google</strong> (bukan password Gmail). Anda bisa langsung klik <strong>Masuk dengan Akun Google</strong> di bawah, atau tekan <strong>Lupa Password?</strong> untuk membuat password khusus aplikasi.
                                </div>
                              )}

                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <label className="block text-xs font-bold text-slate-700">
                                    Password
                                  </label>
                                  <button
                                    type="button"
                                    disabled={isSigningIn}
                                    onClick={() => void sendPasswordReset(activeLoginEmail, true)}
                                    className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                                  >
                                    Lupa Password?
                                  </button>
                                </div>
                                <div className="relative">
                                  <Lock
                                    size={16}
                                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                                  />
                                  <input
                                    ref={passwordInputRef}
                                    type={showPassword ? 'text' : 'password'}
                                    required
                                    autoComplete="current-password"
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    placeholder="Masukkan password"
                                    className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 rounded-md"
                                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                    title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                  >
                                    {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                                  </button>
                                </div>
                              </div>

                              <button
                                type="submit"
                                disabled={isSigningIn || !isOnline}
                                className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 disabled:opacity-60 text-green-950 font-black py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                              >
                                <LogIn size={17} />
                                <span>{isSigningIn ? 'Memeriksa Akun...' : 'Login'}</span>
                              </button>
                            </>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setUseManualEmail(true);
                              setSelectedAccount(null);
                              setEmail('');
                              setPassword('');
                            }}
                            className="w-full py-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline text-center"
                          >
                            + Gunakan Email Lain
                          </button>
                        </>
                      ) : (
                        <>
                          {savedAccounts.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setUseManualEmail(false);
                                setSelectedAccount(
                                  savedAccounts.length === 1 ? savedAccounts[0] : null
                                );
                              }}
                              className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                            >
                              &larr; Pilih dari akun tersimpan ({savedAccounts.length})
                            </button>
                          )}

                          <div className="space-y-1">
                            <label className="block text-xs font-bold text-slate-700">Email</label>
                            <div className="relative">
                              <Mail
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                              />
                              <input
                                type="email"
                                required
                                autoComplete="email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                placeholder="nama@email.com"
                                className="w-full pl-9 pr-3 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <label className="block text-xs font-bold text-slate-700">
                                Password
                              </label>
                              <button
                                type="button"
                                disabled={isSigningIn}
                                onClick={() => void sendPasswordReset(email)}
                                className="text-[11px] font-semibold text-emerald-700 hover:text-emerald-900 hover:underline"
                              >
                                Lupa Password?
                              </button>
                            </div>
                            <div className="relative">
                              <Lock
                                size={16}
                                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                              />
                              <input
                                type={showPassword ? 'text' : 'password'}
                                required
                                autoComplete="current-password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Masukkan password"
                                className="w-full pl-9 pr-10 py-2.5 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                              />
                              <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 rounded-md"
                                aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                                title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                              >
                                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                              </button>
                            </div>
                          </div>

                          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
                            <input
                              type="checkbox"
                              checked={rememberAccount}
                              onChange={(e) => setRememberAccount(e.target.checked)}
                              className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-700 accent-emerald-700"
                            />
                            <span>Simpan pilihan akun ini di perangkat (tanpa password)</span>
                          </label>

                          <button
                            type="submit"
                            disabled={isSigningIn || !isOnline}
                            className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 disabled:opacity-60 text-green-950 font-black py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                          >
                            <LogIn size={17} />
                            <span>{isSigningIn ? 'Memeriksa Akun...' : 'Login'}</span>
                          </button>
                        </>
                      )}
                    </form>
                  ) : (
                    <form onSubmit={handleRegisterSubmit} className="space-y-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Nama Lengkap</label>
                        <div className="relative">
                          <UserIcon
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="text"
                            required
                            value={nama}
                            onChange={(e) => setNama(e.target.value)}
                            placeholder="Mis: Operator Madrasah"
                            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">Email</label>
                        <div className="relative">
                          <Mail
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nama@email.com"
                            className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">
                          Password (min. 6 karakter)
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Buat password"
                            className="w-full pl-9 pr-10 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 rounded-md"
                            aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                          >
                            {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-bold text-slate-700">
                          Konfirmasi Password
                        </label>
                        <div className="relative">
                          <Lock
                            size={16}
                            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                          />
                          <input
                            type={showConfirmPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            placeholder="Ulangi password"
                            className="w-full pl-9 pr-10 py-2 border border-slate-300 rounded-xl text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
                          />
                          <button
                            type="button"
                            onClick={() => setShowConfirmPassword((prev) => !prev)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-slate-800 rounded-md"
                            aria-label={
                              showConfirmPassword
                                ? 'Sembunyikan konfirmasi password'
                                : 'Lihat konfirmasi password'
                            }
                          >
                            {showConfirmPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                          </button>
                        </div>
                      </div>

                      <button
                        type="submit"
                        disabled={isSigningIn || !isOnline}
                        className="w-full bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white font-bold py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 text-sm"
                      >
                        <UserPlus size={17} />
                        <span>{isSigningIn ? 'Mendaftarkan...' : 'Daftar Akun'}</span>
                      </button>
                    </form>
                  )}

                  <div className="relative flex items-center py-0.5">
                    <div className="flex-grow border-t border-slate-200" />
                    <span className="shrink-0 mx-3 text-[11px] font-semibold text-slate-400 uppercase">
                      atau
                    </span>
                    <div className="flex-grow border-t border-slate-200" />
                  </div>

                  <button
                    type="button"
                    disabled={isSigningIn || !isOnline}
                    onClick={() => void handleGoogleEnter()}
                    className="w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 text-xs sm:text-sm font-bold border border-slate-200 transition-all flex items-center justify-center gap-2"
                  >
                    <Cloud size={16} className="text-emerald-700" />
                    <span>Masuk dengan Akun Google</span>
                  </button>
                </div>
              )}

              <div className="pt-1 space-y-2.5">
                {!(user && user.emailVerified) && isOnline && (
                  <button
                    type="button"
                    onClick={onEnterOffline}
                    className="w-full py-2.5 px-4 rounded-xl bg-emerald-950/60 hover:bg-emerald-900/80 text-emerald-100 text-xs sm:text-sm font-bold border border-emerald-500/40 transition-all flex items-center justify-center gap-2 shadow-sm"
                  >
                    <WifiOff size={15} className="text-amber-300" />
                    <span>Masuk Tanpa Login (Mode Offline)</span>
                  </button>
                )}

                <PWAInstallButton variant="welcome" />

                {updateAvailable ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => void applyUpdate()}
                      className="w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-green-950 text-xs sm:text-sm font-black border border-yellow-300 transition-all flex items-center justify-center gap-2 shadow-md"
                    >
                      <RefreshCw size={15} className={isUpdating ? 'animate-spin' : ''} />
                      <span>
                        {isUpdating
                          ? 'Memperbarui Aplikasi...'
                          : 'Update Baru Tersedia — Perbarui Sekarang'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCloseApp()}
                      className="w-full py-2 px-4 rounded-xl bg-red-950/70 hover:bg-red-900/90 text-red-100 text-xs font-bold border border-red-500/40 transition-all flex items-center justify-center gap-2"
                    >
                      <Power size={14} />
                      <span>Tutup Aplikasi</span>
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isChecking}
                      onClick={() => void checkForUpdates(true)}
                      className="w-full py-2 px-4 rounded-xl bg-green-950/40 hover:bg-green-950/70 text-emerald-200 text-xs font-semibold border border-emerald-700/40 transition-all flex items-center justify-center gap-2"
                    >
                      <RefreshCw size={14} className={isChecking ? 'animate-spin' : ''} />
                      <span>{isChecking ? 'Memeriksa Pembaruan...' : 'Cek Update Aplikasi'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCloseApp()}
                      className="w-full py-2 px-4 rounded-xl bg-red-950/70 hover:bg-red-900/90 text-red-100 text-xs font-bold border border-red-500/40 transition-all flex items-center justify-center gap-2"
                    >
                      <Power size={14} />
                      <span>Tutup Aplikasi</span>
                    </button>
                  </div>
                )}

                {closeFallbackNotice && (
                  <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-600/60 text-slate-100 text-[11px] leading-relaxed flex items-start justify-between gap-2 text-left">
                    <span>
                      Browser membatasi penutupan jendela otomatis di mode tab/preview ini. Silakan tekan tombol <strong>X</strong> di pojok kanan atas jendela (atau <strong>Alt + F4</strong>) untuk menutup aplikasi sepenuhnya.
                    </span>
                    <button
                      type="button"
                      onClick={() => setCloseFallbackNotice(false)}
                      className="p-0.5 text-slate-300 hover:text-white shrink-0"
                      aria-label="Tutup pesan"
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
