import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, RefreshCw, Sparkles, WifiOff, X } from 'lucide-react';
import { useAppUpdate } from '../context/UpdateContext';

export default function UpdateNotification() {
  const {
    updateAvailable,
    isUpdating,
    statusMessage,
    statusType,
    bannerDismissed,
    applyUpdate,
    dismissBanner,
    clearStatus,
  } = useAppUpdate();

  const showUpdateBanner = updateAvailable && !bannerDismissed;
  const showFeedbackToast = Boolean(statusMessage) && !showUpdateBanner;

  return (
    <AnimatePresence>
      {showUpdateBanner && (
        <motion.div
          key="update-available-banner"
          initial={{ opacity: 0, y: 24, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 16, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-md bg-emerald-950/95 backdrop-blur-md text-white border border-amber-400/60 rounded-2xl shadow-2xl overflow-hidden"
          role="alert"
        >
          <div className="p-4 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-400 text-green-950 flex items-center justify-center shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="flex-1 min-w-0 space-y-2">
              <div>
                <h4 className="text-sm font-extrabold text-amber-300 leading-tight">
                  Pembaruan Aplikasi Tersedia
                </h4>
                <p className="text-xs text-emerald-100 mt-1 leading-relaxed">
                  Ada menu atau fitur baru yang siap dipasang. Tekan tombol di bawah untuk memperbarui aplikasi sekarang.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  disabled={isUpdating}
                  onClick={() => void applyUpdate()}
                  className="px-3.5 py-1.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-green-950 rounded-lg text-xs font-black transition-colors flex items-center gap-1.5 shadow-sm"
                >
                  <RefreshCw size={13} className={isUpdating ? 'animate-spin' : ''} />
                  <span>{isUpdating ? 'Memperbarui...' : 'Perbarui Sekarang'}</span>
                </button>
                <button
                  type="button"
                  onClick={dismissBanner}
                  className="px-3 py-1.5 bg-emerald-900/70 hover:bg-emerald-800 text-emerald-100 rounded-lg text-xs font-semibold transition-colors"
                >
                  Nanti
                </button>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissBanner}
              className="p-1 text-emerald-200 hover:text-white hover:bg-emerald-800/70 rounded-md transition-colors shrink-0"
              aria-label="Tutup notifikasi pembaruan"
            >
              <X size={16} />
            </button>
          </div>
        </motion.div>
      )}

      {showFeedbackToast && statusMessage && (
        <motion.div
          key="update-status-toast"
          initial={{ opacity: 0, y: 20, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className={`fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 z-50 sm:max-w-sm rounded-xl shadow-xl border p-3.5 flex items-center gap-3 ${
            statusType === 'warning'
              ? 'bg-amber-950/95 text-amber-100 border-amber-500/50'
              : 'bg-emerald-950/95 text-emerald-50 border-emerald-500/50'
          }`}
          role="status"
          aria-live="polite"
        >
          {statusType === 'warning' ? (
            <WifiOff size={18} className="text-amber-400 shrink-0" />
          ) : (
            <CheckCircle2 size={18} className="text-emerald-400 shrink-0" />
          )}
          <p className="text-xs sm:text-sm font-medium flex-1">{statusMessage}</p>
          <button
            type="button"
            onClick={clearStatus}
            className="p-1 opacity-75 hover:opacity-100 rounded"
            aria-label="Tutup pesan"
          >
            <X size={15} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
