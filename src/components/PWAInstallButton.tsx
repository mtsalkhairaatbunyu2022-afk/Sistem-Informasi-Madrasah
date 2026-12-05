import { useState } from 'react';
import { Download, Smartphone, Monitor, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface Props {
  variant?: 'welcome' | 'header';
}

export default function PWAInstallButton({ variant = 'header' }: Props) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      {variant === 'welcome' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full bg-green-950/40 hover:bg-green-950/60 text-white font-extrabold border border-green-700/50 py-2.5 px-6 rounded-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm"
        >
          <Download size={16} className="text-yellow-300" />
          <span>Instal Aplikasi</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-green-950 rounded-lg text-sm font-bold transition-all shadow-sm"
          title="Instal Aplikasi ke Komputer / HP"
        >
          <Download size={16} />
          <span className="hidden md:inline">Instal</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 text-left">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 text-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {isIOS ? 'Instal di iPhone / iPad' : 'Instal Aplikasi (Komputer & HP)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  MTs Al-Khairaat Bunyu • Sistem Informasi Madrasah
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-3 text-sm text-slate-600 bg-slate-50 p-4 rounded-xl border border-slate-200">
                <p className="flex items-start gap-2">
                  <Share size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <span>
                    1. Ketuk tombol <strong>Bagikan (Share)</strong> di bilah browser Safari.
                  </span>
                </p>
                <p className="pl-6">
                  2. Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama</strong> (<em>Add to Home Screen</em>).
                </p>
                <p className="pl-6">
                  3. Ketuk <strong>Tambah</strong> di pojok kanan atas.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-sm text-slate-600">
                <div className="bg-emerald-50/70 p-3.5 rounded-xl border border-emerald-200 flex items-start gap-3">
                  <Monitor size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-800">Komputer / Laptop (Chrome / Edge)</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Klik ikon <strong>Instal Aplikasi</strong> di sebelah kanan kolom alamat URL, atau buka menu browser (&vellip;) &rarr; <strong>Simpan dan bagikan</strong> &rarr; <strong>Instal halaman sebagai aplikasi</strong>.
                    </p>
                  </div>
                </div>

                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 flex items-start gap-3">
                  <Smartphone size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-slate-800">HP Android (Chrome)</p>
                    <p className="text-xs text-slate-600 mt-0.5">
                      Ketuk menu titik tiga (&vellip;) di kanan atas browser &rarr; pilih <strong>Tambahkan ke layar utama</strong> / <strong>Instal aplikasi</strong>.
                    </p>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full rounded-xl bg-emerald-700 hover:bg-emerald-800 py-2.5 text-sm font-semibold text-white transition-colors"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </>
  );
}
