import { Router } from 'express';

import { shipmentController as shipmentControllerObject } from '@controllers';
import { errorHandler } from '@utils';

const shipmentController = errorHandler(shipmentControllerObject);
const shipmentRouter = Router();

shipmentRouter.post('/create', shipmentController.createShipment);

shipmentRouter.get('/', shipmentController.getShipments);

export default shipmentRouter;
