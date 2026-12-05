import { useState, useEffect } from 'react';
import { Wifi, WifiOff, Monitor, Smartphone, Download, X } from 'lucide-react';
import { motion } from 'motion/react';

interface Props {
  onEnter: () => void;
}

export default function WelcomeScreen({ onEnter }: Props) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [showDownloadModal, setShowDownloadModal] = useState(false);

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
              <div className="flex justify-center pt-1">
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
              </div>
            </div>

            <div className="space-y-2.5 pt-2">
              <button
                onClick={onEnter}
                className="w-full bg-gradient-to-r from-yellow-500 to-amber-500 hover:from-yellow-600 hover:to-amber-600 text-green-950 font-black py-3 px-6 rounded-lg shadow-lg shadow-yellow-950/30 transition-all flex items-center justify-center gap-2 text-sm sm:text-base border border-yellow-400/30"
              >
                Masuk Aplikasi <span aria-hidden="true">&rarr;</span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                <a
                  href="https://github.com/mtsalkhairaatbunyu/sistem-informasi-madrasah/releases/latest/download/Sistem-Informasi-Madrasah-Setup.exe"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-emerald-900/80 hover:bg-emerald-900 text-emerald-100 font-bold py-2.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm border border-emerald-600/50 shadow-sm"
                >
                  <Monitor size={16} className="text-emerald-300" />
                  <span>Download Versi Windows (.exe)</span>
                </a>

                <a
                  href="https://github.com/mtsalkhairaatbunyu/sistem-informasi-madrasah/releases/latest/download/app-release.apk"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-blue-900/80 hover:bg-blue-900 text-blue-100 font-bold py-2.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm border border-blue-600/50 shadow-sm"
                >
                  <Smartphone size={16} className="text-blue-300" />
                  <span>Download Versi Android (.apk)</span>
                </a>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
