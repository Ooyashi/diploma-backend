import { array, number, object, string } from 'joi';

import { IOrder } from '@interfaces';

export const createOrderSchema = object<IOrder>({
  parts: array().required().items(string()),
  quantity: number().required().min(0),
  sum: number().required().min(1),
});
