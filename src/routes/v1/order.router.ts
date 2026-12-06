import { Router } from 'express';

import { orderController as orderControllerObject } from '@controllers';
import { errorHandler } from '@utils';

const orderController = errorHandler(orderControllerObject);
const orderRouter = Router();

orderRouter.post('/create', orderController.createOrder);

orderRouter.get('/', orderController.getOrders);

export default orderRouter;
