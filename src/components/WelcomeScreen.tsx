import { useState, useEffect } from 'react';
import {
  Wifi,
  WifiOff,
  Monitor,
  Smartphone,
  Download,
  X,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  Loader2,
} from 'lucide-react';
import { motion } from 'motion/react';

interface Props {
  onEnter: () => void;
}

interface ReleaseCheckState {
  status: 'idle' | 'checking' | 'ready' | 'not_found' | 'error';
  downloadUrl?: string;
  fileName?: string;
  versionTag?: string;
  sizeLabel?: string;
  message?: string;
}

const STORAGE_REPO_KEY = 'sim_mts_github_repo';

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export default function WelcomeScreen({ onEnter }: Props) {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [downloadModal, setDownloadModal] = useState<'win' | 'apk' | null>(null);
  const [repoInput, setRepoInput] = useState<string>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_REPO_KEY) : null;
    if (saved) return saved;
    const envRepo = (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_GITHUB_REPO;
    return envRepo || '';
  });
  const [releaseState, setReleaseState] = useState<ReleaseCheckState>({ status: 'idle' });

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

  const normalizedRepo = repoInput
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\.git$/i, '')
    .replace(/^\/+|\/+$/g, '');

  const checkReleaseAsset = async (type: 'win' | 'apk') => {
    if (!normalizedRepo || !normalizedRepo.includes('/')) {
      setReleaseState({
        status: 'error',
        message: 'Masukkan format username/nama-repo GitHub yang valid (contoh: akunanda/sistem-informasi-madrasah).',
      });
      return;
    }

    window.localStorage.setItem(STORAGE_REPO_KEY, normalizedRepo);
    setReleaseState({ status: 'checking' });

    const targetExt = type === 'win' ? '.exe' : '.apk';

    try {
      const response = await fetch(
        `https://api.github.com/repos/${normalizedRepo}/releases/latest`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );

      if (response.status === 404) {
        setReleaseState({
          status: 'not_found',
          message:
            'Rilis belum ditemukan di repository ini (404). Pastikan nama username/repo benar dan Anda sudah menjalankan workflow rilis di tab Actions GitHub.',
        });
        return;
      }

      if (!response.ok) {
        setReleaseState({
          status: 'error',
          message: `Gagal memeriksa rilis GitHub (kode ${response.status}). Coba buka halaman Releases secara langsung.`,
        });
        return;
      }

      const data = (await response.json()) as {
        tag_name?: string;
        assets?: Array<{ name: string; browser_download_url: string; size?: number }>;
      };

      const matchedAsset = data.assets?.find(asset =>
        asset.name.toLowerCase().endsWith(targetExt)
      );

      if (!matchedAsset) {
        setReleaseState({
          status: 'not_found',
          message: `Rilis ${data.tag_name || ''} sudah ada, tetapi file ${targetExt} belum selesai di-build atau belum terlampir.`,
        });
        return;
      }

      setReleaseState({
        status: 'ready',
        downloadUrl: matchedAsset.browser_download_url,
        fileName: matchedAsset.name,
        versionTag: data.tag_name || 'Terbaru',
        sizeLabel: formatBytes(matchedAsset.size),
      });
    } catch {
      setReleaseState({
        status: 'error',
        message: 'Tidak dapat terhubung ke GitHub. Periksa koneksi internet Anda.',
      });
    }
  };

  const openModal = (type: 'win' | 'apk') => {
    setDownloadModal(type);
    setReleaseState({ status: 'idle' });
    if (normalizedRepo && normalizedRepo.includes('/')) {
      void checkReleaseAsset(type);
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
                  src="./LOGO%20ALKHAIRAAT%20KEREN.png"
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
                <button
                  type="button"
                  onClick={() => openModal('win')}
                  className="bg-emerald-900/80 hover:bg-emerald-900 text-emerald-100 font-bold py-2.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm border border-emerald-600/50 shadow-sm cursor-pointer"
                >
                  <Monitor size={16} className="text-emerald-300" />
                  <span>Download Versi Windows (.exe)</span>
                </button>

                <button
                  type="button"
                  onClick={() => openModal('apk')}
                  className="bg-blue-900/80 hover:bg-blue-900 text-blue-100 font-bold py-2.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 text-xs sm:text-sm border border-blue-600/50 shadow-sm cursor-pointer"
                >
                  <Smartphone size={16} className="text-blue-300" />
                  <span>Download Versi Android (.apk)</span>
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Download & Release Verification Modal */}
      {downloadModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 text-left">
          <div className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-200 text-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  {downloadModal === 'win'
                    ? 'Unduh Aplikasi Windows (.exe)'
                    : 'Unduh Aplikasi Android (.apk)'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  MTs Al-Khairaat Bunyu • GitHub Releases
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDownloadModal(null)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-md"
                aria-label="Tutup"
              >
                <X size={18} />
              </button>
            </div>

            <div className="space-y-3 text-sm text-slate-600">
              <div className="space-y-1">
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Repository GitHub (username/nama-repo):
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={repoInput}
                    onChange={(e) => {
                      setRepoInput(e.target.value);
                      setReleaseState({ status: 'idle' });
                    }}
                    className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm font-mono text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    placeholder="contoh: mtsalkhairaatbunyu2022/sistem-informasi-madrasah"
                  />
                  <button
                    type="button"
                    disabled={releaseState.status === 'checking'}
                    onClick={() => checkReleaseAsset(downloadModal)}
                    className="px-3 py-2 bg-slate-800 hover:bg-slate-900 text-white rounded-lg text-xs font-semibold whitespace-nowrap disabled:opacity-60"
                  >
                    {releaseState.status === 'checking' ? 'Mengecek...' : 'Cek File'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  Salin bagian <code className="text-slate-600">username/nama-repo</code> dari URL GitHub Anda.
                </p>
              </div>

              {releaseState.status === 'checking' && (
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-2.5 text-xs text-slate-700">
                  <Loader2 size={16} className="animate-spin text-emerald-700 shrink-0" />
                  <span>Memeriksa ketersediaan file di GitHub Releases...</span>
                </div>
              )}

              {releaseState.status === 'ready' && releaseState.downloadUrl && (
                <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                  <div className="flex items-start gap-2 text-emerald-900">
                    <CheckCircle2 size={18} className="text-emerald-700 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-0.5">
                      <p className="font-bold">
                        File siap diunduh ({releaseState.versionTag})
                      </p>
                      <p className="font-mono text-[11px] text-emerald-800 break-all">
                        {releaseState.fileName}
                        {releaseState.sizeLabel ? ` • ${releaseState.sizeLabel}` : ''}
                      </p>
                    </div>
                  </div>
                  <a
                    href={releaseState.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-sm font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    <Download size={16} />
                    <span>Download Sekarang</span>
                  </a>
                </div>
              )}

              {(releaseState.status === 'not_found' || releaseState.status === 'error') && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs text-amber-950">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={16} className="text-amber-700 shrink-0 mt-0.5" />
                    <p>{releaseState.message}</p>
                  </div>
                  {normalizedRepo && normalizedRepo.includes('/') && (
                    <div className="flex flex-wrap gap-2 pt-1 pl-6">
                      <a
                        href={`https://github.com/${normalizedRepo}/actions`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-amber-300 rounded-md font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <span>Buka Tab Actions</span>
                        <ExternalLink size={12} />
                      </a>
                      <a
                        href={`https://github.com/${normalizedRepo}/releases`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-amber-300 rounded-md font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        <span>Lihat Releases</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  )}
                </div>
              )}

              {releaseState.status === 'idle' && (
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs text-slate-700 space-y-1.5">
                  <p className="font-semibold text-slate-800">Langkah membuat file instalasi otomatis di GitHub:</p>
                  <ol className="list-decimal pl-4 space-y-1">
                    <li>Push kode terbaru ini dari AI Studio ke repository GitHub Anda.</li>
                    <li>Buka repository di GitHub &rarr; tab <strong>Actions</strong> &rarr; pilih workflow <strong>Build &amp; Release Windows (.exe) &amp; Android (.apk)</strong> &rarr; klik <strong>Run workflow</strong>.</li>
                    <li>Tunggu beberapa menit hingga status selesai (centang hijau), lalu file <code>.exe</code> dan <code>.apk</code> otomatis muncul di menu <strong>Releases</strong>.</li>
                  </ol>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setDownloadModal(null)}
              className="w-full px-4 py-2 border border-slate-300 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Tutup
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
