import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  createUserWithEmailAndPassword,
  deleteUser,
  EmailAuthProvider,
  onAuthStateChanged,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendPasswordResetEmail,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { getPlainAuthErrorMessage } from '../lib/authErrors';
import { auth, googleProvider } from '../lib/firebase';
import {
  deleteAllUserFirestoreData,
  ensureUserProfile,
  migrateGuestStateToFirestore,
  updateUserProfileFields,
} from '../services/firestoreStorageService';
import { placesCache } from '../services/placesCache';
import { storageService } from '../services/storageService';
import {
  AuthProviderId,
  FlightClubState,
  UserAccountProfile,
  UserSettings,
} from '../types/flightClub';

const GUEST_FLAG_KEY = 'flight_club_guest_mode_v1';

function readGuestFlag(): boolean {
  try {
    return (
      typeof window !== 'undefined' &&
      window.localStorage.getItem(GUEST_FLAG_KEY) === 'true'
    );
  } catch {
    return false;
  }
}

function writeGuestFlag(enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (enabled) {
      window.localStorage.setItem(GUEST_FLAG_KEY, 'true');
    } else {
      window.localStorage.removeItem(GUEST_FLAG_KEY);
    }
  } catch {
    // Ignore storage flag errors
  }
}

interface AuthContextValue {
  user: User | null;
  profile: UserAccountProfile | null;
  authReady: boolean;
  isGuest: boolean;
  linkedProviders: AuthProviderId[];
  pendingGuestMigration: FlightClubState | null;
  migratingGuestData: boolean;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  createAccountWithEmail: (input: {
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  enterGuestMode: () => Promise<void>;
  exitGuestMode: () => void;
  signOutUser: () => Promise<void>;
  deleteAccountAndData: (recentPassword?: string) => Promise<void>;
  completeOnboarding: (patch: {
    displayName?: string;
    settings?: UserSettings;
  }) => Promise<void>;
  resolveGuestMigration: (keepGuestTrips: boolean) => Promise<void>;
  refreshProfileFromStore: (profile: UserAccountProfile) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserAccountProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isGuest, setIsGuest] = useState<boolean>(() => readGuestFlag());
  const [pendingGuestMigration, setPendingGuestMigration] =
    useState<FlightClubState | null>(null);
  const [migratingGuestData, setMigratingGuestData] = useState(false);

  const pendingSignupMetaRef = useRef<{
    displayName?: string;
    acceptedTermsAt?: string;
  } | null>(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUser(null);
        setProfile(null);
        setPendingGuestMigration(null);
        setIsGuest(readGuestFlag());
        setAuthReady(true);
        return;
      }

      // Firebase Anonymous Auth session -> treat as temporary guest without cloud persistence
      if (firebaseUser.isAnonymous) {
        setUser(firebaseUser);
        setProfile(null);
        setPendingGuestMigration(null);
        writeGuestFlag(true);
        setIsGuest(true);
        setAuthReady(true);
        return;
      }

      setUser(firebaseUser);
      writeGuestFlag(false);
      setIsGuest(false);

      const meta = pendingSignupMetaRef.current;
      pendingSignupMetaRef.current = null;

      try {
        const { profile: loadedProfile } = await ensureUserProfile(
          firebaseUser,
          meta
            ? {
                displayName: meta.displayName,
                acceptedTermsAt: meta.acceptedTermsAt,
                onboardingCompleted: false,
              }
            : undefined
        );
        setProfile(loadedProfile);

        const guestSaved = storageService.loadState();
        if (guestSaved && guestSaved.bouts.length > 0) {
          setPendingGuestMigration(guestSaved);
        }
      } catch (err) {
        console.error('Failed to load user profile:', err);
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const linkedProviders = useMemo<AuthProviderId[]>(() => {
    if (!user) return [];
    const ids = new Set<AuthProviderId>();
    user.providerData.forEach((p) => {
      if (p.providerId === 'google.com' || p.providerId === 'password') {
        ids.add(p.providerId);
      }
    });
    return Array.from(ids);
  }, [user]);

  const signInWithGoogle = useCallback(async () => {
    try {
      pendingSignupMetaRef.current = {
        acceptedTermsAt: new Date().toISOString(),
      };
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      pendingSignupMetaRef.current = null;
      throw new Error(getPlainAuthErrorMessage(error));
    }
  }, []);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      try {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } catch (error) {
        throw new Error(getPlainAuthErrorMessage(error));
      }
    },
    []
  );

  const createAccountWithEmail = useCallback(
    async (input: { name: string; email: string; password: string }) => {
      const cleanName = input.name.trim();
      const acceptedAt = new Date().toISOString();
      pendingSignupMetaRef.current = {
        displayName: cleanName,
        acceptedTermsAt: acceptedAt,
      };
      try {
        const cred = await createUserWithEmailAndPassword(
          auth,
          input.email.trim(),
          input.password
        );
        if (cleanName) {
          await updateProfile(cred.user, { displayName: cleanName });
        }
        const { profile: created } = await ensureUserProfile(cred.user, {
          displayName: cleanName,
          acceptedTermsAt: acceptedAt,
          onboardingCompleted: false,
        });
        setProfile(created);
      } catch (error) {
        pendingSignupMetaRef.current = null;
        throw new Error(getPlainAuthErrorMessage(error));
      }
    },
    []
  );

