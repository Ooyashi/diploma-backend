import { model, Schema } from 'mongoose';
import mongoose_paginate from 'mongoose-paginate-v2';

import { IPartDocument, IPartModel } from '@interfaces';

import { toJSONOptions, toObjectOptions } from './serialization';

export const partSchema = new Schema<IPartDocument, IPartModel>(
  {
    partName: { type: String, required: true },
    partBrand: { type: String, required: true },
    partPrice: { type: Number, required: true },
    partDescription: { type: String, required: true },
    partQuantity: { type: Number, required: true },
    partForCar: { type: Schema.Types.ObjectId, ref: 'Car', required: true },
  },
  { versionKey: false },
);

partSchema.set('toJSON', toJSONOptions);
partSchema.set('toObject', toObjectOptions);

partSchema.plugin(mongoose_paginate);

const partModel = model('Part', partSchema);
export default partModel;
