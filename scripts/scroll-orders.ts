// Scrolls the orders list the way the back-office screen does: page 1, 2, 3 …
// until the API says there are no more, then reports what it saw.
// Usage (with the API running): npm run scroll [-- <pageSize> [status]]
import { config } from '../server/config.js';

const pageSize = Number(process.argv[2] ?? 20);
const status = process.argv[3];
const base = `http://127.0.0.1:${config.port}/api/orders`;

type Page = { orders: { id: number; reference: string; createdAt: string }[]; total: number; totalPages: number };

const seenOnPage = new Map<number, number[]>();
let total = 0;
let totalPages = 1;

for (let page = 1; page <= totalPages; page += 1) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) });
  if (status) params.set('status', status);
  const response = await fetch(`${base}?${params}`);
  if (!response.ok) {
    console.error(`GET ${base}?${params} → ${response.status} ${await response.text()}`);
    process.exit(1);
  }
  const body = (await response.json()) as Page;
  total = body.total;
  totalPages = body.totalPages;
  console.log(`page ${String(page).padStart(2)}: ${body.orders.map((order) => order.id).join(' ')}`);
  for (const order of body.orders) {
    seenOnPage.set(order.id, [...(seenOnPage.get(order.id) ?? []), page]);
  }
}

const rowsShown = [...seenOnPage.values()].reduce((sum, pages) => sum + pages.length, 0);
const repeated = [...seenOnPage.entries()].filter(([, pages]) => pages.length > 1);
console.log('');
console.log(`total reported by the API: ${total}`);
console.log(`rows shown while scrolling: ${rowsShown}`);
console.log(`different orders seen:      ${seenOnPage.size}`);
for (const [id, pages] of repeated) console.log(`  order ${id} appeared on pages ${pages.join(' and ')}`);
if (seenOnPage.size < total) console.log(`  ${total - seenOnPage.size} order(s) never appeared at all`);
if (repeated.length === 0 && seenOnPage.size === total) console.log('Every order appeared exactly once.');
