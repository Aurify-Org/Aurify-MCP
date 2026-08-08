import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { PatExchanger } from './auth/pat-exchange.js';
import { BffClient, BffError } from './client/bff.js';
import { selectTools } from './tools/index.js';
import { audit } from './audit.js';
import type { Config } from './config.js';

export class ScopeDeniedError extends Error {
  constructor(tool: string, scope: string) {
    super(
      `This token is not allowed to call ${tool}: the "${scope}" scope is missing.`,
    );
    this.name = 'ScopeDeniedError';
  }
}

/**
 * Builds an MCP server bound to one personal access token.
 *
 * A server is created per session rather than shared, because every tool acts
 * as the user behind that token: sharing one instance would risk serving a
 * request with someone else's credentials.
 */
export function buildServer(
  config: Config,
  exchanger: PatExchanger,
  bff: BffClient,
  pat: string,
): McpServer {
  const server = new McpServer(
    { name: 'aurify', version: '1.0.0' },
    {
      instructions:
        'Aurify is a personal finance app. Balances are in Indonesian rupiah ' +
        '(IDR). A wallet with wallet_type_nature "liability" is a credit line: ' +
        'its balance is the credit still available, so spending lowers it and ' +
        'paying the bill (a fund transfer into it) raises it. Never add ' +
        'available credit to net worth. Resolve ids with the list_* tools ' +
        'before calling a tool that writes.',
    },
  );

  for (const tool of selectTools(config.allowDelete)) {
    server.registerTool(
      tool.name,
      {
        title: tool.title,
        description: tool.description,
        inputSchema: tool.inputSchema,
        annotations: {
          readOnlyHint: tool.readOnly,
          destructiveHint: tool.destructive ?? false,
          //~ Every write here creates or changes a distinct record, so a repeat
          //~ call is a second transaction, not a no-op.
          idempotentHint: tool.readOnly,
          openWorldHint: true,
        },
      },
      async (args: Record<string, unknown>) => {
        const startedAt = Date.now();
        const argKeys = Object.keys(args ?? {});

        try {
          const session = await exchanger.getSession(pat);

          if (!session.scopes.includes(tool.scope)) {
            throw new ScopeDeniedError(tool.name, tool.scope);
          }

          const result = await tool.handler(args ?? {}, { bff, session });

          audit({
            tool: tool.name,
            scope: tool.scope,
            readOnly: tool.readOnly,
            outcome: 'success',
            durationMs: Date.now() - startedAt,
            argKeys,
          });

          return {
            content: [
              { type: 'text' as const, text: JSON.stringify(result, null, 2) },
            ],
          };
        } catch (error) {
          //~ A rejected token may simply have expired between exchange and use;
          //~ drop it so the next call re-exchanges instead of failing again.
          if (error instanceof BffError && error.status === 401) {
            exchanger.invalidate(pat);
          }

          const message =
            error instanceof Error ? error.message : String(error);

          audit({
            tool: tool.name,
            scope: tool.scope,
            readOnly: tool.readOnly,
            outcome: error instanceof ScopeDeniedError ? 'denied' : 'error',
            durationMs: Date.now() - startedAt,
            argKeys,
            error: message,
          });

          return {
            isError: true,
            content: [{ type: 'text' as const, text: message }],
          };
        }
      },
    );
  }

  return server;
}
