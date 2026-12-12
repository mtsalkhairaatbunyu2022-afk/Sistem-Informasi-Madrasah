import React, { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'welcome' | 'header';
}

export default function PWAInstallButton({ variant = 'welcome' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          variant === 'header'
            ? 'flex items-center gap-1 px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-green-950 rounded-lg text-xs font-bold border border-yellow-300 transition-all shadow-sm'
            : 'w-full py-2.5 px-4 rounded-xl bg-emerald-700/80 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold border border-emerald-400/50 transition-all flex items-center justify-center gap-2 shadow-sm'
        }
        title="Pasang aplikasi agar dapat dibuka dengan cepat dan offline"
      >
        <Download size={variant === 'header' ? 14 : 15} />
        <span>{variant === 'header' ? 'Install' : 'Pasang Aplikasi (Akses Offline)'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            variant === 'header'
              ? 'flex items-center gap-1 px-2.5 py-1.5 bg-emerald-900/70 hover:bg-emerald-900 text-emerald-100 rounded-lg text-xs font-bold border border-emerald-500/40 transition-all shadow-sm'
              : 'w-full py-2 px-4 rounded-xl bg-emerald-900/60 hover:bg-emerald-900/80 text-emerald-100 text-xs font-semibold border border-emerald-500/40 transition-all flex items-center justify-center gap-2'
          }
        >
          <Download size={variant === 'header' ? 14 : 15} />
          <span>{variant === 'header' ? 'Install iOS' : 'Pasang di iPhone / iPad (Offline)'}</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 text-left">
            <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl border border-emerald-200 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-bold text-slate-800">
                  Pasang di iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                  aria-label="Tutup panduan"
                >
                  <X size={16} />
                </button>
              </div>
              <ol className="text-xs text-slate-600 space-y-2 list-decimal pl-4 leading-relaxed">
                <li>
                  Ketuk tombol <strong className="inline-flex items-center gap-1 text-slate-800"><Share size={12} /> Bagikan (Share)</strong> pada bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong className="text-slate-800">Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Buka aplikasi dari ikon layar utama agar siap dipakai saat offline.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="w-full py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-colors"
              >
                Mengerti
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}
