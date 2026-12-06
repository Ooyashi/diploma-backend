import { Router } from 'express';

import { carController as carControllerObject } from '@controllers';
import { errorHandler } from '@utils';

const carController = errorHandler(carControllerObject);
const carRouter = Router();

carRouter.post('/create', carController.createCar);

carRouter.get('/', carController.getCars);

export default carRouter;
