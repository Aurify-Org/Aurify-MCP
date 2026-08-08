import { createHash } from 'node:crypto';

export interface Session {
  accessToken: string;
  scopes: string[];
  expiresAt: number;
}

/**
 * Renew this far before the token actually expires, so a request that is
 * already in flight cannot arrive at the BFF with an expired token.
 */
const RENEW_MARGIN_MS = 30_000;

export class PatExchangeError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'PatExchangeError';
  }
}

/**
 * Trades personal access tokens for the short-lived JWTs the BFF accepts.
 *
 * Tokens are cached per PAT until shortly before they expire: a single agent
 * turn can fire a dozen tool calls, and each one would otherwise cost a round
 * trip to the auth service.
 */
export class PatExchanger {
  private readonly sessions = new Map<string, Session>();
  private readonly inFlight = new Map<string, Promise<Session>>();

  constructor(
    private readonly authBaseUrl: string,
    private readonly timeoutMs: number,
  ) {}

  /** Keys the cache by digest so raw tokens are never held as map keys. */
  private static key(pat: string): string {
    return createHash('sha256').update(pat).digest('hex');
  }

  async getSession(pat: string): Promise<Session> {
    const key = PatExchanger.key(pat);

    const cached = this.sessions.get(key);
    if (cached && cached.expiresAt - RENEW_MARGIN_MS > Date.now()) {
      return cached;
    }

    //~ Collapse concurrent misses so a burst of parallel tool calls triggers
    //~ one exchange rather than one per call.
    const pending = this.inFlight.get(key);
    if (pending) return pending;

    const promise = this.exchange(pat)
      .then((session) => {
        this.sessions.set(key, session);
        return session;
      })
      .finally(() => {
        this.inFlight.delete(key);
      });

    this.inFlight.set(key, promise);
    return promise;
  }

  /** Drops a cached session, e.g. after the BFF rejects its token. */
  invalidate(pat: string): void {
    this.sessions.delete(PatExchanger.key(pat));
  }

  private async exchange(pat: string): Promise<Session> {
    const response = await fetch(`${this.authBaseUrl}/auth/pat/exchange`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${pat}` },
      signal: AbortSignal.timeout(this.timeoutMs),
    });

    const body = (await response.json().catch(() => null)) as {
      message?: string;
      data?: { accessToken?: string; expiresIn?: number; scopes?: string[] };
    } | null;

    if (!response.ok || !body?.data?.accessToken) {
      throw new PatExchangeError(
        body?.message ?? 'Failed to exchange personal access token',
        response.status === 200 ? 502 : response.status,
      );
    }

    const { accessToken, expiresIn = 300, scopes = [] } = body.data;

    return {
      accessToken,
      scopes,
      expiresAt: Date.now() + expiresIn * 1000,
    };
  }
}
