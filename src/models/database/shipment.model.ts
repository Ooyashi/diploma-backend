import { model, Schema } from 'mongoose';
import mongoose_paginate from 'mongoose-paginate-v2';

import { IShipmentDocument, IShipmentModel } from '@interfaces';

import { toJSONOptions, toObjectOptions } from './serialization';

export const shipmentSchema = new Schema<IShipmentDocument, IShipmentModel>(
  {
    id: { type: String, required: true },
    part: { type: Schema.Types.ObjectId, ref: 'Part', required: true },
    shipmentDate: { type: Date, default: Date.now(), required: true },
    shipmentPartName: { type: String, required: true },
    shipmentPartBrand: { type: String, required: true },
    shipmentQuantity: { type: Number, required: true },
  },
  { versionKey: false },
);

shipmentSchema.set('toJSON', toJSONOptions);
shipmentSchema.set('toObject', toObjectOptions);

shipmentSchema.plugin(mongoose_paginate);

const shipmentModel = model('Shipment', shipmentSchema);
export default shipmentModel;
