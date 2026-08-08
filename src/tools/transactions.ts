import { z } from 'zod';
import {
  CATEGORY_ID_FUND_TRANSFER_CASH_IN,
  CATEGORY_ID_FUND_TRANSFER_CASH_OUT,
} from '../config.js';
import type { ToolDefinition } from './types.js';

export const transactionTools: ToolDefinition<any>[] = [
  {
    name: 'list_transactions',
    title: 'List transactions',
    description:
      'Lists transactions, newest first. All filters are optional; dates are ' +
      'ISO 8601 (YYYY-MM-DD).',
    inputSchema: {
      page_size: z.number().int().optional().describe('Default 20, -1 for all'),
      search: z.string().optional(),
      wallet_id: z.string().optional(),
      category_id: z.string().optional(),
      category_type: z
        .enum(['income', 'expense', 'fund_transfer'])
        .optional(),
      date_from: z.string().optional().describe('YYYY-MM-DD'),
      date_to: z.string().optional().describe('YYYY-MM-DD'),
      sort_by: z.string().optional(),
      sort_order: z.enum(['asc', 'desc']).optional(),
    },
    scope: 'transaction:read',
    readOnly: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/transactions',
        query: args,
      }),
  },
  {
    name: 'get_transaction',
    title: 'Get transaction',
    description: 'Fetches a single transaction by id, including attachments.',
    inputSchema: {
      transaction_id: z.string().describe('UUID of the transaction'),
    },
    scope: 'transaction:read',
    readOnly: true,
    handler: ({ transaction_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: `/transactions/${encodeURIComponent(transaction_id)}`,
      }),
  },
  {
    name: 'list_categories',
    title: 'List categories',
    description:
      'Master list of transaction categories. Use it to resolve the ' +
      'category_id needed to create a transaction.',
    inputSchema: {
      type: z
        .enum(['income', 'expense', 'fund_transfer'])
        .optional()
        .describe('Filter by category type'),
    },
    scope: 'transaction:read',
    readOnly: true,
    handler: ({ type }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/categories',
        query: { type },
      }),
  },
  {
    name: 'create_transaction',
    title: 'Create transaction',
    description:
      'Records an income or expense against a wallet and adjusts its balance. ' +
      'An expense is rejected if it exceeds the wallet balance — for a credit ' +
      'card that means exceeding the remaining limit. To move money between ' +
      'wallets or to pay a credit card bill, use create_fund_transfer instead.',
    inputSchema: {
      wallet_id: z.string().describe('UUID from list_wallets'),
      category_id: z.string().describe('UUID from list_categories'),
      amount: z.number().positive().describe('Positive amount in IDR'),
      transaction_date: z
        .string()
        .describe('ISO 8601 timestamp, e.g. 2026-08-08T10:00:00Z'),
      description: z.string().optional(),
    },
    scope: 'transaction:write',
    readOnly: false,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/transactions',
        body: args,
      }),
  },
  {
    name: 'create_fund_transfer',
    title: 'Transfer between wallets',
    description:
      'Moves money from one wallet to another. This is also how a credit card ' +
      'bill is paid: transfer from the bank wallet to the credit card wallet, ' +
      'which restores the card\'s available limit. Counts as a transfer, not ' +
      'as income or expense, so it does not distort reports.',
    inputSchema: {
      from_wallet_id: z.string().describe('Wallet the money leaves'),
      to_wallet_id: z
        .string()
        .describe('Wallet the money arrives in, or the card being paid'),
      amount: z.number().positive(),
      admin_fee: z.number().min(0).optional().describe('Defaults to 0'),
      transaction_date: z.string().describe('ISO 8601 timestamp'),
      description: z.string().optional(),
    },
    scope: 'transaction:write',
    readOnly: false,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/transactions/transfer',
        body: {
          ...args,
          admin_fee: args.admin_fee ?? 0,
          //~ The web UI resolves these by matching category names; the ids are
          //~ fixed constants, so resolve them here and keep them out of the
          //~ tool schema entirely.
          cash_out_category_id: CATEGORY_ID_FUND_TRANSFER_CASH_OUT,
          cash_in_category_id: CATEGORY_ID_FUND_TRANSFER_CASH_IN,
        },
      }),
  },
  {
    name: 'update_transaction',
    title: 'Update transaction',
    description:
      'Changes an existing transaction. Wallet balances are corrected ' +
      'automatically. Only the fields provided are changed.',
    inputSchema: {
      transaction_id: z.string().describe('UUID of the transaction'),
      wallet_id: z.string().optional(),
      category_id: z.string().optional(),
      amount: z.number().positive().optional(),
      transaction_date: z.string().optional(),
      description: z.string().optional(),
    },
    scope: 'transaction:write',
    readOnly: false,
    handler: ({ transaction_id, ...body }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'PUT',
        path: `/transactions/${encodeURIComponent(transaction_id)}`,
        body,
      }),
  },
  {
    name: 'delete_transaction',
    title: 'Delete transaction',
    description:
      'Permanently deletes a transaction and reverses its effect on the ' +
      'wallet balance.',
    inputSchema: {
      transaction_id: z.string().describe('UUID of the transaction'),
    },
    scope: 'transaction:write',
    readOnly: false,
    destructive: true,
    handler: ({ transaction_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'DELETE',
        path: `/transactions/${encodeURIComponent(transaction_id)}`,
      }),
  },
];
