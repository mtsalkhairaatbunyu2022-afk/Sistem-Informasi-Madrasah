import { useEffect, useState } from 'react';

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

let cachedDeferredPrompt: BeforeInstallPromptEvent | null = null;
let cachedIsInstalled = false;
const listeners = new Set<() => void>();
let initialized = false;

function checkStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.matchMedia('(display-mode: fullscreen)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function notify() {
  listeners.forEach(fn => fn());
}

function initListeners() {
  if (initialized || typeof window === 'undefined') return;
  initialized = true;
  cachedIsInstalled = checkStandalone();

  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    cachedDeferredPrompt = e as BeforeInstallPromptEvent;
    notify();
  });

  window.addEventListener('appinstalled', () => {
    cachedIsInstalled = true;
    cachedDeferredPrompt = null;
    notify();
  });
}

export function usePWAInstall() {
  const [, setTick] = useState(0);

  useEffect(() => {
    initListeners();
    const update = () => setTick(t => t + 1);
    listeners.add(update);
    cachedIsInstalled = checkStandalone();
    return () => {
      listeners.delete(update);
    };
  }, []);

  const userAgent =
    typeof window !== 'undefined' ? window.navigator.userAgent.toLowerCase() : '';
  const isIOS =
    /iphone|ipad|ipod/.test(userAgent) ||
    (typeof window !== 'undefined' &&
      /macintosh/.test(userAgent) &&
      navigator.maxTouchPoints > 1);

  const install = async () => {
    if (!cachedDeferredPrompt) return false;
    await cachedDeferredPrompt.prompt();
    const { outcome } = await cachedDeferredPrompt.userChoice;
    if (outcome === 'accepted') {
      cachedIsInstalled = true;
      cachedDeferredPrompt = null;
      notify();
      return true;
    }
    return false;
  };

  return {
    isInstallable: !!cachedDeferredPrompt,
    isInstalled: cachedIsInstalled,
    isIOS,
    install,
  };
}
