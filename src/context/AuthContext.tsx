import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';

interface AuthContextValue {
  user: User | null;
  authReady: boolean;
  isSigningIn: boolean;
  authError: string | null;
  authSuccess: string | null;
  clearAuthMessages: () => void;
  signInWithGoogle: () => Promise<User | null>;
  signInWithEmail: (email: string, password: string) => Promise<User | null>;
  registerWithEmail: (nama: string, email: string, password: string) => Promise<User | null>;
  sendPasswordReset: (email: string, hideEmail?: boolean) => Promise<boolean>;
  resendVerificationEmail: () => Promise<boolean>;
  reloadUserVerification: () => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function clampString(val: string | null | undefined, max: number, fallback = ''): string {
  const s = (val || fallback).trim();
  return s.length > max ? s.slice(0, max) : s;
}

function getFirebaseAuthErrorMessage(error: unknown, fallback: string): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: string }).code)
      : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password salah. Jika akun ini sebelumnya masuk lewat Google dan belum pernah dibuatkan password di aplikasi, silakan klik "Masuk dengan Akun Google" atau tekan "Lupa Password?" untuk membuat password.';
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan login gagal. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/user-disabled':
      return 'Akun ini telah dinonaktifkan oleh administrator.';
    case 'auth/operation-not-allowed':
      return 'Metode login Email & Password belum diaktifkan di Firebase Console (Authentication -> Sign-in method -> Email/Password).';
    case 'auth/network-request-failed':
      return 'Gagal terhubung ke server. Periksa koneksi internet Anda.';
    case 'auth/unauthorized-domain':
      return `Domain "${host}" belum terdaftar di Firebase Authorized Domains. Tambahkan domain tersebut di Firebase Console -> Authentication -> Settings -> Authorized domains.`;
    case 'auth/popup-blocked':
      return 'Pop-up login diblokir oleh browser. Izinkan pop-up untuk situs ini lalu coba lagi.';
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return '';
    default:
      return fallback;
  }
}

