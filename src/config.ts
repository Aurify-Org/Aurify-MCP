/** Fixed category ids the transaction service reserves for fund transfers. */
export const CATEGORY_ID_FUND_TRANSFER_CASH_IN =
  '00000000-0000-0000-0000-000000000011';
export const CATEGORY_ID_FUND_TRANSFER_CASH_OUT =
  '00000000-0000-0000-0000-000000000012';

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function flag(name: string, fallback: boolean): boolean {
  const value = process.env[name];
  if (value === undefined) return fallback;
  return value === 'true' || value === '1';
}

export interface Config {
  port: number;
  bffBaseUrl: string;
  authBaseUrl: string;
  /**
   * Destructive tools are not registered at all when disabled, so an agent
   * cannot discover them, let alone call them.
   */
  allowDelete: boolean;
  requestTimeoutMs: number;
}

export function loadConfig(): Config {
  return {
    port: Number(process.env.PORT ?? 8080),
    bffBaseUrl: required('BFF_BASE_URL').replace(/\/$/, ''),
    authBaseUrl: required('AUTH_BASE_URL').replace(/\/$/, ''),
    allowDelete: flag('MCP_ALLOW_DELETE', false),
    requestTimeoutMs: Number(process.env.REQUEST_TIMEOUT_MS ?? 15000),
  };
}
