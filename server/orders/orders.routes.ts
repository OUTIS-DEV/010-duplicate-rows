import { Router } from 'express';
import type { Logger } from '../logger.js';
import type { OrdersRepository } from './orders.repository.js';
import { InvalidQueryError, parseListQuery } from './pagination.js';

export function ordersRoutes({ orders, log }: { orders: OrdersRepository; log: Logger }) {
  const router = Router();

  router.get('/', async (req, res, next) => {
    try {
      const query = parseListQuery(req.query);
      const page = await orders.list(query);
      const ids = page.orders.map((order) => order.id);
      log(
        `[orders] page=${query.page} pageSize=${query.pageSize} status=${query.status ?? 'all'}`
        + ` → ${ids.length} rows of ${page.total} ids=${ids.join(',')}`,
      );
      res.json(page);
    } catch (error) {
      if (error instanceof InvalidQueryError) {
        res.status(400).json({ error: 'invalid_query', message: error.message });
        return;
      }
      next(error);
    }
  });

  router.get('/:reference', async (req, res, next) => {
    try {
      const order = await orders.findByReference(req.params.reference);
      if (!order) {
        res.status(404).json({ error: 'not_found', message: `No order ${req.params.reference}` });
        return;
      }
      res.json(order);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
