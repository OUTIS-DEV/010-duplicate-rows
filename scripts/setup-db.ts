import { createPool } from '../server/db.js';
import { setupDatabase } from '../server/database/setup.js';

const pool = createPool();
try {
  await setupDatabase(pool);
  const summary = await pool.query<{ status: string; orders: number }>(
    `SELECT status, COUNT(*)::int AS orders FROM challenge_010.orders GROUP BY status ORDER BY status`,
  );
  const total = summary.rows.reduce((sum, row) => sum + row.orders, 0);
  console.log(`Orders ready in challenge_010: ${total} orders from the morning of 11 March 2025.`);
  for (const row of summary.rows) console.log(`  ${row.status.padEnd(11)} ${row.orders}`);
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
