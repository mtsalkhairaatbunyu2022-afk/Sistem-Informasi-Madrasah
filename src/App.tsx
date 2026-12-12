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

function AppRoutes() {
  const { user, authReady } = useAuth();
  const [hasEntered, setHasEntered] = useState(false);
  const [offlineMode, setOfflineMode] = useState(false);

  const isVerifiedCloudUser = Boolean(authReady && user && user.emailVerified);

  // Automatically lock cloud access when signed out unless user explicitly entered offline mode
  useEffect(() => {
    if (authReady && isVerifiedCloudUser) {
      setOfflineMode(false);
    } else if (authReady && !user && !offlineMode) {
      setHasEntered(false);
    }
  }, [authReady, isVerifiedCloudUser, user, offlineMode]);

  const canEnterApp = Boolean(hasEntered && (isVerifiedCloudUser || offlineMode));

  if (!canEnterApp) {
    return (
      <WelcomeScreen
        onEnter={() => {
          setOfflineMode(false);
          setHasEntered(true);
        }}
        onEnterOffline={() => {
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