async function upsertUserProfile(user: User): Promise<void> {
  if (!user.emailVerified) return;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return;

  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  const displayName = clampString(user.displayName, 120, 'Pengguna Madrasah');
  const email = clampString(user.email, 150, '');

  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        displayName,
        email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(userRef, {
        displayName,
        email,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
    if (msg.includes('offline') || msg.includes('unavailable')) {
      return;
    }
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSuccess, setAuthSuccess] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);

      if (firebaseUser && firebaseUser.emailVerified && navigator.onLine) {
        try {
          await upsertUserProfile(firebaseUser);
        } catch (err) {
          console.error('Gagal memperbarui profil pengguna:', err);
        }
      }
    });

    return () => unsubscribe();
  }, []);

  const clearAuthMessages = useCallback(() => {
    setAuthError(null);
    setAuthSuccess(null);
  }, []);

  const signInWithGoogle = useCallback(async (): Promise<User | null> => {
    clearAuthMessages();
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (error: unknown) {
      const msg = getFirebaseAuthErrorMessage(
        error,
        'Gagal masuk dengan akun Google. Periksa koneksi internet dan coba lagi.'
      );
      if (msg) setAuthError(msg);
      return null;
    } finally {
      setIsSigningIn(false);
    }
  }, [clearAuthMessages]);

  const signInWithEmail = useCallback(
    async (email: string, password: string): Promise<User | null> => {
      clearAuthMessages();
      const trimmedEmail = email.trim();
      if (!trimmedEmail || !password) {
        setAuthError('Email dan password wajib diisi.');
        return null;
      }

      setIsSigningIn(true);
      try {
        const result = await signInWithEmailAndPassword(auth, trimmedEmail, password);
        if (!result.user.emailVerified) {
          setAuthSuccess(
            `Email "${result.user.email}" belum diverifikasi. Periksa kotak masuk atau folder spam email Anda untuk mengklik tautan verifikasi.`
          );
        }
        return result.user;
      } catch (error: unknown) {
        const msg = getFirebaseAuthErrorMessage(
          error,
          'Gagal masuk dengan email dan password. Silakan coba lagi.'
        );
        if (msg) setAuthError(msg);
        return null;
      } finally {
        setIsSigningIn(false);
      }
    },
    [clearAuthMessages]
  );

  const registerWithEmail = useCallback(
    async (nama: string, email: string, password: string): Promise<User | null> => {
      clearAuthMessages();
      const trimmedNama = clampString(nama, 120, 'Pengguna Madrasah');
      const trimmedEmail = email.trim();
      if (!trimmedNama || !trimmedEmail || !password) {
        setAuthError('Nama, email, dan password wajib diisi.');
        return null;
      }
      if (password.length < 6) {
        setAuthError('Password minimal harus 6 karakter.');
        return null;
      }

      setIsSigningIn(true);
      try {
        const result = await createUserWithEmailAndPassword(auth, trimmedEmail, password);
        await updateProfile(result.user, { displayName: trimmedNama });
        await sendEmailVerification(result.user);
        setAuthSuccess(
          `Pendaftaran berhasil! Tautan verifikasi telah dikirim ke ${trimmedEmail}. Buka email Anda lalu klik verifikasi sebelum melanjutkan.`
        );
        return result.user;
      } catch (error: unknown) {
        const msg = getFirebaseAuthErrorMessage(
          error,
          'Gagal mendaftarkan akun baru. Silakan coba lagi.'
        );
        if (msg) setAuthError(msg);
        return null;
      } finally {
        setIsSigningIn(false);
      }
    },
    [clearAuthMessages]
  );

  const sendPasswordReset = useCallback(
    async (email: string, hideEmail = false): Promise<boolean> => {
      clearAuthMessages();
      const trimmedEmail = email.trim();
      if (!trimmedEmail) {
        setAuthError('Masukkan alamat email Anda terlebih dahulu untuk mengatur ulang password.');
        return false;
      }

      setIsSigningIn(true);
      try {
        await sendPasswordResetEmail(auth, trimmedEmail);
        setAuthSuccess(
          hideEmail
            ? 'Tautan reset password telah dikirim ke alamat email akun tersebut. Periksa kotak masuk atau folder spam email Anda.'
            : `Tautan reset password telah dikirim ke ${trimmedEmail}. Periksa kotak masuk atau folder spam email Anda.`
        );
        return true;
      } catch (error: unknown) {
        const msg = getFirebaseAuthErrorMessage(
          error,
          'Gagal mengirim email reset password. Pastikan email sudah terdaftar.'
        );
        if (msg) setAuthError(msg);
        return false;
      } finally {
        setIsSigningIn(false);
      }
    },
    [clearAuthMessages]
  );

  const resendVerificationEmail = useCallback(async (): Promise<boolean> => {
    clearAuthMessages();
    if (!auth.currentUser) return false;
    setIsSigningIn(true);
    try {
      await sendEmailVerification(auth.currentUser);
      setAuthSuccess(
        `Email verifikasi baru telah dikirim ke ${auth.currentUser.email}. Periksa kotak masuk atau folder spam Anda.`
      );
      return true;
    } catch (error: unknown) {
      const msg = getFirebaseAuthErrorMessage(
        error,
        'Gagal mengirim ulang email verifikasi. Tunggu sebentar lalu coba lagi.'
      );
      if (msg) setAuthError(msg);
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [clearAuthMessages]);

  const reloadUserVerification = useCallback(async (): Promise<boolean> => {
    clearAuthMessages();
    if (!auth.currentUser) return false;
    setIsSigningIn(true);
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
      const updated = auth.currentUser;
      setUser(updated);
      if (updated.emailVerified) {
        await upsertUserProfile(updated);
        return true;
      }
      setAuthError(
        'Email belum terverifikasi. Pastikan Anda sudah mengklik tautan verifikasi di kotak masuk email Anda.'
      );
      return false;
    } catch (error: unknown) {
      const msg = getFirebaseAuthErrorMessage(
        error,
        'Gagal memeriksa status verifikasi email.'
      );
      if (msg) setAuthError(msg);
      return false;
    } finally {
      setIsSigningIn(false);
    }
  }, [clearAuthMessages]);

  const logout = useCallback(async () => {
    clearAuthMessages();
    await signOut(auth);
  }, [clearAuthMessages]);

  return (
    <AuthContext.Provider
      value={{
        user,
        authReady,
        isSigningIn,
        authError,
        authSuccess,
        clearAuthMessages,
        signInWithGoogle,
        signInWithEmail,
        registerWithEmail,
        sendPasswordReset,
        resendVerificationEmail,
        reloadUserVerification,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside FirebaseProvider');
  }
  return ctx;
}
