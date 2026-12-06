import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { registerSW } from 'virtual:pwa-register';

interface UpdateContextValue {
  updateAvailable: boolean;
  isChecking: boolean;
  isUpdating: boolean;
  statusMessage: string | null;
  statusType: 'info' | 'success' | 'warning' | null;
  lastCheckedAt: Date | null;
  checkForUpdates: (manual?: boolean) => Promise<void>;
  applyUpdate: () => Promise<void>;
  dismissBanner: () => void;
  clearStatus: () => void;
  bannerDismissed: boolean;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

const AUTO_CHECK_INTERVAL_MS = 10 * 60 * 1000;
const MIN_AUTO_CHECK_GAP_MS = 30 * 1000;

export function UpdateProvider({ children }: { children: React.ReactNode }) {
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [isChecking, setIsChecking] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusType, setStatusType] = useState<'info' | 'success' | 'warning' | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<Date | null>(null);
  const [bannerDismissed, setBannerDismissed] = useState(false);

  const swRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const updateSWRef = useRef<((reloadPage?: boolean) => Promise<void>) | null>(null);
  const lastAutoCheckRef = useRef<number>(0);

  const checkForUpdates = useCallback(async (manual = false) => {
    const now = Date.now();
    if (!manual && now - lastAutoCheckRef.current < MIN_AUTO_CHECK_GAP_MS) {
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      if (manual) {
        setStatusType('warning');
        setStatusMessage('Perangkat sedang offline. Hubungkan ke internet untuk cek update.');
      }
      return;
    }

    lastAutoCheckRef.current = now;
    if (manual) {
      setIsChecking(true);
      setStatusMessage(null);
      setStatusType(null);
    }

    let foundNewVersion = false;

    try {
      // 1. Check live version.json from server/CDN (no-store)
      try {
        const response = await fetch(`/version.json?t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        });
        if (response.ok) {
          const data = (await response.json()) as { version?: string };
          if (data?.version && data.version !== __APP_BUILD_VERSION__) {
            foundNewVersion = true;
          }
        }
      } catch {
        // Ignore network transient errors during background check
      }

      // 2. Ask registered Service Worker to check for sw.js update
      if (swRegistrationRef.current) {
        try {
          await swRegistrationRef.current.update();
          if (swRegistrationRef.current.waiting || swRegistrationRef.current.installing) {
            foundNewVersion = true;
          }
        } catch {
          // Ignore SW update check failure
        }
      }

      setLastCheckedAt(new Date());

      if (foundNewVersion) {
        setUpdateAvailable(true);
        setBannerDismissed(false);
        if (manual) {
          setStatusType('info');
          setStatusMessage('Pembaruan aplikasi tersedia! Tekan "Perbarui Sekarang" untuk memuat fitur terbaru.');
        }
      } else if (manual) {
        setStatusType('success');
        setStatusMessage('Aplikasi sudah menggunakan versi terbaru.');
      }
    } finally {
      if (manual) {
        setIsChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    if (import.meta.env.PROD && 'serviceWorker' in navigator) {
      updateSWRef.current = registerSW({
        immediate: true,
        onNeedRefresh() {
          setUpdateAvailable(true);
          setBannerDismissed(false);
        },
        onRegisteredSW(_swUrl, registration) {
          if (registration) {
            swRegistrationRef.current = registration;
            if (registration.waiting) {
              setUpdateAvailable(true);
              setBannerDismissed(false);
            }
          }
        },
      });
    }

    // Initial check shortly after boot
    const bootTimer = window.setTimeout(() => {
      void checkForUpdates(false);
    }, 3500);

    // Periodic check every 10 minutes
    const intervalId = window.setInterval(() => {
      void checkForUpdates(false);
    }, AUTO_CHECK_INTERVAL_MS);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdates(false);
      }
    };

    const handleOnline = () => {
      void checkForUpdates(false);
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    window.addEventListener('online', handleOnline);

    return () => {
      window.clearTimeout(bootTimer);
      window.clearInterval(intervalId);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
      window.removeEventListener('online', handleOnline);
    };
  }, [checkForUpdates]);

  // Auto-dismiss non-update feedback toast after 5 seconds
  useEffect(() => {
    if (!statusMessage || updateAvailable) return;
    const timer = window.setTimeout(() => {
      setStatusMessage(null);
      setStatusType(null);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [statusMessage, updateAvailable]);

  const applyUpdate = useCallback(async () => {
    setIsUpdating(true);
    try {
      if (swRegistrationRef.current?.waiting && updateSWRef.current) {
        await updateSWRef.current(true);
        window.setTimeout(() => {
          window.location.reload();
        }, 1200);
        return;
      }

      if (swRegistrationRef.current) {
        await swRegistrationRef.current.update();
        if (swRegistrationRef.current.waiting && updateSWRef.current) {
          await updateSWRef.current(true);
          window.setTimeout(() => {
            window.location.reload();
          }, 1200);
          return;
        }
      }

      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      window.location.reload();
    } catch {
      window.location.reload();
    }
  }, []);

  const dismissBanner = useCallback(() => {
    setBannerDismissed(true);
  }, []);

  const clearStatus = useCallback(() => {
    setStatusMessage(null);
    setStatusType(null);
  }, []);

  return (
    <UpdateContext.Provider
      value={{
        updateAvailable,
        isChecking,
        isUpdating,
        statusMessage,
        statusType,
        lastCheckedAt,
        checkForUpdates,
        applyUpdate,
        dismissBanner,
        clearStatus,
        bannerDismissed,
      }}
    >
      {children}
    </UpdateContext.Provider>
  );
}

export function useAppUpdate(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) {
    throw new Error('useAppUpdate must be used inside UpdateProvider');
  }
  return ctx;
}
