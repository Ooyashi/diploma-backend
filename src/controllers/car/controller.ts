import { Request, Response } from 'express';

import { responseMessages } from '@constants';
import { ICar } from '@interfaces';
import {
  IServerResponse,
  IServerResponseWithData,
  successResponseHandler,
} from '@responses';
import { carService } from '@services';
import { validate } from '@utils';
import { createCarSchema } from '@validation';

const getCars = async (
  _req: Request,
  res: Response<IServerResponseWithData<ICar[]>>,
) => {
  const cars = await carService.getCars();
  res.json(successResponseHandler.getSuccessResponseWithData(cars));
};

const createCar = async (
  req: Request<{}, {}, ICar>,
  res: Response<IServerResponse>,
) => {
  validate(createCarSchema, req.body);
  await carService.createCar(req.body);

  res.json(
    successResponseHandler.getSuccessResponse(
      responseMessages.createdSuccessfully,
    ),
  );
};

export default {
  getCars,
  createCar,
};
