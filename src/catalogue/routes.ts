import { Router } from 'express';
import type { Auth } from '../auth/auth.ts';
import {
  ApiError,
  pageOptions,
  publicRecord,
  success,
} from '../shared/http.ts';
import {
  carInput,
  partInput,
  partQuery,
  readCart,
  vinSearch,
} from './input.ts';
import {
  cartProducts,
  createCar,
  createPart,
  findCarByVin,
  listCars,
  listParts,
  searchByVin,
} from './service.ts';

export function catalogueRouter({ authenticated, admin }: Auth) {
  const router = Router();
  router.get('/car', async (req, res) => {
    res.json(success(await listCars(pageOptions(req.query, res))));
  });
  router.post('/car/search', async (req, res) => {
    const { vinCode } = vinSearch.parse(req.body);
    const car = await findCarByVin(vinCode);
    if (!car) throw new ApiError(404, 'Car not found');
    res.json(success(publicRecord(car)));
  });
  router.post('/car/create', authenticated, admin, async (req, res) => {
    res.json(
      success(
        await createCar(carInput.parse(req.body)),
        'Created successfully',
      ),
    );
  });
  router.post('/part/create', authenticated, admin, async (req, res) => {
    res.json(
      success(
        await createPart(partInput.parse(req.body)),
        'Created successfully',
      ),
    );
  });
  router.get('/part', async (req, res) => {
    const parts = await listParts(
      partQuery.parse(req.query),
      pageOptions(req.query, res),
    );
    res.json(success(parts));
  });
  router.get('/catalogue/products', async (req, res) => {
    res.json(
      await listParts(partQuery.parse(req.query), pageOptions(req.query, res)),
    );
  });
  router.post('/part/search', async (req, res) => {
    const { vinCode } = vinSearch.parse(req.body);
    res.json(await searchByVin(vinCode, pageOptions(req.query, res)));
  });
  router.post('/catalogue/products', async (req, res) => {
    res.json(await cartProducts(readCart(req.body)));
  });
  router.get('/catalogue/pay', () => {
    throw new ApiError(501, 'Payment is not configured');
  });
  return router;
}
