import { Router } from 'express';
import type { Auth } from '../auth/auth.ts';
import { pageOptions, publicRecord, success } from '../shared/http.ts';
import { createOrder, Order, orderInput } from './service.ts';

export function orderRouter({ authenticated }: Auth) {
  const router = Router();
  router.use(authenticated);
  router.get('/', async (req, res) => {
    const filter = req.user.role === 'Admin' ? {} : { client: req.user.id };
    const orders = await Order.find(
      filter,
      null,
      pageOptions(req.query, res),
    ).lean();
    res.json(success(orders.map(publicRecord)));
  });
  router.post('/create', async (req, res) => {
    const order = await createOrder(req.user.id, orderInput.parse(req.body));
    res.json(success(order, 'Created successfully'));
  });
  return router;
}
