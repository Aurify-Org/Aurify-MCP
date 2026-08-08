import { jest } from '@jest/globals';
import { PatExchanger, PatExchangeError } from './pat-exchange.js';

const PAT = 'aur_pat_test-token';

function okResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

function exchangeBody(expiresIn = 300, scopes = ['wallet:read']) {
  return {
    status: true,
    statusCode: 200,
    message: 'ok',
    data: { accessToken: 'jwt-value', expiresIn, scopes },
  };
}

describe('PatExchanger', () => {
  let fetchMock: jest.Mock<typeof fetch>;

  beforeEach(() => {
    fetchMock = jest.fn<typeof fetch>();
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('exchanges a token and returns the session', async () => {
    fetchMock.mockResolvedValue(okResponse(exchangeBody()));

    const exchanger = new PatExchanger('http://auth', 1000);
    const session = await exchanger.getSession(PAT);

    expect(session.accessToken).toBe('jwt-value');
    expect(session.scopes).toEqual(['wallet:read']);
    expect(session.expiresAt).toBeGreaterThan(Date.now());

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://auth/auth/pat/exchange');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      `Bearer ${PAT}`,
    );
  });

  it('serves a cached session without a second exchange', async () => {
    fetchMock.mockResolvedValue(okResponse(exchangeBody()));

    const exchanger = new PatExchanger('http://auth', 1000);
    await exchanger.getSession(PAT);
    await exchanger.getSession(PAT);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('collapses concurrent misses into a single exchange', async () => {
    fetchMock.mockResolvedValue(okResponse(exchangeBody()));

    const exchanger = new PatExchanger('http://auth', 1000);
    await Promise.all([
      exchanger.getSession(PAT),
      exchanger.getSession(PAT),
      exchanger.getSession(PAT),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('re-exchanges once the cached token is inside the renewal margin', async () => {
    //~ 20s of life left is under the 30s margin, so it must not be reused.
    fetchMock.mockResolvedValue(okResponse(exchangeBody(20)));

    const exchanger = new PatExchanger('http://auth', 1000);
    await exchanger.getSession(PAT);
    await exchanger.getSession(PAT);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('re-exchanges after invalidate', async () => {
    fetchMock.mockResolvedValue(okResponse(exchangeBody()));

    const exchanger = new PatExchanger('http://auth', 1000);
    await exchanger.getSession(PAT);
    exchanger.invalidate(PAT);
    await exchanger.getSession(PAT);

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('keeps sessions for different tokens apart', async () => {
    fetchMock
      .mockResolvedValueOnce(okResponse(exchangeBody(300, ['wallet:read'])))
      .mockResolvedValueOnce(okResponse(exchangeBody(300, ['wallet:write'])));

    const exchanger = new PatExchanger('http://auth', 1000);
    const a = await exchanger.getSession('aur_pat_a');
    const b = await exchanger.getSession('aur_pat_b');

    expect(a.scopes).toEqual(['wallet:read']);
    expect(b.scopes).toEqual(['wallet:write']);
  });

  it('surfaces the auth service error message and status', async () => {
    fetchMock.mockResolvedValue(
      okResponse({ statusCode: 401, message: 'Invalid token' }, 401),
    );

    const exchanger = new PatExchanger('http://auth', 1000);

    await expect(exchanger.getSession(PAT)).rejects.toThrow(PatExchangeError);
    await expect(exchanger.getSession(PAT)).rejects.toThrow('Invalid token');
  });

  it('rejects a 200 response that carries no access token', async () => {
    fetchMock.mockResolvedValue(okResponse({ status: true, data: {} }));

    const exchanger = new PatExchanger('http://auth', 1000);

    await expect(exchanger.getSession(PAT)).rejects.toThrow(PatExchangeError);
  });

  it('does not cache a failed exchange', async () => {
    fetchMock
      .mockResolvedValueOnce(okResponse({ message: 'nope' }, 401))
      .mockResolvedValueOnce(okResponse(exchangeBody()));

    const exchanger = new PatExchanger('http://auth', 1000);

    await expect(exchanger.getSession(PAT)).rejects.toThrow();
    await expect(exchanger.getSession(PAT)).resolves.toMatchObject({
      accessToken: 'jwt-value',
    });
  });
});
