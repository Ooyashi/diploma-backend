import { Router } from 'express';

import { catalogueController as catalogueControllerObject } from '@controllers';
import { errorHandler } from '@utils';

const catalogueController = errorHandler(catalogueControllerObject);
const catalogueRouter = Router();

catalogueRouter.get('/products', catalogueController.getProducts);
catalogueRouter.post('/products', catalogueController.listOfProducts);

catalogueRouter.get('/pay', catalogueController.payOrder);

export default catalogueRouter;
