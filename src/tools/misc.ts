import { z } from 'zod';
import type { ToolDefinition } from './types.js';

export const investmentTools: ToolDefinition<any>[] = [
  {
    name: 'list_investments',
    title: 'List investments',
    description: "Lists the user's open investment positions.",
    inputSchema: {},
    scope: 'investment:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, { method: 'GET', path: '/investments' }),
  },
  {
    name: 'get_investment_summary',
    title: 'Get investment summary',
    description: 'Total invested, current value and unrealised gain.',
    inputSchema: {},
    scope: 'investment:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/investments/summary',
      }),
  },
  {
    name: 'list_asset_codes',
    title: 'List asset codes',
    description:
      'Tradeable asset codes with their current valuations. Use it to find ' +
      'the code needed to record an investment.',
    inputSchema: {},
    scope: 'investment:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'GET',
        path: '/investments/asset-codes',
      }),
  },
  {
    name: 'create_investment',
    title: 'Record an investment purchase',
    description:
      'Records a buy and deducts the amount from the funding wallet.',
    inputSchema: {
      code: z.string().describe('Asset code from list_asset_codes'),
      quantity: z.number().positive(),
      amount: z.number().positive().describe('Total paid, in IDR'),
      initial_valuation: z.number().optional(),
      date: z.string().describe('ISO 8601 timestamp'),
      wallet_id: z.string().describe('Wallet the money comes from'),
      description: z.string().optional(),
    },
    scope: 'investment:write',
    readOnly: false,
    handler: ({ wallet_id, ...rest }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/investments',
        body: { ...rest, wallet_id },
      }),
  },
  {
    name: 'sell_investment',
    title: 'Record an investment sale',
    description:
      'Records a sale, closing positions FIFO and crediting the wallet.',
    inputSchema: {
      asset_code: z.string(),
      quantity: z.number().positive(),
      amount: z.number().positive().describe('Total received, in IDR'),
      date: z.string().describe('ISO 8601 timestamp'),
      wallet_id: z.string().describe('Wallet the proceeds go to'),
      description: z.string().optional(),
    },
    scope: 'investment:write',
    readOnly: false,
    destructive: true,
    handler: (args, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'POST',
        path: '/investments/sell',
        body: args,
      }),
  },
];

export const profileTools: ToolDefinition<any>[] = [
  {
    name: 'get_profile',
    title: 'Get profile',
    description: "The user's display name and photo.",
    inputSchema: {},
    scope: 'profile:read',
    readOnly: true,
    handler: (_args, { bff, session }) =>
      bff.call(session.accessToken, { method: 'GET', path: '/profile' }),
  },
  {
    name: 'update_profile',
    title: 'Update profile',
    description: "Changes the user's display name.",
    inputSchema: {
      fullname: z.string().min(1),
    },
    scope: 'profile:write',
    readOnly: false,
    handler: ({ fullname }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'PUT',
        path: '/profile',
        body: { fullname },
      }),
  },
];

export const systemTools: ToolDefinition<any>[] = [
  {
    name: 'refresh_cache',
    title: 'Refresh cached data',
    description:
      'Clears the read cache for a service. Call this when a read still shows ' +
      'stale figures right after a write.',
    inputSchema: {
      service: z.enum(['dashboard', 'wallet', 'transaction', 'investment']),
    },
    scope: 'wallet:read',
    readOnly: false,
    handler: ({ service }, { bff, session }) =>
      bff.call(session.accessToken, {
        method: 'DELETE',
        path: '/cache/refresh',
        query: { service },
      }),
  },
];