  const sendResetEmail = useCallback(async (email: string) => {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (error) {
      throw new Error(getPlainAuthErrorMessage(error));
    }
  }, []);

  const enterGuestMode = useCallback(async () => {
    writeGuestFlag(true);
    setIsGuest(true);

    if (auth.currentUser && auth.currentUser.isAnonymous) {
      return;
    }

    try {
      await signInAnonymously(auth);
    } catch (error) {
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        typeof (error as { code?: unknown }).code === 'string'
          ? (error as { code: string }).code
          : '';
      // If Anonymous Auth is not enabled yet in Firebase Console or offline,
      // allow temporary local guest preview without blocking the user.
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/admin-restricted-operation' ||
        code === 'auth/network-request-failed'
      ) {
        console.warn(
          'Firebase Anonymous Auth unavailable; continuing with local temporary guest mode:',
          code
        );
        return;
      }
      throw new Error(getPlainAuthErrorMessage(error));
    }
  }, []);

  const exitGuestMode = useCallback(() => {
    writeGuestFlag(false);
    setIsGuest(false);
  }, []);

  const signOutUser = useCallback(async () => {
    writeGuestFlag(false);
    setIsGuest(false);
    setPendingGuestMigration(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
    setUser(null);
    setProfile(null);
  }, []);

  const deleteAccountAndData = useCallback(
    async (recentPassword?: string) => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;

      const providers = currentUser.providerData.map((p) => p.providerId);
      const hasPasswordProvider = providers.includes('password');
      const hasGoogleProvider = providers.includes('google.com');

      try {
        if (hasPasswordProvider && recentPassword && currentUser.email) {
          const cred = EmailAuthProvider.credential(
            currentUser.email,
            recentPassword
          );
          await reauthenticateWithCredential(currentUser, cred);
        } else if (hasGoogleProvider && !recentPassword) {
          const lastSignInMs = currentUser.metadata.lastSignInTime
            ? new Date(currentUser.metadata.lastSignInTime).getTime()
            : 0;
          if (Date.now() - lastSignInMs > 4 * 60 * 1000) {
            await reauthenticateWithPopup(currentUser, googleProvider);
          }
        }

        const uid = currentUser.uid;
        await deleteAllUserFirestoreData(uid);
        storageService.clearState();
        placesCache.clearAll();
        writeGuestFlag(false);
        await deleteUser(currentUser);

        setUser(null);
        setProfile(null);
        setIsGuest(false);
        setPendingGuestMigration(null);
      } catch (error) {
        const code =
          typeof error === 'object' &&
          error !== null &&
          'code' in error &&
          typeof (error as { code?: unknown }).code === 'string'
            ? (error as { code: string }).code
            : '';

        if (code === 'auth/requires-recent-login' && hasGoogleProvider) {
          try {
            await reauthenticateWithPopup(currentUser, googleProvider);
            const uid = currentUser.uid;
            await deleteAllUserFirestoreData(uid);
            storageService.clearState();
            placesCache.clearAll();
            writeGuestFlag(false);
            await deleteUser(currentUser);
            setUser(null);
            setProfile(null);
            setIsGuest(false);
            setPendingGuestMigration(null);
            return;
          } catch (retryErr) {
            throw new Error(getPlainAuthErrorMessage(retryErr));
          }
        }
        throw new Error(getPlainAuthErrorMessage(error));
      }
    },
    []
  );

  const completeOnboarding = useCallback(
    async (patch: { displayName?: string; settings?: UserSettings }) => {
      const currentUser = auth.currentUser;
      if (!currentUser) return;

      const cleanName = patch.displayName?.trim();
      if (cleanName && cleanName !== currentUser.displayName) {
        await updateProfile(currentUser, { displayName: cleanName });
      }

      await updateUserProfileFields(currentUser.uid, {
        ...(cleanName ? { displayName: cleanName } : {}),
        ...(patch.settings ? { settings: patch.settings } : {}),
        onboardingCompleted: true,
      });

      setProfile((prev) =>
        prev
          ? {
              ...prev,
              displayName: cleanName || prev.displayName,
              settings: patch.settings || prev.settings,
              onboardingCompleted: true,
            }
          : prev
      );
    },
    []
  );

  const resolveGuestMigration = useCallback(
    async (keepGuestTrips: boolean) => {
      const currentUser = auth.currentUser;
      const snapshot = pendingGuestMigration;
      setMigratingGuestData(true);
      try {
        if (keepGuestTrips && currentUser && snapshot) {
          await migrateGuestStateToFirestore(currentUser.uid, snapshot);
        }
        storageService.clearState();
        writeGuestFlag(false);
        setPendingGuestMigration(null);
      } finally {
        setMigratingGuestData(false);
      }
    },
    [pendingGuestMigration]
  );

  const refreshProfileFromStore = useCallback((next: UserAccountProfile) => {
    setProfile(next);
  }, []);

  const value: AuthContextValue = {
    user,
    profile,
    authReady,
    isGuest,
    linkedProviders,
    pendingGuestMigration,
    migratingGuestData,
    signInWithGoogle,
    signInWithEmail,
    createAccountWithEmail,
    sendResetEmail,
    enterGuestMode,
    exitGuestMode,
    signOutUser,
    deleteAccountAndData,
    completeOnboarding,
    resolveGuestMigration,
    refreshProfileFromStore,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider.');
  }
  return ctx;
}
