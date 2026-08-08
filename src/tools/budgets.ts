import { z } from 'zod';
import type { ToolDefinition } from './types.js';

export const budgetTools: ToolDefinition<any>[] = [
  {
    name: 'list_budgets',
    title: 'List budgets',
    description:
      'Lists budgets with their spend so far. Period is a month, YYYY-MM.',
    inputSchema: {
      period: z
        .string()
        .optional()
        .describe('YYYY-MM; defaults to the current month'),
    },
    scope: 'budget:read',
    readOnly: true,
    handler: ({ period }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/budgets',
        query: { period },
      }),
  },
  {
    name: 'create_budget',
    title: 'Create budget',
    description:
      'Sets a monthly spending limit, either overall or for one category. ' +
      'Omit wallet_id to cover every wallet.',
    inputSchema: {
      scope: z
        .enum(['overall', 'category'])
        .describe('"category" requires category_id'),
      category_id: z.string().optional(),
      wallet_id: z.string().optional().describe('Omit to cover all wallets'),
      monthly_limit: z.number().positive(),
      period: z.string().describe('YYYY-MM'),
    },
    scope: 'budget:write',
    readOnly: false,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/budgets',
        body: args,
      }),
  },
  {
    name: 'update_budget',
    title: 'Update budget',
    description: 'Changes the monthly limit of an existing budget.',
    inputSchema: {
      budget_id: z.string().describe('UUID of the budget'),
      monthly_limit: z.number().positive(),
    },
    scope: 'budget:write',
    readOnly: false,
    handler: ({ budget_id, monthly_limit }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'PUT',
        path: `/budgets/${encodeURIComponent(budget_id)}`,
        body: { monthly_limit },
      }),
  },
  {
    name: 'reset_budget',
    title: 'Reset budget',
    description: 'Resets a budget\'s progress and streak for the period.',
    inputSchema: {
      budget_id: z.string().describe('UUID of the budget'),
    },
    scope: 'budget:write',
    readOnly: false,
    handler: ({ budget_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: `/budgets/${encodeURIComponent(budget_id)}/reset`,
      }),
  },
  {
    name: 'delete_budget',
    title: 'Delete budget',
    description: 'Permanently deletes a budget.',
    inputSchema: {
      budget_id: z.string().describe('UUID of the budget'),
    },
    scope: 'budget:write',
    readOnly: false,
    destructive: true,
    handler: ({ budget_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'DELETE',
        path: `/budgets/${encodeURIComponent(budget_id)}`,
      }),
  },
];
