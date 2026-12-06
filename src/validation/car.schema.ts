import { number, object, string } from 'joi';

import { ICar } from '@interfaces';

export const createCarSchema = object<ICar>({
  carBrand: string().required(),
  carModel: string().required(),
  carModelYear: number().required(),
  carVinCode: string().required(),
});
