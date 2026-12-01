import type { Pool } from '../db.js';
import { pageOffset, type ListQuery } from './pagination.js';
import type { Order, OrderPage } from './types.js';

type OrderRow = {
  id: number;
  reference: string;
  channel: Order['channel'];
  customer_name: string;
  item_count: number;
  total_pence: number;
  status: Order['status'];
  created_at: Date;
};

const COLUMNS = 'id, reference, channel, customer_name, item_count, total_pence, status, created_at';

function toOrder(row: OrderRow): Order {
  return {
    id: row.id,
    reference: row.reference,
    channel: row.channel,
    customerName: row.customer_name,
    itemCount: row.item_count,
    totalPence: row.total_pence,
    status: row.status,
    createdAt: row.created_at.toISOString(),
  };
}

export type NewOrder = Pick<Order, 'reference' | 'customerName' | 'itemCount' | 'totalPence'>;

export function ordersRepository(pool: Pool) {
  return {
    /** One page of orders, newest first, plus the total for the page count. */
    async list(query: ListQuery): Promise<OrderPage> {
      const where = query.status ? 'WHERE status = $1' : '';
      const filter = query.status ? [query.status] : [];
      const limitParam = `$${filter.length + 1}`;
      const offsetParam = `$${filter.length + 2}`;

      const [count, rows] = await Promise.all([
        pool.query<{ total: number }>(
          `SELECT COUNT(*)::int AS total FROM challenge_010.orders ${where}`,
          filter,
        ),
        pool.query<OrderRow>(
          `SELECT ${COLUMNS}
           FROM challenge_010.orders
           ${where}
           ORDER BY created_at DESC
           LIMIT ${limitParam} OFFSET ${offsetParam}`,
          [...filter, query.pageSize, pageOffset(query)],
        ),
      ]);

      const total = count.rows[0].total;
      return {
        orders: rows.rows.map(toOrder),
        page: query.page,
        pageSize: query.pageSize,
        total,
        totalPages: Math.ceil(total / query.pageSize),
      };
    },

    async findByReference(reference: string): Promise<Order | undefined> {
      const result = await pool.query<OrderRow>(
        `SELECT ${COLUMNS} FROM challenge_010.orders WHERE reference = $1`,
        [reference],
      );
      return result.rows[0] ? toOrder(result.rows[0]) : undefined;
    },

    /**
     * Saves a marketplace import in one transaction, so a failed batch leaves
     * nothing behind. created_at comes from the column default.
     */
    async importBatch(orders: NewOrder[]): Promise<Order[]> {
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        const saved: Order[] = [];
        for (const order of orders) {
          const result = await client.query<OrderRow>(
            `INSERT INTO challenge_010.orders (reference, channel, customer_name, item_count, total_pence)
             VALUES ($1, 'marketplace', $2, $3, $4)
             RETURNING ${COLUMNS}`,
            [order.reference, order.customerName, order.itemCount, order.totalPence],
          );
          saved.push(toOrder(result.rows[0]));
        }
        await client.query('COMMIT');
        return saved;
      } catch (error) {
        await client.query('ROLLBACK');
        throw error;
      } finally {
        client.release();
      }
    },
  };
}

export type OrdersRepository = ReturnType<typeof ordersRepository>;
