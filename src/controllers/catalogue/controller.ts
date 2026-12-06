import { Request, Response } from 'express';

import { productService } from '@services';

const getProducts = async (_req: Request, res: Response) => {
  const parts = await productService.getParts();
  res.json(parts);
};

const listOfProducts = async (
  req: Request<{}, {}, { cart: string }>,
  res: Response,
) => {
  const cart: Record<string, number> = JSON.parse(req.body.cart);
  const products = await productService.getListOfProducts(cart);

  return res.json(products);
};

const payOrder = async (_req: Request, res: Response) =>
  res.json('Payment successful!');

export default {
  getProducts,
  listOfProducts,
  payOrder,
};
