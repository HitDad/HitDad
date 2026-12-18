import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import {
  ApiClientError,
  clearAuthTokens,
  getAuthTokens,
  setAuthTokens,
  setOnAuthFailure,
  setOnTokensRefreshed,
} from '@/services/api';
import {
  authService,
  loadStoredTokens,
  removeStoredTokens,
  saveStoredTokens,
} from '@/services/auth';
import { disconnectAndroidPush } from '@/hooks/use-android-push';
import type { AuthTokens, AuthUser, LoginBody, UserRole } from '@/types';

/** In-memory registration draft kept out of navigation route params. */
export interface PendingRegistration {
  username: string;
  password: string;
  displayName: string;
  email: string;
  phone?: string;
}

/** In-memory password recovery draft kept out of navigation route params. */
export interface PendingPasswordReset {
  email: string;
  maskedEmail: string;
  resetToken?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  effectiveRole: UserRole;
  isAuthenticated: boolean;
  isClubMember: boolean;
  isAdmin: boolean;
  isPendingApproval: boolean;
  isGuest: boolean;
  isHydrating: boolean;
  pendingRegistration: PendingRegistration | null;
  pendingPasswordReset: PendingPasswordReset | null;
  signIn: (body: LoginBody) => Promise<AuthUser>;
  completeSession: (nextUser: AuthUser, tokens: AuthTokens) => Promise<void>;
  signOut: () => Promise<void>;
  refreshUser: () => Promise<AuthUser | null>;
  setPendingRegistration: (draft: PendingRegistration | null) => void;
  setPendingPasswordReset: (draft: PendingPasswordReset | null) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [pendingRegistration, setPendingRegistration] = useState<PendingRegistration | null>(null);
  const [pendingPasswordReset, setPendingPasswordReset] = useState<PendingPasswordReset | null>(
    null,
  );

  useEffect(() => {
    let isMounted = true;

    setOnTokensRefreshed((tokens) => {
      void saveStoredTokens(tokens);
    });
    setOnAuthFailure(() => {
      void removeStoredTokens();
      if (isMounted) {
        setUser(null);
      }
    });

    async function hydrate() {
      try {
        const tokens = await loadStoredTokens();
        if (!tokens) return;

        setAuthTokens(tokens);
        const me = await authService.getMe();
        if (isMounted) {
          setUser(me.user);
        }
      } catch {
        clearAuthTokens();
        await removeStoredTokens();
        if (isMounted) {
          setUser(null);
        }
      } finally {
        if (isMounted) {
          setIsHydrating(false);
        }
      }
    }

    void hydrate();

    return () => {
      isMounted = false;
      setOnTokensRefreshed(null);
      setOnAuthFailure(null);
    };
  }, []);

  const completeSession = useCallback(async (nextUser: AuthUser, tokens: AuthTokens) => {
    setAuthTokens(tokens);
    await saveStoredTokens(tokens);
    setUser(nextUser);
  }, []);

  const signIn = useCallback(
    async (body: LoginBody): Promise<AuthUser> => {
      const response = await authService.login(body);
      await completeSession(response.user, {
        accessToken: response.accessToken,
        refreshToken: response.refreshToken,
      });
      return response.user;
    },
    [completeSession],
  );

  const signOut = useCallback(async () => {
    await disconnectAndroidPush();
    clearAuthTokens();
    await removeStoredTokens();
    setUser(null);
    setPendingRegistration(null);
    setPendingPasswordReset(null);
  }, []);

  const refreshUser = useCallback(async (): Promise<AuthUser | null> => {
    if (!getAuthTokens()) {
      return null;
    }

    try {
      const me = await authService.getMe();
      setUser(me.user);
      return me.user;
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'MEMBERSHIP_REJECTED') {
        clearAuthTokens();
        await removeStoredTokens();
        setUser(null);
      }
      throw error;
    }
  }, []);

  const isClubMember = Boolean(
    user && user.role !== 'GUEST' && user.membershipStatus === 'APPROVED',
  );
  const isAdmin = Boolean(user && user.role === 'ADMIN' && user.membershipStatus === 'APPROVED');
  const isPendingApproval = Boolean(
    user && (user.role === 'GUEST' || user.membershipStatus === 'PENDING'),
  );
  const isGuest = !isClubMember;
  const effectiveRole: UserRole = isClubMember && user ? user.role : 'GUEST';

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      effectiveRole,
      isAuthenticated: Boolean(user),
      isClubMember,
      isAdmin,
      isPendingApproval,
      isGuest,
      isHydrating,
      pendingRegistration,
      pendingPasswordReset,
      signIn,
      completeSession,
      signOut,
      refreshUser,
      setPendingRegistration,
      setPendingPasswordReset,
    }),
    [
      user,
      effectiveRole,
      isClubMember,
      isAdmin,
      isPendingApproval,
      isGuest,
      isHydrating,
      pendingRegistration,
      pendingPasswordReset,
      signIn,
      completeSession,
      signOut,
      refreshUser,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
