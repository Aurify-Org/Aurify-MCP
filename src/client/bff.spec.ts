import { jest } from '@jest/globals';
import { BffClient, BffError } from './bff.js';

function response(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as unknown as Response;
}

describe('BffClient', () => {
  let fetchMock: jest.Mock<typeof fetch>;
  let client: BffClient;

  beforeEach(() => {
    fetchMock = jest.fn<typeof fetch>();
    global.fetch = fetchMock as unknown as typeof fetch;
    client = new BffClient('http://bff', 1000);
  });

  it('unwraps the envelope and returns only data', async () => {
    fetchMock.mockResolvedValue(
      response({ status: true, statusCode: 200, message: 'ok', data: [1, 2] }),
    );

    await expect(
      client.call('jwt', { method: 'GET', path: '/wallets' }),
    ).resolves.toEqual([1, 2]);
  });

  it('sends the bearer token and JSON content type', async () => {
    fetchMock.mockResolvedValue(response({ status: true, data: null }));

    await client.call('jwt-abc', { method: 'GET', path: '/wallets' });

    const [, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer jwt-abc');
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('appends query parameters, skipping undefined and empty values', async () => {
    fetchMock.mockResolvedValue(response({ status: true, data: null }));

    await client.call('jwt', {
      method: 'GET',
      path: '/transactions',
      query: { page_size: 20, search: undefined, wallet_id: '', type: 'expense' },
    });

    const [url] = fetchMock.mock.calls[0] as [URL];
    expect(url.toString()).toBe(
      'http://bff/transactions?page_size=20&type=expense',
    );
  });

  it('serialises the body for writes and omits it otherwise', async () => {
    fetchMock.mockResolvedValue(response({ status: true, data: null }));

    await client.call('jwt', {
      method: 'POST',
      path: '/wallets',
      body: { name: 'BCA' },
    });
    expect((fetchMock.mock.calls[0][1] as RequestInit).body).toBe(
      '{"name":"BCA"}',
    );

    await client.call('jwt', { method: 'GET', path: '/wallets' });
    expect((fetchMock.mock.calls[1][1] as RequestInit).body).toBeUndefined();
  });

  it('throws with the service message on a non-2xx response', async () => {
    fetchMock.mockResolvedValue(
      response({ status: false, statusCode: 422, message: 'insufficient wallet balance' }, 422),
    );

    await expect(
      client.call('jwt', { method: 'POST', path: '/transactions', body: {} }),
    ).rejects.toThrow('insufficient wallet balance');
  });

  it('treats status:false as a failure even when the HTTP status is 200', async () => {
    fetchMock.mockResolvedValue(
      response({ status: false, statusCode: 400, message: 'bad request' }),
    );

    await expect(
      client.call('jwt', { method: 'GET', path: '/wallets' }),
    ).rejects.toThrow('bad request');
  });

  it('preserves the HTTP status on the error so 401 can be detected', async () => {
    fetchMock.mockResolvedValue(response({ message: 'unauthorized' }, 401));

    await expect(
      client.call('jwt', { method: 'GET', path: '/wallets' }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('falls back to a generic message when the body is not JSON', async () => {
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      json: async () => {
        throw new Error('not json');
      },
    } as unknown as Response);

    await expect(
      client.call('jwt', { method: 'GET', path: '/wallets' }),
    ).rejects.toThrow('Request failed with status 502');
  });

  it('returns null when a successful response carries no data', async () => {
    fetchMock.mockResolvedValue(response({ status: true, statusCode: 200, message: 'ok' }));

    await expect(
      client.call('jwt', { method: 'DELETE', path: '/cache/refresh' }),
    ).resolves.toBeNull();
  });

  it('is a BffError so callers can branch on the type', async () => {
    fetchMock.mockResolvedValue(response({ message: 'nope' }, 500));

    await expect(
      client.call('jwt', { method: 'GET', path: '/wallets' }),
    ).rejects.toBeInstanceOf(BffError);
  });
});
