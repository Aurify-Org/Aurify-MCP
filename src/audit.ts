/**
 * One JSON line per tool call, on stdout so the container log pipeline picks it
 * up alongside every other service. Arguments are recorded by key only —
 * knowing that create_transaction was called with an amount is enough to audit,
 * and the values themselves are the user's financial data.
 */
export interface AuditEntry {
  tool: string;
  scope: string;
  readOnly: boolean;
  outcome: 'success' | 'denied' | 'error';
  durationMs: number;
  argKeys: string[];
  error?: string;
}

export function audit(entry: AuditEntry): void {
  console.log(
    JSON.stringify({
      level: 'info',
      service: 'aurify-mcp',
      event: 'tool_call',
      timestamp: new Date().toISOString(),
      ...entry,
    }),
  );
}
