import { model, Schema } from 'mongoose';
import mongoose_paginate from 'mongoose-paginate-v2';

import { ICarDocument, ICarModel } from '@interfaces';

import { toJSONOptions, toObjectOptions } from './serialization';

export const carSchema = new Schema<ICarDocument, ICarModel>(
  {
    carBrand: { type: String, required: true },
    carModel: { type: String, required: true },
    carModelYear: { type: Number, required: true },
    carVinCode: { type: String, required: true },
  },
  { versionKey: false },
);

carSchema.set('toJSON', toJSONOptions);
carSchema.set('toObject', toObjectOptions);

carSchema.plugin(mongoose_paginate);

const carModel = model('Car', carSchema);
export default carModel;
