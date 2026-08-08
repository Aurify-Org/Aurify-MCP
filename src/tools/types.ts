import type { ZodRawShape } from 'zod';
import type { BffClient } from '../client/bff.js';
import type { Session } from '../auth/pat-exchange.js';

export type Scope =
  | 'wallet:read'
  | 'wallet:write'
  | 'transaction:read'
  | 'transaction:write'
  | 'budget:read'
  | 'budget:write'
  | 'investment:read'
  | 'investment:write'
  | 'analytics:read'
  | 'profile:read'
  | 'profile:write';

/** Everything a tool needs to reach Aurify on behalf of the calling user. */
export interface ToolContext {
  bff: BffClient;
  session: Session;
}

export interface ToolDefinition<Args = Record<string, unknown>> {
  name: string;
  title: string;
  description: string;
  inputSchema: ZodRawShape;
  /** The caller's PAT must carry this scope, checked before any network call. */
  scope: Scope;
  readOnly: boolean;
  /**
   * Irreversible from the user's point of view. Registered only when
   * MCP_ALLOW_DELETE is on, and always annotated so the client can confirm.
   */
  destructive?: boolean;
  handler: (args: Args, ctx: ToolContext) => Promise<unknown>;
}
