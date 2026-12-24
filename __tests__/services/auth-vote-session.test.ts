import * as Sentry from '@sentry/react-native';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

import { ApiClientError, apiClient, clearAuthTokens } from '@/services/api/client';
import { attendanceService } from '@/services/attendance/attendance-service';
import { authService } from '@/services/auth/auth-service';
import {
  loadStoredTokens,
  removeStoredTokens,
  saveStoredTokens,
} from '@/services/auth/token-storage';
import { paymentService } from '@/services/payments/payment-service';
import { sessionService } from '@/services/sessions/session-service';
import { voteService } from '@/services/votes/vote-service';

jest.mock('@sentry/react-native', () => ({
  startSpan: jest.fn((_opts: unknown, cb: () => unknown) => cb()),
  metrics: {
    count: jest.fn(),
  },
  logger: {
    warn: jest.fn(),
  },
}));

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(),
  setItemAsync: jest.fn(),
  deleteItemAsync: jest.fn(),
}));

const mockedSecureStore = SecureStore as jest.Mocked<typeof SecureStore>;
const mockedSentryMetrics = Sentry.metrics as jest.Mocked<typeof Sentry.metrics>;
const mockedSentryLogger = Sentry.logger as jest.Mocked<typeof Sentry.logger>;

describe('authService', () => {
  afterEach(() => {
    clearAuthTokens();
    jest.restoreAllMocks();
  });

  it('calls exact auth endpoints with auth: false except getMe (auth: true)', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({} as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({} as never);

    await authService.login({ username: 'admin', password: 'secret' });
    await authService.register({
      username: 'u1',
      password: 'secret',
      displayName: 'User 1',
      email: 'u1@example.com',
      verificationToken: 'verify-tok-1',
    });
    await authService.refresh({ refreshToken: 'ref-1' });
    await authService.getMe();
    await authService.sendRegisterOtp({ email: 'u1@example.com' });
    await authService.verifyRegisterOtp({ email: 'u1@example.com', otp: '123456' });
    await authService.sendForgotPasswordOtp({ emailOrUsername: 'u1@example.com' });
    await authService.verifyForgotPasswordOtp({ email: 'u1@example.com', otp: '123456' });
    await authService.resetForgotPassword({
      email: 'u1@example.com',
      resetToken: 'tok',
      newPassword: 'new-password',
    });

    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      '/api/auth/login',
      { username: 'admin', password: 'secret' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      2,
      '/api/auth/register',
      expect.objectContaining({ username: 'u1' }),
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      3,
      '/api/auth/refresh',
      { refreshToken: 'ref-1' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      4,
      '/api/auth/send-otp',
      { email: 'u1@example.com' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      5,
      '/api/auth/verify-otp',
      { email: 'u1@example.com', otp: '123456' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      6,
      '/api/auth/forgot-password/send-otp',
      { emailOrUsername: 'u1@example.com' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      7,
      '/api/auth/forgot-password/verify-otp',
      { email: 'u1@example.com', otp: '123456' },
      { auth: false },
    );
    expect(postSpy).toHaveBeenNthCalledWith(
      8,
      '/api/auth/forgot-password/reset',
      { email: 'u1@example.com', resetToken: 'tok', newPassword: 'new-password' },
      { auth: false },
    );
    expect(getSpy).toHaveBeenCalledWith('/api/auth/me', { auth: true });
  });
});

describe('token-storage', () => {
  beforeEach(() => {
    mockedSecureStore.getItemAsync.mockReset();
    mockedSecureStore.setItemAsync.mockReset();
    mockedSecureStore.deleteItemAsync.mockReset();
  });

  it('saves, loads, and removes token pair via SecureStore', async () => {
    await saveStoredTokens({ accessToken: 'acc-1', refreshToken: 'ref-1' });
    expect(mockedSecureStore.setItemAsync).toHaveBeenCalledWith('hitdad_access_token', 'acc-1');
    expect(mockedSecureStore.setItemAsync).toHaveBeenCalledWith('hitdad_refresh_token', 'ref-1');

    mockedSecureStore.getItemAsync
      .mockResolvedValueOnce('acc-1')
      .mockResolvedValueOnce('ref-1');
    await expect(loadStoredTokens()).resolves.toEqual({
      accessToken: 'acc-1',
      refreshToken: 'ref-1',
    });

    await removeStoredTokens();
    expect(mockedSecureStore.deleteItemAsync).toHaveBeenCalledWith('hitdad_access_token');
    expect(mockedSecureStore.deleteItemAsync).toHaveBeenCalledWith('hitdad_refresh_token');
  });

  it('returns null when one token is missing or SecureStore throws, and ignores delete failures', async () => {
    mockedSecureStore.getItemAsync
      .mockResolvedValueOnce('acc-only')
      .mockResolvedValueOnce(null);
    await expect(loadStoredTokens()).resolves.toBeNull();

    mockedSecureStore.getItemAsync.mockRejectedValue(new Error('Keystore locked'));
    await expect(loadStoredTokens()).resolves.toBeNull();

    mockedSecureStore.deleteItemAsync.mockRejectedValue(new Error('Missing key'));
    await expect(removeStoredTokens()).resolves.toBeUndefined();
  });

  describe('web localStorage backend', () => {
    const originalOs = Platform.OS;
    const originalWindowDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');

    afterEach(() => {
      Object.defineProperty(Platform, 'OS', { value: originalOs, configurable: true });
      if (originalWindowDescriptor) {
        Object.defineProperty(globalThis, 'window', originalWindowDescriptor);
      } else {
        delete (globalThis as { window?: unknown }).window;
      }
    });

    it('saves, loads, and removes tokens using window.localStorage on web', async () => {
      const store = new Map<string, string>();
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage: {
            getItem: (key: string) => store.get(key) ?? null,
            setItem: (key: string, value: string) => {
              store.set(key, value);
            },
            removeItem: (key: string) => {
              store.delete(key);
            },
          },
        },
        configurable: true,
      });

      await saveStoredTokens({ accessToken: 'web-acc', refreshToken: 'web-ref' });
      expect(store.get('hitdad_access_token')).toBe('web-acc');
      expect(store.get('hitdad_refresh_token')).toBe('web-ref');
      await expect(loadStoredTokens()).resolves.toEqual({
        accessToken: 'web-acc',
        refreshToken: 'web-ref',
      });

      await removeStoredTokens();
      expect(store.size).toBe(0);
      await expect(loadStoredTokens()).resolves.toBeNull();
    });

    it('handles throwing or unavailable localStorage gracefully on web', async () => {
      Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
      Object.defineProperty(globalThis, 'window', {
        value: {
          localStorage: {
            getItem: () => {
              throw new Error('Blocked');
            },
            setItem: () => {
              throw new Error('QuotaExceeded');
            },
            removeItem: () => {
              throw new Error('Blocked');
            },
          },
        },
        configurable: true,
      });

      await expect(saveStoredTokens({ accessToken: 'a', refreshToken: 'b' })).resolves.toBeUndefined();
      await expect(loadStoredTokens()).resolves.toBeNull();
      await expect(removeStoredTokens()).resolves.toBeUndefined();

      Object.defineProperty(globalThis, 'window', { value: {}, configurable: true });
      await expect(saveStoredTokens({ accessToken: 'a', refreshToken: 'b' })).resolves.toBeUndefined();
      await expect(loadStoredTokens()).resolves.toBeNull();
      await expect(removeStoredTokens()).resolves.toBeUndefined();
    });
  });
});

describe('voteService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('records success metric on cast without warning', async () => {
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({ message: 'ok' } as never);

    await voteService.cast({ sessionId: 's1', status: 'JOIN', timeSlotIds: ['t1'] });

    expect(postSpy).toHaveBeenCalledWith('/api/votes', {
      sessionId: 's1',
      status: 'JOIN',
      timeSlotIds: ['t1'],
    });
    expect(mockedSentryMetrics.count).toHaveBeenCalledWith('hitdad.vote.submission', 1, {
      attributes: { action: 'JOIN', outcome: 'success' },
    });
    expect(mockedSentryLogger.warn).not.toHaveBeenCalled();
  });

  it('records rejected metric on 4xx update error without warning and rethrows', async () => {
    const err = new ApiClientError('Vote đã bị khoá', 400);
    jest.spyOn(apiClient, 'put').mockRejectedValueOnce(err);

    await expect(voteService.update('v1', { status: 'DECLINE', reason: 'Bận' })).rejects.toBe(err);
    expect(mockedSentryMetrics.count).toHaveBeenCalledWith('hitdad.vote.submission', 1, {
      attributes: { action: 'DECLINE', outcome: 'rejected' },
    });
    expect(mockedSentryLogger.warn).not.toHaveBeenCalled();
  });

  it('records technical_error with server failure_type on 500 error and logs warning', async () => {
    const err = new ApiClientError('Internal error', 500);
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce(err);

    await expect(voteService.cast({ sessionId: 's1', status: 'JOIN' })).rejects.toBe(err);
    expect(mockedSentryMetrics.count).toHaveBeenCalledWith('hitdad.vote.submission', 1, {
      attributes: { action: 'JOIN', outcome: 'technical_error' },
    });
    expect(mockedSentryLogger.warn).toHaveBeenCalledWith('Vote submission failed', {
      action: 'JOIN',
      failure_type: 'server',
    });
  });

  it('records technical_error with transport failure_type on network error and logs warning', async () => {
    const err = new Error('Network request failed');
    jest.spyOn(apiClient, 'post').mockRejectedValueOnce(err);

    await expect(voteService.cast({ sessionId: 's1', status: 'JOIN' })).rejects.toBe(err);
    expect(mockedSentryMetrics.count).toHaveBeenCalledWith('hitdad.vote.submission', 1, {
      attributes: { action: 'JOIN', outcome: 'technical_error' },
    });
    expect(mockedSentryLogger.warn).toHaveBeenCalledWith('Vote submission failed', {
      action: 'JOIN',
      failure_type: 'transport',
    });
  });

  it('calls getBySession and adminAdjust endpoints cleanly', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValueOnce({} as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValueOnce({} as never);

    await voteService.getBySession('s-1');
    await voteService.adminAdjust({ sessionId: 's-1', userId: 'u-1', status: 'NONE' });

    expect(getSpy).toHaveBeenCalledWith('/api/votes/session/s-1');
    expect(postSpy).toHaveBeenCalledWith('/api/votes/admin/adjust', {
      sessionId: 's-1',
      userId: 'u-1',
      status: 'NONE',
    });
  });
});

