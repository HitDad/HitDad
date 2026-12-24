import {
  ApiClientError,
  apiClient,
  apiRequest,
  clearAuthTokens,
  getAuthTokens,
  setAuthTokens,
  setOnAuthFailure,
  setOnTokensRefreshed,
} from '@/services/api/client';
import { API_BASE_URL, API_ENDPOINTS } from '@/services/api/endpoints';
import type { AuthTokens } from '@/types';

interface MockFetchResponse {
  ok: boolean;
  status: number;
  statusText: string;
  text: () => Promise<string>;
}

function mockResponse(status: number, body?: unknown, statusText = ''): MockFetchResponse {
  const serialized =
    body === undefined ? '' : typeof body === 'string' ? body : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText,
    text: async () => serialized,
  };
}

describe('apiRequest / apiClient', () => {
  const originalFetch = global.fetch;
  let mockFetch: jest.MockedFunction<typeof fetch>;

  beforeEach(() => {
    mockFetch = jest.fn() as jest.MockedFunction<typeof fetch>;
    global.fetch = mockFetch;
    clearAuthTokens();
    setOnAuthFailure(null);
    setOnTokensRefreshed(null);
  });

  afterEach(() => {
    global.fetch = originalFetch;
    clearAuthTokens();
    setOnAuthFailure(null);
    setOnTokensRefreshed(null);
  });

  it('manages in-memory auth tokens lifecycle', () => {
    expect(getAuthTokens()).toBeNull();
    const tokens: AuthTokens = { accessToken: 'acc-1', refreshToken: 'ref-1' };
    setAuthTokens(tokens);
    expect(getAuthTokens()).toEqual(tokens);
    clearAuthTokens();
    expect(getAuthTokens()).toBeNull();
  });

  it('normalizes leading slashes and serializes query params while omitting null/undefined', async () => {
    mockFetch.mockResolvedValueOnce(mockResponse(200, { sessions: [] }) as unknown as Response);

    await apiClient.get('api/sessions', {
      query: {
        status: 'VOTING',
        page: 2,
        includePast: false,
        empty: undefined,
        missing: null,
      },
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0];
    expect(url).toBe(`${API_BASE_URL}/api/sessions?status=VOTING&page=2&includePast=false`);
  });

  it('encodes dynamic path segments in API_ENDPOINTS', () => {
    expect(API_ENDPOINTS.sessions.detail('id/with space?')).toBe(
      '/api/sessions/id%2Fwith%20space%3F',
    );
    expect(API_ENDPOINTS.attendance.updateGuest('s 1', 'g/2')).toBe(
      '/api/sessions/s%201/guests/g%2F2',
    );
    expect(API_ENDPOINTS.users.reviewMembershipRequest('u#1')).toBe(
      '/api/users/membership-requests/u%231',
    );
  });

  it('attaches Bearer token by default and omits it when auth is false or cleared', async () => {
    setAuthTokens({ accessToken: 'token-abc', refreshToken: 'refresh-xyz' });
    mockFetch
      .mockResolvedValueOnce(mockResponse(200, { ok: true }) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, { ok: true }) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, { ok: true }) as unknown as Response);

    await apiClient.get(API_ENDPOINTS.auth.me);
    await apiClient.get(API_ENDPOINTS.system.health, { auth: false });
    clearAuthTokens();
    await apiClient.get(API_ENDPOINTS.auth.me);

    expect((mockFetch.mock.calls[0][1]?.headers as Record<string, string>).Authorization).toBe(
      'Bearer token-abc',
    );
    expect(
      (mockFetch.mock.calls[1][1]?.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
    expect(
      (mockFetch.mock.calls[2][1]?.headers as Record<string, string>).Authorization,
    ).toBeUndefined();
  });

  it('serializes JSON bodies, preserves raw string bodies, and keeps custom headers', async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse(201, { id: '1' }) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, { ok: true }) as unknown as Response);

    await apiClient.post(
      API_ENDPOINTS.sessions.create,
      { title: 'Kèo thứ 4' },
      { headers: { 'X-Trace': 'trace-1' } },
    );
    await apiClient.put('/api/custom', 'raw-payload', {
      headers: { 'Content-Type': 'text/plain' },
    });

    const firstInit = mockFetch.mock.calls[0][1];
    expect(firstInit?.body).toBe(JSON.stringify({ title: 'Kèo thứ 4' }));
    expect(firstInit?.headers).toMatchObject({
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Trace': 'trace-1',
    });

    const secondInit = mockFetch.mock.calls[1][1];
    expect(secondInit?.body).toBe('raw-payload');
    expect((secondInit?.headers as Record<string, string>)['Content-Type']).toBe('text/plain');
  });

  it('handles JSON, empty 204, and non-JSON text response payloads', async () => {
    mockFetch
      .mockResolvedValueOnce(mockResponse(200, { status: 'ok' }) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(204) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, 'plain-text-ok') as unknown as Response);

    await expect(apiClient.get('/api/json')).resolves.toEqual({ status: 'ok' });
    await expect(apiClient.delete('/api/empty')).resolves.toBeUndefined();
    await expect(apiClient.get('/api/text')).resolves.toBe('plain-text-ok');
  });

  it('maps membership, validation, message, and fallback error responses to ApiClientError', async () => {
    mockFetch
      .mockResolvedValueOnce(
        mockResponse(403, { error: 'Tài khoản đang chờ duyệt', code: 'MEMBERSHIP_PENDING' }) as unknown as Response,
      )
      .mockResolvedValueOnce(
        mockResponse(400, {
          errors: [{ msg: 'Email không hợp lệ', path: 'email' }],
        }) as unknown as Response,
      )
      .mockResolvedValueOnce(
        mockResponse(404, { message: 'Không tìm thấy trận đấu' }) as unknown as Response,
      )
      .mockResolvedValueOnce(mockResponse(502, 'Gateway down', 'Bad Gateway') as unknown as Response)
      .mockResolvedValueOnce(mockResponse(500) as unknown as Response);

    const membershipErr = await apiClient.get('/api/protected').catch((e: unknown) => e);
    expect(membershipErr).toBeInstanceOf(ApiClientError);
    const apiErr = membershipErr as ApiClientError;
    expect(apiErr.status).toBe(403);
    expect(apiErr.message).toBe('Tài khoản đang chờ duyệt');
    expect(apiErr.code).toBe('MEMBERSHIP_PENDING');
    expect(apiErr.raw).toEqual({
      error: 'Tài khoản đang chờ duyệt',
      code: 'MEMBERSHIP_PENDING',
    });

    const validationErr = await apiClient.post('/api/auth/register', {}).catch((e: unknown) => e);
    expect(validationErr).toBeInstanceOf(ApiClientError);
    const valApiErr = validationErr as ApiClientError;
    expect(valApiErr.status).toBe(400);
    expect(valApiErr.message).toBe('Email không hợp lệ');
    expect(valApiErr.validationErrors).toEqual([{ msg: 'Email không hợp lệ', path: 'email' }]);

    await expect(apiClient.get('/api/sessions/missing')).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 404,
      message: 'Không tìm thấy trận đấu',
    });

    await expect(apiClient.get('/api/bad-gateway')).rejects.toMatchObject({
      status: 502,
      message: 'Bad Gateway',
    });

    await expect(apiClient.get('/api/server-error')).rejects.toMatchObject({
      status: 500,
      message: 'HTTP 500',
    });
  });

  it('refreshes tokens on 401, invokes callback, and retries original request', async () => {
    const onRefreshed = jest.fn();
    setOnTokensRefreshed(onRefreshed);
    setAuthTokens({ accessToken: 'expired-token', refreshToken: 'valid-refresh' });

    const rotated: AuthTokens = { accessToken: 'fresh-token', refreshToken: 'fresh-refresh' };

    mockFetch
      .mockResolvedValueOnce(mockResponse(401, { message: 'Token expired' }) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, rotated) as unknown as Response)
      .mockResolvedValueOnce(mockResponse(200, { user: { id: 'u1' } }) as unknown as Response);

    const result = await apiClient.get<{ user: { id: string } }>(API_ENDPOINTS.auth.me);

    expect(result).toEqual({ user: { id: 'u1' } });
    expect(getAuthTokens()).toEqual(rotated);
    expect(onRefreshed).toHaveBeenCalledWith(rotated);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(mockFetch.mock.calls[1][0]).toBe(`${API_BASE_URL}${API_ENDPOINTS.auth.refresh}`);
    expect(mockFetch.mock.calls[1][1]?.body).toBe(
      JSON.stringify({ refreshToken: 'valid-refresh' }),
    );
    expect((mockFetch.mock.calls[2][1]?.headers as Record<string, string>).Authorization).toBe(
      'Bearer fresh-token',
    );
  });

  it('deduplicates concurrent 401 refreshes into a single refresh request', async () => {
    setAuthTokens({ accessToken: 'old-access', refreshToken: 'valid-refresh' });
    const rotated: AuthTokens = { accessToken: 'new-access', refreshToken: 'new-refresh' };

    let resolveRefresh: ((value: Response) => void) | undefined;
    let onRefreshStarted!: () => void;
    const refreshStarted = new Promise<void>((resolve) => {
      onRefreshStarted = resolve;
    });
    const refreshPromise = new Promise<Response>((resolve) => {
      resolveRefresh = resolve;
    });

    mockFetch.mockImplementation((url, init) => {
      const urlStr = String(url);
      if (urlStr.endsWith(API_ENDPOINTS.auth.refresh)) {
        onRefreshStarted();
        return refreshPromise;
      }
      const authHeader = (init?.headers as Record<string, string>)?.Authorization;
      if (authHeader === 'Bearer new-access') {
        return Promise.resolve(mockResponse(200, { ok: true, url: urlStr }) as unknown as Response);
      }
      return Promise.resolve(mockResponse(401, { message: 'Unauthorized' }) as unknown as Response);
    });

    const p1 = apiClient.get('/api/sessions');
    const p2 = apiClient.get('/api/notifications');

    await refreshStarted;
    await Promise.resolve();
    expect(resolveRefresh).toBeDefined();
    resolveRefresh!(mockResponse(200, rotated) as unknown as Response);

    const [r1, r2] = await Promise.all([p1, p2]);
    expect(r1).toEqual({ ok: true, url: `${API_BASE_URL}/api/sessions` });
    expect(r2).toEqual({ ok: true, url: `${API_BASE_URL}/api/notifications` });

    const refreshCalls = mockFetch.mock.calls.filter(([url]) =>
      String(url).endsWith(API_ENDPOINTS.auth.refresh),
    );
    expect(refreshCalls).toHaveLength(1);
  });

  it.each([
    ['HTTP 401 response', () => Promise.resolve(mockResponse(401, { error: 'Expired' }) as unknown as Response)],
    ['incomplete token payload', () => Promise.resolve(mockResponse(200, { accessToken: 'only-one' }) as unknown as Response)],
    ['network error', () => Promise.reject(new Error('Network down'))],
  ])('clears tokens and calls onAuthFailure when refresh fails (%s)', async (_label, refreshImpl) => {
    const onAuthFailure = jest.fn();
    setOnAuthFailure(onAuthFailure);
    setAuthTokens({ accessToken: 'expired', refreshToken: 'refresh-1' });

    mockFetch
      .mockResolvedValueOnce(mockResponse(401, { message: 'Unauthorized' }) as unknown as Response)
      .mockImplementationOnce(() => refreshImpl());

    await expect(apiClient.get(API_ENDPOINTS.auth.me)).rejects.toMatchObject({
      status: 401,
    });
    expect(getAuthTokens()).toBeNull();
    expect(onAuthFailure).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['skipRefresh option', API_ENDPOINTS.auth.me, { skipRefresh: true }],
    ['auth disabled', API_ENDPOINTS.auth.me, { auth: false }],
    ['login endpoint', API_ENDPOINTS.auth.login, {}],
    ['refresh endpoint', API_ENDPOINTS.auth.refresh, {}],
    ['register endpoint', API_ENDPOINTS.auth.register, {}],
  ])('skips refresh retry for %s', async (_label, path, opts) => {
    setAuthTokens({ accessToken: 'acc', refreshToken: 'ref' });
    mockFetch.mockResolvedValueOnce(mockResponse(401, { message: 'Unauthorized' }) as unknown as Response);

    await expect(apiRequest(path, opts)).rejects.toMatchObject({ status: 401 });
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('sends matching HTTP methods for apiClient convenience helpers', async () => {
    mockFetch.mockImplementation(() =>
      Promise.resolve(mockResponse(200, { ok: true }) as unknown as Response),
    );

    await apiClient.get('/m');
    await apiClient.post('/m', { a: 1 });
    await apiClient.put('/m', { a: 2 });
    await apiClient.patch('/m', { a: 3 });
    await apiClient.delete('/m');

    expect(mockFetch.mock.calls.map((call) => call[1]?.method)).toEqual([
      'GET',
      'POST',
      'PUT',
      'PATCH',
      'DELETE',
    ]);
  });

  it('does not call refresh or onAuthFailure on 401 when no tokens are stored', async () => {
    const onAuthFailure = jest.fn();
    setOnAuthFailure(onAuthFailure);
    mockFetch.mockResolvedValueOnce(
      mockResponse(401, { message: 'Unauthorized' }) as unknown as Response,
    );

    await expect(apiClient.get(API_ENDPOINTS.auth.me)).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 401,
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(onAuthFailure).not.toHaveBeenCalled();
  });

  it('does not loop when the retried request after a successful refresh still returns 401', async () => {
    setAuthTokens({ accessToken: 'old-access', refreshToken: 'valid-refresh' });
    mockFetch
      .mockResolvedValueOnce(mockResponse(401, { message: 'Expired' }) as unknown as Response)
      .mockResolvedValueOnce(
        mockResponse(200, {
          accessToken: 'new-access',
          refreshToken: 'new-refresh',
        }) as unknown as Response,
      )
      .mockResolvedValueOnce(mockResponse(401, { message: 'Still denied' }) as unknown as Response);

    await expect(apiClient.get(API_ENDPOINTS.auth.me)).rejects.toMatchObject({
      name: 'ApiClientError',
      status: 401,
      message: 'Still denied',
    });
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it('omits trailing question mark when all query params are null or undefined', async () => {
    mockFetch.mockResolvedValueOnce(mockResponse(200, { sessions: [] }) as unknown as Response);

    await apiClient.get('/api/sessions', {
      query: { a: undefined, b: null },
    });

    expect(mockFetch.mock.calls[0][0]).toBe(`${API_BASE_URL}/api/sessions`);
  });

  it('forwards AbortSignal to fetch', async () => {
    const controller = new AbortController();
    mockFetch.mockResolvedValueOnce(mockResponse(200, { ok: true }) as unknown as Response);

    await apiClient.get('/api/sessions', { signal: controller.signal });

    expect(mockFetch.mock.calls[0][1]?.signal).toBe(controller.signal);
  });
});
