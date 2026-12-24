import { act } from 'react';
import { createRoot, type Root } from 'test-renderer';

import { AuthProvider, useAuth } from '@/contexts/auth-context';
import { disconnectAndroidPush } from '@/hooks/use-android-push';
import {
  ApiClientError,
  clearAuthTokens,
  getAuthTokens,
  setAuthTokens,
} from '@/services/api';
import {
  authService,
  loadStoredTokens,
  removeStoredTokens,
  saveStoredTokens,
} from '@/services/auth';
import type { AuthTokens, AuthUser } from '@/types';

jest.mock('@/services/auth', () => ({
  authService: {
    login: jest.fn(),
    getMe: jest.fn(),
  },
  loadStoredTokens: jest.fn(),
  saveStoredTokens: jest.fn(),
  removeStoredTokens: jest.fn(),
}));

jest.mock('@/hooks/use-android-push', () => ({
  disconnectAndroidPush: jest.fn(),
}));

const mockedAuthService = authService as jest.Mocked<typeof authService>;
const mockedLoadStoredTokens = loadStoredTokens as jest.MockedFunction<typeof loadStoredTokens>;
const mockedSaveStoredTokens = saveStoredTokens as jest.MockedFunction<typeof saveStoredTokens>;
const mockedRemoveStoredTokens = removeStoredTokens as jest.MockedFunction<
  typeof removeStoredTokens
>;
const mockedDisconnectAndroidPush = disconnectAndroidPush as jest.MockedFunction<
  typeof disconnectAndroidPush
>;

const TOKENS: AuthTokens = { accessToken: 'acc-1', refreshToken: 'ref-1' };

function makeUser(overrides: Partial<AuthUser> = {}): AuthUser {
  return {
    id: 'u1',
    username: 'member1',
    email: 'member1@example.com',
    displayName: 'Member One',
    phone: '0900000001',
    bankInfo: null,
    role: 'MEMBER',
    membershipStatus: 'APPROVED',
    tier: 'C',
    isGoalkeeper: false,
    avatar: null,
    ...overrides,
  };
}

