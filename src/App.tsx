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

  // Strict security gate: automatically lock app whenever user signs out or is unverified
  useEffect(() => {
    if (authReady && (!user || !user.emailVerified)) {
      setHasEntered(false);
    }
  }, [authReady, user]);

  const canEnterApp = Boolean(hasEntered && authReady && user && user.emailVerified);

  if (!canEnterApp) {
    return <WelcomeScreen onEnter={() => setHasEntered(true)} />;
  }

  return <MainScreen onBackToHome={() => setHasEntered(false)} />;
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
