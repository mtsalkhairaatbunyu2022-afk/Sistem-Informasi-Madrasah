import { useState, useEffect } from 'react';
import { Cloud, CloudOff, LogIn, LogOut, Wifi, WifiOff, AlertCircle } from 'lucide-react';
import { motion } from 'motion/react';
import { useAuth } from '../context/AuthContext';

interface Props {
  onEnter: () => void;
}

export default function WelcomeScreen({ onEnter }: Props) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const { user, authReady, isSigningIn, authError, signInWithGoogle, logout } = useAuth();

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

  const handleGoogleEnter = async () => {
    const signedUser = await signInWithGoogle();
    if (signedUser) {
      onEnter();
    }
  };

  return (
    <div className="min-h-screen w-full bg-slate-50 flex flex-col relative overflow-x-hidden">
      {/* Running Text di halaman awal aplikasi */}
      <div className="w-full sticky top-0 z-20 bg-gradient-to-br from-white/90 via-emerald-200/75 to-emerald-600/60 backdrop-blur-md text-green-950 py-4 border-t border-white/90 border-b-2 border-emerald-500/40 shadow-[0_10px_25px_-5px_rgba(6,95,70,0.18),0_4px_10px_-2px_rgba(16,185,129,0.12),inset_0_2px_4px_rgba(255,255,255,0.95),inset_0_-3px_6px_rgba(16,185,129,0.28)] overflow-hidden flex items-center select-none cursor-default">
        <div className="animate-marquee-single font-black text-[30px] tracking-widest">
          <span className="text-green-950 drop-shadow-[0_1px_2px_rgba(255,255,255,0.9)]">MTs Al-Khairaat Bunyu</span>
        </div>
      </div>

      <div className="flex-1 w-full flex flex-col p-3 sm:p-4">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex-1 w-full bg-gradient-to-b from-green-950/85 via-green-900/80 to-emerald-950/85 backdrop-blur-md rounded-2xl shadow-2xl shadow-green-950/30 border border-green-800/60 p-6 sm:p-10 flex flex-col items-center justify-center text-center"
        >
          <div className="w-full max-w-lg space-y-4">
            <div className="flex justify-center">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{
                  opacity: 1,
                  y: [0, -8, 0],
                  boxShadow: [
                    '0 0 22px rgba(52, 211, 153, 0.35)',
                    '0 12px 32px rgba(250, 204, 21, 0.45)',
                    '0 0 22px rgba(52, 211, 153, 0.35)',
                  ],
                }}
                transition={{
                  opacity: { duration: 0.4 },
                  y: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
                  boxShadow: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
                }}
                whileHover={{ scale: 1.04 }}
                whileTap={{ scale: 0.98 }}
                className="bg-white border-2 border-emerald-400/70 rounded-2xl w-36 h-36 sm:w-44 sm:h-44 flex items-center justify-center overflow-hidden p-1 cursor-pointer"
              >
                <img
                  src="/LOGO%20ALKHAIRAAT%20KEREN.png"
                  alt="Logo"
                  className="w-full h-full object-contain"
                />
              </motion.div>
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center px-3 py-0.5 text-[10px] sm:text-xs font-black rounded-full bg-green-950/50 text-white border border-green-600/50 mb-1">
                <span>MTs Al-Khairaat Bunyu</span>
              </div>
              <h1 className="text-2xl sm:text-4xl font-black text-white tracking-tight drop-shadow-md">
                Sistem Informasi Madrasah
              </h1>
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

                {authReady && user ? (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold rounded-full bg-emerald-950/80 text-emerald-200 border border-emerald-500/40">
                    <Cloud size={12} className="text-emerald-300" />
                    <span>Sinkron Cloud: {user.email || user.displayName}</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-[10px] sm:text-xs font-bold rounded-full bg-slate-900/60 text-slate-200 border border-slate-600/40">
                    <CloudOff size={12} className="text-slate-300" />
                    <span>Belum Masuk Akun Cloud</span>
                  </span>
                )}
              </div>
            </div>

            {authError && (
              <div className="p-3 rounded-lg bg-red-950/80 border border-red-400/50 text-red-100 text-xs text-left flex items-start gap-2">
                <AlertCircle size={16} className="text-red-300 shrink-0 mt-0.5" />
                <span>{authError}</span>
              </div>
            )}

            <div className="space-y-2.5 pt-2">
              {!authReady ? (
                <div className="w-full py-3 px-6 rounded-lg bg-green-950/50 text-green-200 text-sm font-semibold border border-green-700/40">
                  Memeriksa sesi akun cloud...
                </div>
              ) : user ? (
                <>
                  <button
                    onClick={onEnter}
                    className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-green-950 font-black py-3 px-6 rounded-lg shadow-lg shadow-yellow-950/30 transition-all flex items-center justify-center gap-2 text-sm sm:text-base border border-yellow-400/30"
                  >
                    Masuk Aplikasi <span aria-hidden="true">&rarr;</span>
                  </button>
                  <button
                    type="button"
                    onClick={logout}
                    className="w-full py-2.5 px-4 rounded-lg bg-green-950/50 hover:bg-green-950/80 text-green-100 text-xs sm:text-sm font-semibold border border-green-700/50 transition-all flex items-center justify-center gap-2"
                  >
                    <LogOut size={15} />
                    <span>Ganti Akun Google / Keluar</span>
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={isSigningIn || !isOnline}
                    onClick={handleGoogleEnter}
                    className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 disabled:opacity-60 text-green-950 font-black py-3 px-6 rounded-lg shadow-lg shadow-yellow-950/30 transition-all flex items-center justify-center gap-2 text-sm sm:text-base border border-yellow-400/30"
                  >
                    <LogIn size={18} />
                    <span>
                      {isSigningIn
                        ? 'Menghubungkan ke Google...'
                        : 'Masuk dengan Google (Sinkron Antar Perangkat)'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onEnter}
                    className="w-full py-2.5 px-4 rounded-lg bg-green-950/50 hover:bg-green-950/80 text-green-100 text-xs sm:text-sm font-semibold border border-green-700/50 transition-all"
                  >
                    Lanjut Mode Lokal Tanpa Akun &rarr;
                  </button>
                  <p className="text-[11px] text-emerald-100/80 leading-relaxed pt-1">
                    Masuk dengan akun Google yang sama di komputer sekolah, komputer rumah, dan HP agar data otomatis sinkron.
                  </p>
                </>
              )}
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