describe('AuthProvider / useAuth', () => {
  let activeRoot: Root | null = null;
  let capturedAuth: ReturnType<typeof useAuth> | null = null;

  function Consumer() {
    capturedAuth = useAuth();
    return null;
  }

  async function renderProvider(): Promise<ReturnType<typeof useAuth>> {
    const root = createRoot();
    activeRoot = root;
    await act(async () => {
      root.render(
        <AuthProvider>
          <Consumer />
        </AuthProvider>,
      );
    });
    if (!capturedAuth) {
      throw new Error('AuthContext value was not captured');
    }
    return capturedAuth;
  }

  beforeAll(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });

  beforeEach(() => {
    clearAuthTokens();
    capturedAuth = null;
    mockedLoadStoredTokens.mockResolvedValue(null);
    mockedSaveStoredTokens.mockResolvedValue(undefined);
    mockedRemoveStoredTokens.mockResolvedValue(undefined);
    mockedDisconnectAndroidPush.mockResolvedValue(undefined);
  });

  afterEach(() => {
    if (activeRoot) {
      const rootToUnmount = activeRoot;
      activeRoot = null;
      act(() => {
        rootToUnmount.unmount();
      });
    }
    clearAuthTokens();
  });

  it('throws when useAuth is called outside AuthProvider', () => {
    const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const root = createRoot();
    activeRoot = root;
    try {
      expect(() => {
        act(() => {
          root.render(<Consumer />);
        });
      }).toThrow('useAuth must be used inside an AuthProvider');
    } finally {
      consoleErrorSpy.mockRestore();
    }
  });

  it('hydrates as guest when no tokens are stored', async () => {
    const ctx = await renderProvider();

    expect(ctx.isHydrating).toBe(false);
    expect(ctx.user).toBeNull();
    expect(ctx.isAuthenticated).toBe(false);
    expect(ctx.isGuest).toBe(true);
    expect(ctx.isClubMember).toBe(false);
    expect(ctx.isAdmin).toBe(false);
    expect(ctx.isPendingApproval).toBe(false);
    expect(ctx.effectiveRole).toBe('GUEST');
    expect(mockedAuthService.getMe).not.toHaveBeenCalled();
  });

  it('hydrates approved ADMIN with full club and admin permissions', async () => {
    const admin = makeUser({ role: 'ADMIN', membershipStatus: 'APPROVED' });
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockResolvedValueOnce({ user: admin });

    const ctx = await renderProvider();

    expect(ctx.isHydrating).toBe(false);
    expect(ctx.user).toEqual(admin);
    expect(ctx.isAuthenticated).toBe(true);
    expect(ctx.isClubMember).toBe(true);
    expect(ctx.isAdmin).toBe(true);
    expect(ctx.isGuest).toBe(false);
    expect(ctx.isPendingApproval).toBe(false);
    expect(ctx.effectiveRole).toBe('ADMIN');
    expect(getAuthTokens()).toEqual(TOKENS);
  });

  it('hydrates approved MEMBER with club member access and non-admin role', async () => {
    const member = makeUser({ role: 'MEMBER', membershipStatus: 'APPROVED' });
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockResolvedValueOnce({ user: member });

    const ctx = await renderProvider();

    expect(ctx.isClubMember).toBe(true);
    expect(ctx.isAdmin).toBe(false);
    expect(ctx.isGuest).toBe(false);
    expect(ctx.isPendingApproval).toBe(false);
    expect(ctx.effectiveRole).toBe('MEMBER');
  });

  it.each([
    ['PENDING member', makeUser({ role: 'MEMBER', membershipStatus: 'PENDING' })],
    ['GUEST role', makeUser({ role: 'GUEST', membershipStatus: 'APPROVED' })],
  ])('restricts %s to read-only guest permissions while pending approval', async (_label, user) => {
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockResolvedValueOnce({ user });

    const ctx = await renderProvider();

    expect(ctx.isAuthenticated).toBe(true);
    expect(ctx.isPendingApproval).toBe(true);
    expect(ctx.isClubMember).toBe(false);
    expect(ctx.isAdmin).toBe(false);
    expect(ctx.isGuest).toBe(true);
    expect(ctx.effectiveRole).toBe('GUEST');
  });

  it('clears tokens and resets user when hydration getMe fails', async () => {
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockRejectedValueOnce(new ApiClientError('Unauthorized', 401));

    const ctx = await renderProvider();

    expect(ctx.isHydrating).toBe(false);
    expect(ctx.user).toBeNull();
    expect(ctx.isAuthenticated).toBe(false);
    expect(getAuthTokens()).toBeNull();
    expect(mockedRemoveStoredTokens).toHaveBeenCalledTimes(1);
  });

  it('signs in, stores tokens, and derives user role flags', async () => {
    const admin = makeUser({ role: 'ADMIN', membershipStatus: 'APPROVED' });
    mockedAuthService.login.mockResolvedValueOnce({
      message: 'ok',
      user: admin,
      accessToken: 'login-acc',
      refreshToken: 'login-ref',
    });

    await renderProvider();

    await act(async () => {
      const returned = await capturedAuth!.signIn({ username: 'admin', password: 'secret' });
      expect(returned).toEqual(admin);
    });

    expect(mockedAuthService.login).toHaveBeenCalledWith({ username: 'admin', password: 'secret' });
    expect(mockedSaveStoredTokens).toHaveBeenCalledWith({
      accessToken: 'login-acc',
      refreshToken: 'login-ref',
    });
    expect(getAuthTokens()).toEqual({ accessToken: 'login-acc', refreshToken: 'login-ref' });
    expect(capturedAuth?.user).toEqual(admin);
    expect(capturedAuth?.isAdmin).toBe(true);
    expect(capturedAuth?.effectiveRole).toBe('ADMIN');
  });

  it('disconnects Android push before clearing tokens and drafts on signOut', async () => {
    const member = makeUser();
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockResolvedValueOnce({ user: member });

    let tokensDuringDisconnect: AuthTokens | null = null;
    mockedDisconnectAndroidPush.mockImplementationOnce(async () => {
      tokensDuringDisconnect = getAuthTokens();
    });

    await renderProvider();

    act(() => {
      capturedAuth!.setPendingRegistration({
        username: 'new',
        password: 'pw',
        displayName: 'New',
        email: 'new@example.com',
      });
      capturedAuth!.setPendingPasswordReset({
        email: 'new@example.com',
        maskedEmail: 'n***@example.com',
      });
    });

    await act(async () => {
      await capturedAuth!.signOut();
    });

    expect(mockedDisconnectAndroidPush).toHaveBeenCalledTimes(1);
    expect(tokensDuringDisconnect).toEqual(TOKENS);
    expect(getAuthTokens()).toBeNull();
    expect(mockedRemoveStoredTokens).toHaveBeenCalledTimes(1);
    expect(capturedAuth?.user).toBeNull();
    expect(capturedAuth?.pendingRegistration).toBeNull();
    expect(capturedAuth?.pendingPasswordReset).toBeNull();
  });

  it('refreshUser returns null without calling getMe when no tokens are in memory', async () => {
    await renderProvider();
    clearAuthTokens();

    let result: AuthUser | null | undefined;
    await act(async () => {
      result = await capturedAuth!.refreshUser();
    });

    expect(result).toBeNull();
    expect(mockedAuthService.getMe).not.toHaveBeenCalled();
  });

  it('refreshUser clears session and rethrows on MEMBERSHIP_REJECTED', async () => {
    const member = makeUser({ membershipStatus: 'PENDING' });
    mockedLoadStoredTokens.mockResolvedValueOnce(TOKENS);
    mockedAuthService.getMe.mockResolvedValueOnce({ user: member });

    await renderProvider();
    setAuthTokens(TOKENS);

    const rejectedErr = new ApiClientError('Đơn gia nhập đã bị từ chối', 403, {
      code: 'MEMBERSHIP_REJECTED',
    });
    mockedAuthService.getMe.mockRejectedValueOnce(rejectedErr);

    let thrown: unknown;
    await act(async () => {
      try {
        await capturedAuth!.refreshUser();
      } catch (err) {
        thrown = err;
      }
    });

    expect(thrown).toBe(rejectedErr);
    expect(getAuthTokens()).toBeNull();
    expect(mockedRemoveStoredTokens).toHaveBeenCalledTimes(1);
    expect(capturedAuth?.user).toBeNull();
    expect(capturedAuth?.isAuthenticated).toBe(false);
  });
});
