import { Request, Response } from 'express';

import { responseMessages } from '@constants';
import { IOrder } from '@interfaces';
import {
  IServerResponse,
  IServerResponseWithData,
  successResponseHandler,
} from '@responses';
import { orderService } from '@services';
import { validate } from '@utils';
import { createOrderSchema } from '@validation';

const getOrders = async (
  _req: Request,
  res: Response<IServerResponseWithData<IOrder[]>>,
) => {
  const orders = await orderService.getOrders();
  res.json(successResponseHandler.getSuccessResponseWithData(orders));
};

const createOrder = async (
  req: Request<{}, {}, IOrder>,
  res: Response<IServerResponse>,
) => {
  validate(createOrderSchema, req.body);
  await orderService.createOrder(req.body);

  res.json(
    successResponseHandler.getSuccessResponse(
      responseMessages.createdSuccessfully,
    ),
  );
};

export default {
  getOrders,
  createOrder,
};
