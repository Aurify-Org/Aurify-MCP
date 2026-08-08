import { z } from 'zod';
import type { ToolDefinition } from './types.js';

export const walletTools: ToolDefinition<any>[] = [
  {
    name: 'list_wallets',
    title: 'List wallets',
    description:
      "Lists the user's wallets with their balances and transaction counts. " +
      'A wallet whose wallet_type_nature is "liability" is a credit line ' +
      '(credit card, paylater): its balance is the credit still AVAILABLE to ' +
      'spend, not money owned, and it is excluded from net worth.',
    inputSchema: {},
    scope: 'wallet:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, { method: 'GET', path: '/wallets' }),
  },
  {
    name: 'get_wallet',
    title: 'Get wallet',
    description: 'Fetches a single wallet by id.',
    inputSchema: {
      wallet_id: z.string().describe('UUID of the wallet'),
    },
    scope: 'wallet:read',
    readOnly: true,
    handler: ({ wallet_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: `/wallets/${encodeURIComponent(wallet_id)}`,
      }),
  },
  {
    name: 'get_wallet_summary',
    title: 'Get wallet summary',
    description:
      'Totals across wallets. total_balance covers asset wallets only; ' +
      'total_credit_available is the combined remaining limit of credit lines ' +
      'and must not be added to it.',
    inputSchema: {},
    scope: 'wallet:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/wallets/summary',
      }),
  },
  {
    name: 'list_wallet_types',
    title: 'List wallet types',
    description:
      'Master list of wallet types (bank, e-wallet, physical, credit_card, ' +
      'others). Use this to find the wallet_type_id needed to create a wallet.',
    inputSchema: {},
    scope: 'wallet:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, { method: 'GET', path: '/wallet-types' }),
  },
  {
    name: 'create_wallet',
    title: 'Create wallet',
    description:
      'Creates a wallet. For an asset wallet, balance is the opening deposit. ' +
      'For a credit_card wallet type, balance is the credit limit and no ' +
      'opening transaction is recorded.',
    inputSchema: {
      wallet_type_id: z
        .string()
        .describe('UUID from list_wallet_types'),
      name: z.string().describe('Display name, e.g. "BCA Primary"'),
      number: z.string().describe('Account or card number'),
      balance: z
        .number()
        .describe('Opening deposit, or the credit limit for a credit card'),
    },
    scope: 'wallet:write',
    readOnly: false,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/wallets',
        body: args,
      }),
  },
  {
    name: 'update_wallet',
    title: 'Update wallet',
    description:
      'Renames a wallet or changes its type/number. balance is accepted only ' +
      'for credit lines, where it is the issuer-set limit; for asset wallets ' +
      'the balance is derived from transactions and is ignored here.',
    inputSchema: {
      wallet_id: z.string().describe('UUID of the wallet'),
      name: z.string().optional(),
      wallet_type_id: z.string().optional(),
      number: z.string().optional(),
      balance: z
        .number()
        .optional()
        .describe('Credit limit; liability wallets only'),
    },
    scope: 'wallet:write',
    readOnly: false,
    handler: ({ wallet_id, ...body }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'PUT',
        path: `/wallets/${encodeURIComponent(wallet_id)}`,
        body,
      }),
  },
  {
    name: 'delete_wallet',
    title: 'Delete wallet',
    description:
      'Permanently deletes a wallet. An asset wallet must have a zero balance.',
    inputSchema: {
      wallet_id: z.string().describe('UUID of the wallet'),
    },
    scope: 'wallet:write',
    readOnly: false,
    destructive: true,
    handler: ({ wallet_id }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'DELETE',
        path: `/wallets/${encodeURIComponent(wallet_id)}`,
      }),
  },
];
