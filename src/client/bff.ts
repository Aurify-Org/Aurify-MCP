export class BffError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'BffError';
  }
}

interface Envelope<T> {
  status: boolean;
  statusCode: number;
  message: string;
  data?: T;
}

export interface BffRequest {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  query?: Record<string, string | number | undefined>;
  body?: unknown;
}

/**
 * Talks to the same REST surface the web app uses, so any action available in
 * the UI is reachable here and no service-specific logic is duplicated.
 */
export class BffClient {
  constructor(
    private readonly baseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  async call<T>(accessToken: string, request: BffRequest): Promise<T> {
    const url = new URL(this.baseUrl + request.path);
    for (const [key, value] of Object.entries(request.query ?? {})) {
      if (value !== undefined && value !== '') {
        url.searchParams.set(key, String(value));
      }
    }

    const response = await fetch(url, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const envelope = (await response
      .json()
      .catch(() => null)) as Envelope<T> | null;

    //~ The BFF signals failure both by status code and by `status: false`.
    if (!response.ok || envelope?.status === false) {
      throw new BffError(
        envelope?.message ?? `Request failed with status ${response.status}`,
        response.status,
      );
    }

    return (envelope?.data ?? null) as T;
  }
}
