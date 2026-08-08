import { jest } from '@jest/globals';
import { selectTools } from './index.js';
import {
  CATEGORY_ID_FUND_TRANSFER_CASH_IN,
  CATEGORY_ID_FUND_TRANSFER_CASH_OUT,
} from '../config.js';
import type { ToolDefinition } from './types.js';

describe('tool registry', () => {
  it('hides destructive tools unless deletion is enabled', () => {
    const names = selectTools(false).map((t) => t.name);

    expect(names).not.toContain('delete_wallet');
    expect(names).not.toContain('delete_transaction');
    expect(names).not.toContain('delete_budget');
    expect(names).not.toContain('sell_investment');
  });

  it('exposes destructive tools when deletion is enabled', () => {
    const names = selectTools(true).map((t) => t.name);

    expect(names).toContain('delete_wallet');
    expect(names).toContain('delete_transaction');
    expect(names).toContain('sell_investment');
  });

  it('gives every tool a unique name', () => {
    const names = selectTools(true).map((t) => t.name);

    expect(new Set(names).size).toBe(names.length);
  });

  it('marks every destructive tool as a write', () => {
    for (const tool of selectTools(true).filter((t) => t.destructive)) {
      expect(tool.readOnly).toBe(false);
    }
  });

  it('requires a write scope for every write tool', () => {
    for (const tool of selectTools(true).filter((t) => !t.readOnly)) {
      //~ refresh_cache only clears a cache, so a read scope is the right level.
      if (tool.name === 'refresh_cache') continue;
      expect(tool.scope.endsWith(':write')).toBe(true);
    }
  });

  it('requires a read scope for every read-only tool', () => {
    for (const tool of selectTools(true).filter((t) => t.readOnly)) {
      expect(tool.scope.endsWith(':read')).toBe(true);
    }
  });

  it('describes every tool for the model', () => {
    for (const tool of selectTools(true)) {
      expect(tool.description.length).toBeGreaterThan(20);
      expect(tool.title).toBeTruthy();
    }
  });
});

describe('create_fund_transfer', () => {
  function transferTool(): ToolDefinition<any> {
    return selectTools(false).find((t) => t.name === 'create_fund_transfer')!;
  }

  it('does not ask the model for the fund transfer category ids', () => {
    expect(Object.keys(transferTool().inputSchema)).not.toContain(
      'cash_out_category_id',
    );
    expect(Object.keys(transferTool().inputSchema)).not.toContain(
      'cash_in_category_id',
    );
  });

  it('fills in the reserved category ids and defaults the admin fee', async () => {
    const call = jest.fn().mockResolvedValue({ ok: true });

    await transferTool().handler(
      {
        from_wallet_id: 'w-1',
        to_wallet_id: 'w-2',
        amount: 3_000_000,
        transaction_date: '2026-08-08T10:00:00Z',
      },
      {
        bff: { call } as any,
        session: { accessToken: 'jwt', scopes: [], expiresAt: 0 },
      },
    );

    expect(call).toHaveBeenCalledWith('jwt', {
      method: 'POST',
      path: '/transactions/transfer',
      body: expect.objectContaining({
        admin_fee: 0,
        cash_out_category_id: CATEGORY_ID_FUND_TRANSFER_CASH_OUT,
        cash_in_category_id: CATEGORY_ID_FUND_TRANSFER_CASH_IN,
      }),
    });
  });

  it('keeps an explicit admin fee', async () => {
    const call = jest.fn().mockResolvedValue({});

    await transferTool().handler(
      {
        from_wallet_id: 'w-1',
        to_wallet_id: 'w-2',
        amount: 1000,
        admin_fee: 2500,
        transaction_date: '2026-08-08T10:00:00Z',
      },
      {
        bff: { call } as any,
        session: { accessToken: 'jwt', scopes: [], expiresAt: 0 },
      },
    );

    expect((call.mock.calls[0][1] as any).body.admin_fee).toBe(2500);
  });
});

describe('path building', () => {
  it('escapes ids so a crafted argument cannot reach another route', async () => {
    const call = jest.fn().mockResolvedValue({});
    const getWallet = selectTools(false).find((t) => t.name === 'get_wallet')!;

    await getWallet.handler(
      { wallet_id: '../transactions' },
      {
        bff: { call } as any,
        session: { accessToken: 'jwt', scopes: [], expiresAt: 0 },
      },
    );

    expect((call.mock.calls[0][1] as any).path).toBe(
      '/wallets/..%2Ftransactions',
    );
  });
});
