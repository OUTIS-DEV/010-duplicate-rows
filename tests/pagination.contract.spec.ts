// Scrolling contract: walking page 1 … totalPages must show every order exactly once.
// These tests fail on the starter until the bug is fixed.
import { allIds, repeatedIds, resetOrders, scrollAll, startApi, type RunningApi } from './helpers';

let api: RunningApi;

beforeAll(async () => {
  api = await startApi();
  await resetOrders(api);
});

afterAll(async () => {
  await api?.close();
});

describe('scrolling through every page', () => {
  it.each([20, 25, 7])('shows each of the 200 orders exactly once with pageSize=%i', async (pageSize) => {
    const { total, ids } = await scrollAll(api, pageSize);

    expect(total).toBe(200);
    expect(repeatedIds(ids), 'orders shown on more than one page').toEqual([]);
    expect([...ids].sort((a, b) => a - b)).toEqual(await allIds(api));
  });

  it.each(['new', 'packed', 'despatched'])('shows each %s order exactly once', async (status) => {
    const { total, ids } = await scrollAll(api, 10, status);

    expect(repeatedIds(ids), 'orders shown on more than one page').toEqual([]);
    expect(ids).toHaveLength(total);
    expect([...ids].sort((a, b) => a - b)).toEqual(await allIds(api, status));
  });

  it('keeps the whole list newest first across page boundaries', async () => {
    const { pages } = await scrollAll(api, 20);
    const times = pages.flatMap((page) => page.orders.map((order) => Date.parse(order.createdAt)));

    expect(times).toEqual([...times].sort((a, b) => b - a));
  });
});
