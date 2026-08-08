import { z } from 'zod';
import type { ToolDefinition } from './types.js';

/**
 * The analytics endpoints take a nested dateOption object. Flattened here into
 * plain arguments so the model does not have to construct nested JSON.
 */
const dateArgs = {
  year: z.number().int().optional(),
  month: z.number().int().min(1).max(12).optional(),
  day: z.number().int().min(1).max(31).optional(),
  date: z.string().optional().describe('Exact day, YYYY-MM-DD'),
  range_start: z.string().optional().describe('YYYY-MM-DD'),
  range_end: z.string().optional().describe('YYYY-MM-DD'),
};

function buildDateOption(args: Record<string, unknown>) {
  const range =
    args.range_start && args.range_end
      ? { start: args.range_start, end: args.range_end }
      : undefined;

  return {
    date: args.date,
    year: args.year,
    month: args.month,
    day: args.day,
    range,
  };
}

export const analyticsTools: ToolDefinition<any>[] = [
  {
    name: 'get_financial_summary',
    title: 'Get financial summary',
    description:
      'Income, expense, profit and balance for a period, with month-on-month ' +
      'growth and savings rate.',
    inputSchema: {
      wallet_id: z.string().optional(),
      range_start: z.string().optional().describe('YYYY-MM-DD'),
      range_end: z.string().optional().describe('YYYY-MM-DD'),
    },
    scope: 'analytics:read',
    readOnly: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/dashboard/financial-summary',
        body: {
          walletID: args.wallet_id,
          range:
            args.range_start && args.range_end
              ? { start: args.range_start, end: args.range_end }
              : undefined,
        },
      }),
  },
  {
    name: 'get_balance_history',
    title: 'Get balance history',
    description: 'Balance over time, aggregated daily, weekly or monthly.',
    inputSchema: {
      aggregation: z.enum(['daily', 'weekly', 'monthly']),
      wallet_id: z.string().optional(),
      range_start: z.string().optional().describe('YYYY-MM-DD'),
      range_end: z.string().optional().describe('YYYY-MM-DD'),
    },
    scope: 'analytics:read',
    readOnly: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/dashboard/balance',
        body: {
          walletID: args.wallet_id,
          aggregation: args.aggregation,
          range:
            args.range_start && args.range_end
              ? { start: args.range_start, end: args.range_end }
              : undefined,
        },
      }),
  },
  {
    name: 'get_net_worth',
    title: 'Get net worth composition',
    description:
      'Net worth broken down into wallets and investments. Credit lines are ' +
      'excluded: their available limit is borrowing capacity, not wealth.',
    inputSchema: {},
    scope: 'analytics:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/dashboard/net-worth',
        body: {},
      }),
  },
  {
    name: 'get_transaction_analytics',
    title: 'Get transaction analytics',
    description: 'Aggregated transaction figures for a period.',
    inputSchema: {
      wallet_id: z.string().optional(),
      ...dateArgs,
    },
    scope: 'analytics:read',
    readOnly: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/dashboard/transactions',
        body: {
          walletID: args.wallet_id,
          dateOption: buildDateOption(args),
        },
      }),
  },
  {
    name: 'get_category_transactions',
    title: 'Get transactions for a category',
    description: 'Spending within one category over a period.',
    inputSchema: {
      category_id: z.string().describe('UUID from list_categories'),
      wallet_id: z.string().optional(),
      ...dateArgs,
    },
    scope: 'analytics:read',
    readOnly: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/dashboard/category-transactions',
        body: {
          walletID: args.wallet_id,
          categoryID: args.category_id,
          dateOption: buildDateOption(args),
        },
      }),
  },
];
