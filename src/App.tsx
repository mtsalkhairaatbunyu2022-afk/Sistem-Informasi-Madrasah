/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import MainScreen from './components/MainScreen';
import UpdateNotification from './components/UpdateNotification';
import WelcomeScreen from './components/WelcomeScreen';
import { FirebaseProvider, useAuth } from './context/AuthContext';
import { UpdateProvider } from './context/UpdateContext';

const OFFLINE_PREF_KEY = 'sim_prefer_offline_v1';

function isBootOffline(): boolean {
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    return true;
  }
  try {
    return localStorage.getItem(OFFLINE_PREF_KEY) === '1';
  } catch {
    return false;
  }
}

function setOfflinePref(enabled: boolean) {
  try {
    if (enabled) {
      localStorage.setItem(OFFLINE_PREF_KEY, '1');
    } else {
      localStorage.removeItem(OFFLINE_PREF_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

function AppRoutes() {
  const { user, authReady } = useAuth();
  const [hasEntered, setHasEntered] = useState<boolean>(() => isBootOffline());
  const [offlineMode, setOfflineMode] = useState<boolean>(() => isBootOffline());

  const isVerifiedCloudUser = Boolean(authReady && user && user.emailVerified);

  // Upgrade seamlessly to verified cloud session when available; auto-lock only if online & not in offline mode
  useEffect(() => {
    if (authReady && isVerifiedCloudUser) {
      setOfflineMode(false);
    } else if (authReady && !user && !offlineMode) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setOfflineMode(true);
        setHasEntered(true);
      } else {
        setHasEntered(false);
      }
    }
  }, [authReady, isVerifiedCloudUser, user, offlineMode]);

  const canEnterApp = Boolean(hasEntered && (isVerifiedCloudUser || offlineMode));

  if (!canEnterApp) {
    return (
      <WelcomeScreen
        onEnter={() => {
          setOfflinePref(false);
          setOfflineMode(false);
          setHasEntered(true);
        }}
        onEnterOffline={() => {
          setOfflinePref(true);
          setOfflineMode(true);
          setHasEntered(true);
        }}
      />
    );
  }

  return (
    <MainScreen
      isOfflineMode={offlineMode && !isVerifiedCloudUser}
      onBackToHome={() => {
        setOfflinePref(false);
        setHasEntered(false);
        setOfflineMode(false);
      }}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <UpdateProvider>
        <FirebaseProvider>
          <AppRoutes />
          <UpdateNotification />
        </FirebaseProvider>
      </UpdateProvider>
    </ErrorBoundary>
  );
}
