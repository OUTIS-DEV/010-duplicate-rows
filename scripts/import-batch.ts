// Simulates one run of the Fieldmarket import: a batch of marketplace orders
// saved in a single transaction. Usage: npm run import [-- <how many>]
import { createPool } from '../server/db.js';
import { ordersRepository } from '../server/orders/orders.repository.js';

const size = Number(process.argv[2] ?? 6);
if (!Number.isInteger(size) || size < 1 || size > 50) {
  console.error('Usage: npm run import -- <1-50>');
  process.exit(2);
}

const pool = createPool();
try {
  const next = await pool.query<{ next: number }>(
    'SELECT COALESCE(MAX(id), 0)::int + 1 AS next FROM challenge_010.orders',
  );
  const first = next.rows[0].next;
  const saved = await ordersRepository(pool).importBatch(
    Array.from({ length: size }, (_, index) => ({
      reference: `FM-${48100 + first + index}`,
      customerName: `Fieldmarket shopper ${first + index}`,
      itemCount: 1 + (index % 4),
      totalPence: 1200 + index * 345,
    })),
  );
  console.log(`Imported ${saved.length} marketplace orders:`);
  for (const order of saved) console.log(`  #${order.id} ${order.reference} created_at=${order.createdAt}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
