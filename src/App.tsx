/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import ErrorBoundary from './components/ErrorBoundary';
import MainScreen from './components/MainScreen';
import WelcomeScreen from './components/WelcomeScreen';
import { FirebaseProvider } from './context/AuthContext';

export default function App() {
  const [hasEntered, setHasEntered] = useState(false);

  return (
    <ErrorBoundary>
      <FirebaseProvider>
        {!hasEntered ? (
          <WelcomeScreen onEnter={() => setHasEntered(true)} />
        ) : (
          <MainScreen onBackToHome={() => setHasEntered(false)} />
        )}
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
