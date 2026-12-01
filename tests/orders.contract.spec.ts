// The orders API contract. These tests pass on the starter and must keep passing.
import { allIds, getJson, getPage, resetOrders, startApi, type RunningApi } from './helpers';
import { ordersRepository } from '../server/orders/orders.repository';

let api: RunningApi;

beforeAll(async () => {
  api = await startApi();
});

afterAll(async () => {
  await api?.close();
});

beforeEach(async () => {
  await resetOrders(api);
});

describe('GET /api/orders', () => {
  it('returns the first page of 20, newest first, with the total', async () => {
    const { status, body } = await getJson(api, '/api/orders');

    expect(status).toBe(200);
    expect(body).toMatchObject({ page: 1, pageSize: 20, total: 200, totalPages: 10 });
    expect(body.orders).toHaveLength(20);
    expect(body.orders[0]).toEqual({
      id: 200,
      reference: 'PL-48300',
      channel: 'web',
      customerName: expect.any(String),
      itemCount: expect.any(Number),
      totalPence: expect.any(Number),
      status: 'new',
      createdAt: '2025-03-11T11:56:52.000Z',
    });
    const times = body.orders.map((order: { createdAt: string }) => Date.parse(order.createdAt));
    expect(times).toEqual([...times].sort((a, b) => b - a));
  });

  it('reports a total that matches the table', async () => {
    const page = await getPage(api, 1, 25);
    expect(page.total).toBe((await allIds(api)).length);
    expect(page.totalPages).toBe(8);
  });

  it('returns a short last page and an empty page past the end', async () => {
    expect((await getPage(api, 9, 24)).orders).toHaveLength(8);
    const past = await getPage(api, 11, 20);
    expect(past.orders).toEqual([]);
    expect(past.total).toBe(200);
  });

  it('filters by status and counts only the matching orders', async () => {
    const page = await getPage(api, 1, 100, 'new');
    expect(page.total).toBe((await allIds(api, 'new')).length);
    expect(page.orders.every((order) => order.status === 'new')).toBe(true);
  });

  it.each([
    ['page=0', /page/],
    ['page=two', /page/],
    ['pageSize=500', /pageSize/],
    ['pageSize=-5', /pageSize/],
    ['status=lost', /status/],
  ])('rejects %s with 400', async (query, message) => {
    const { status, body } = await getJson(api, `/api/orders?${query}`);
    expect(status).toBe(400);
    expect(body.error).toBe('invalid_query');
    expect(body.message).toMatch(message);
  });
});

describe('GET /api/orders/:reference', () => {
  it('returns one order', async () => {
    const { status, body } = await getJson(api, '/api/orders/FM-48101');
    expect(status).toBe(200);
    expect(body).toMatchObject({ id: 1, channel: 'marketplace', createdAt: '2025-03-11T07:00:00.000Z' });
  });

  it('returns 404 for an unknown reference', async () => {
    expect((await getJson(api, '/api/orders/FM-00000')).status).toBe(404);
  });
});

describe('marketplace import', () => {
  it('saves a whole batch in one transaction, stamped with the same time', async () => {
    const saved = await ordersRepository(api.pool).importBatch([
      { reference: 'FM-90001', customerName: 'Test One', itemCount: 1, totalPence: 1000 },
      { reference: 'FM-90002', customerName: 'Test Two', itemCount: 2, totalPence: 2000 },
      { reference: 'FM-90003', customerName: 'Test Three', itemCount: 3, totalPence: 3000 },
    ]);

    expect(new Set(saved.map((order) => order.createdAt)).size).toBe(1);
    expect((await getPage(api, 1, 3)).orders.map((order) => order.reference).sort()).toEqual(['FM-90001', 'FM-90002', 'FM-90003']);
  });
});
