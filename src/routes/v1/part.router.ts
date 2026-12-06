import { Router } from 'express';

import { partController as partControllerObject } from '@controllers';
import { errorHandler } from '@utils';

const partController = errorHandler(partControllerObject);
const partRouter = Router();

partRouter.post('/create', partController.createPart);

partRouter.get('/', partController.getParts);

partRouter.post('/search', partController.getPartsByVinCode);

export default partRouter;