describe('sessionService, paymentService, and attendanceService', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('routes sessionService methods to exact endpoints with query/body and defaults', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({} as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({} as never);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({} as never);
    const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({} as never);

    await sessionService.list();
    await sessionService.list('VOTING');
    await sessionService.getDetail('s1');
    await sessionService.create({
      title: 'Kèo',
      playDate: '2026-12-30',
      startTime: '18:30',
      endTime: '20:30',
      location: 'Sân A',
      minPlayers: 10,
      maxPlayers: 14,
    });
    await sessionService.update('s1', { title: 'Updated' });
    await sessionService.addTimeSlot('s1', { startTime: '19:00', endTime: '21:00' });
    await sessionService.cancel('s1', { cancellationNote: 'Mưa lớn' });
    await sessionService.cancel('s1');
    await sessionService.lockVote('s1', { isLocked: true });
    await sessionService.lockVote('s1');
    await sessionService.getTeamSuggestions('s1', true);
    await sessionService.getTeamSuggestions('s1');
    await sessionService.generateTeams('s1', { teamCount: 2 });
    await sessionService.generateTeams('s1');
    await sessionService.saveTeams('s1', { teams: {} });
    await sessionService.clearTeams('s1');

    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/sessions', { query: undefined });
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/sessions', {
      query: { status: 'VOTING' },
    });
    expect(getSpy).toHaveBeenNthCalledWith(3, '/api/sessions/s1');
    expect(getSpy).toHaveBeenNthCalledWith(4, '/api/sessions/s1/teams/suggestions', {
      query: { useAttendedOnly: true },
    });
    expect(getSpy).toHaveBeenNthCalledWith(5, '/api/sessions/s1/teams/suggestions', {
      query: undefined,
    });
    expect(postSpy).toHaveBeenNthCalledWith(
      1,
      '/api/sessions',
      expect.objectContaining({ title: 'Kèo' }),
    );
    expect(postSpy).toHaveBeenNthCalledWith(2, '/api/sessions/s1/time-slots', {
      startTime: '19:00',
      endTime: '21:00',
    });
    expect(postSpy).toHaveBeenNthCalledWith(3, '/api/sessions/s1/lock-vote', {
      isLocked: true,
    });
    expect(postSpy).toHaveBeenNthCalledWith(4, '/api/sessions/s1/lock-vote', {});
    expect(postSpy).toHaveBeenNthCalledWith(5, '/api/sessions/s1/teams/generate', { teamCount: 2 });
    expect(postSpy).toHaveBeenNthCalledWith(6, '/api/sessions/s1/teams/generate', {});
    expect(putSpy).toHaveBeenNthCalledWith(1, '/api/sessions/s1', { title: 'Updated' });
    expect(putSpy).toHaveBeenNthCalledWith(2, '/api/sessions/s1/teams', { teams: {} });
    expect(deleteSpy).toHaveBeenNthCalledWith(1, '/api/sessions/s1', {
      body: { cancellationNote: 'Mưa lớn' },
    });
    expect(deleteSpy).toHaveBeenNthCalledWith(2, '/api/sessions/s1', { body: {} });
    expect(deleteSpy).toHaveBeenNthCalledWith(3, '/api/sessions/s1/teams');
  });

  it('routes paymentService methods to exact endpoints', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({} as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({} as never);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({} as never);

    await paymentService.getBySession('s1');
    await paymentService.createPayosLink('p1');
    await paymentService.getPayosStatus('p1');
    await paymentService.markPaid('p1');
    await paymentService.confirm('p1');
    await paymentService.recalculateForSession('s1');

    expect(getSpy).toHaveBeenNthCalledWith(1, '/api/payments/session/s1');
    expect(getSpy).toHaveBeenNthCalledWith(2, '/api/payments/p1/payos-status');
    expect(postSpy).toHaveBeenNthCalledWith(1, '/api/payments/p1/payos-link');
    expect(postSpy).toHaveBeenNthCalledWith(2, '/api/sessions/s1/recalculate-payments');
    expect(putSpy).toHaveBeenNthCalledWith(1, '/api/payments/p1/mark-paid');
    expect(putSpy).toHaveBeenNthCalledWith(2, '/api/payments/p1/confirm');
  });

  it('routes attendanceService methods to exact endpoints', async () => {
    const getSpy = jest.spyOn(apiClient, 'get').mockResolvedValue({} as never);
    const postSpy = jest.spyOn(apiClient, 'post').mockResolvedValue({} as never);
    const putSpy = jest.spyOn(apiClient, 'put').mockResolvedValue({} as never);
    const deleteSpy = jest.spyOn(apiClient, 'delete').mockResolvedValue({} as never);

    await attendanceService.getDashboard('s1');
    await attendanceService.markAttendance('s1', { userId: 'u1', isCheckedIn: true });
    await attendanceService.bulkAttendance('s1', { isCheckedIn: true });
    await attendanceService.addGuest('s1', { name: 'Khách A' });
    await attendanceService.updateGuest('s1', 'g1', { isCheckedIn: true });
    await attendanceService.removeGuest('s1', 'g1');

    expect(getSpy).toHaveBeenCalledWith('/api/sessions/s1/attendance');
    expect(postSpy).toHaveBeenNthCalledWith(1, '/api/sessions/s1/attendance', {
      userId: 'u1',
      isCheckedIn: true,
    });
    expect(postSpy).toHaveBeenNthCalledWith(2, '/api/sessions/s1/attendance/bulk', {
      isCheckedIn: true,
    });
    expect(postSpy).toHaveBeenNthCalledWith(3, '/api/sessions/s1/guests', {
      name: 'Khách A',
    });
    expect(putSpy).toHaveBeenCalledWith('/api/sessions/s1/guests/g1', {
      isCheckedIn: true,
    });
    expect(deleteSpy).toHaveBeenCalledWith('/api/sessions/s1/guests/g1');
  });
});
