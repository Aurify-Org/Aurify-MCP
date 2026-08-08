import { walletTools } from './wallets.js';
import { transactionTools } from './transactions.js';
import { budgetTools } from './budgets.js';
import { analyticsTools } from './analytics.js';
import { investmentTools, profileTools, systemTools } from './misc.js';
import type { ToolDefinition } from './types.js';

const ALL_TOOLS: ToolDefinition<any>[] = [
  ...walletTools,
  ...transactionTools,
  ...budgetTools,
  ...analyticsTools,
  ...investmentTools,
  ...profileTools,
  ...systemTools,
];

/**
 * Destructive tools are filtered out rather than merely rejected at call time,
 * so an agent never sees them advertised when deletion is switched off.
 */
export function selectTools(allowDelete: boolean): ToolDefinition<any>[] {
  return allowDelete ? ALL_TOOLS : ALL_TOOLS.filter((t) => !t.destructive);
}

export type { ToolDefinition } from './types.js';
