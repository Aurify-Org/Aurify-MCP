import express from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { loadConfig } from './config.js';
import { PatExchanger } from './auth/pat-exchange.js';
import { BffClient } from './client/bff.js';
import { buildServer } from './server.js';

const config = loadConfig();
const exchanger = new PatExchanger(config.authBaseUrl, config.requestTimeoutMs);
const bff = new BffClient(config.bffBaseUrl, config.requestTimeoutMs);

const app = express();
app.use(express.json({ limit: '4mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: true, service: 'aurify-mcp' });
});

/**
 * Stateless Streamable HTTP: each request builds its own server and transport,
 * both closed when the response ends. Nothing is retained between calls, so a
 * token can never leak into another caller's session and the process can be
 * restarted or scaled without draining sessions.
 */
app.post('/mcp', async (req, res) => {
  const header = req.header('authorization');

  if (!header?.startsWith('Bearer ')) {
    res.status(401).json({
      jsonrpc: '2.0',
      error: {
        code: -32001,
        message:
          'Missing Authorization header. Provide an Aurify personal access token as "Bearer aur_pat_...".',
      },
      id: null,
    });
    return;
  }

  const pat = header.slice('Bearer '.length);
  const server = buildServer(config, exchanger, bff, pat);
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  res.on('close', () => {
    void transport.close();
    void server.close();
  });

  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (error) {
    console.error(
      JSON.stringify({
        level: 'error',
        service: 'aurify-mcp',
        event: 'request_failed',
        error: error instanceof Error ? error.message : String(error),
      }),
    );
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: { code: -32603, message: 'Internal server error' },
        id: null,
      });
    }
  }
});

//~ Stateless mode has no server-initiated stream and no session to delete.
const methodNotAllowed = (_req: express.Request, res: express.Response) => {
  res.status(405).json({
    jsonrpc: '2.0',
    error: { code: -32000, message: 'Method not allowed' },
    id: null,
  });
};
app.get('/mcp', methodNotAllowed);
app.delete('/mcp', methodNotAllowed);

app.listen(config.port, () => {
  console.log(
    JSON.stringify({
      level: 'info',
      service: 'aurify-mcp',
      event: 'started',
      port: config.port,
      bff: config.bffBaseUrl,
      allowDelete: config.allowDelete,
    }),
  );
});
