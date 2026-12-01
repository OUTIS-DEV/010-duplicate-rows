import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createApp } from '../server/app.js';
import { createPool, type Pool } from '../server/db.js';
import { setupDatabase } from '../server/database/setup.js';
import type { OrderPage } from '../server/orders/types.js';

export type RunningApi = {
  baseUrl: string;
  pool: Pool;
  logs: string[];
  close: () => Promise<void>;
};

/** Starts the real API on a random local port against DATABASE_URL. */
export async function startApi(): Promise<RunningApi> {
  const pool = createPool();
  const logs: string[] = [];
  const server: Server = await new Promise((resolve) => {
    const listening = createApp({ pool, log: (line) => logs.push(line) }).listen(0, '127.0.0.1', () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${port}`,
    pool,
    logs,
    close: async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      await pool.end();
    },
  };
}

/** Restores the seeded orders so every test starts from the same data. */
export async function resetOrders(api: RunningApi): Promise<void> {
  await setupDatabase(api.pool);
}

export async function getJson(api: RunningApi, path: string): Promise<{ status: number; body: any }> {
  const response = await fetch(`${api.baseUrl}${path}`);
  return { status: response.status, body: await response.json() };
}

export async function getPage(
  api: RunningApi,
  page: number,
  pageSize: number,
  status?: string,
): Promise<OrderPage> {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) params.set('status', status);
  const { status: code, body } = await getJson(api, `/api/orders?${params}`);
  if (code !== 200) throw new Error(`GET /api/orders?${params} returned ${code}`);
  return body as OrderPage;
}

/** Walks page 1 … totalPages, exactly like the infinite scroll does. */
export async function scrollAll(api: RunningApi, pageSize: number, status?: string) {
  const first = await getPage(api, 1, pageSize, status);
  const pages = [first];
  for (let page = 2; page <= first.totalPages; page += 1) {
    pages.push(await getPage(api, page, pageSize, status));
  }
  const ids = pages.flatMap((page) => page.orders.map((order) => order.id));
  return { total: first.total, totalPages: first.totalPages, pages, ids };
}

/** Every id in the table (or with one status), straight from the database. */
export async function allIds(api: RunningApi, status?: string): Promise<number[]> {
  const result = status
    ? await api.pool.query<{ id: number }>('SELECT id FROM challenge_010.orders WHERE status = $1 ORDER BY id', [status])
    : await api.pool.query<{ id: number }>('SELECT id FROM challenge_010.orders ORDER BY id');
  return result.rows.map((row) => row.id);
}

/** Ids that appear more than once in a list, in ascending order. */
export function repeatedIds(ids: number[]): number[] {
  const counts = new Map<number, number>();
  for (const id of ids) counts.set(id, (counts.get(id) ?? 0) + 1);
  return [...counts].filter(([, count]) => count > 1).map(([id]) => id).sort((a, b) => a - b);
}
