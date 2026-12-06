import { model, Schema } from 'mongoose';
import mongoose_paginate from 'mongoose-paginate-v2';

import { IOrderDocument, IOrderModel } from '@interfaces';

import { toJSONOptions, toObjectOptions } from './serialization';

export const orderSchema = new Schema<IOrderDocument, IOrderModel>(
  {
    parts: { type: Array(Schema.Types.ObjectId), ref: 'Part', required: true },
    quantity: { type: Number, required: true },
    sum: { type: Number, required: true },
  },
  { versionKey: false },
);

orderSchema.set('toJSON', toJSONOptions);
orderSchema.set('toObject', toObjectOptions);

orderSchema.plugin(mongoose_paginate);

const orderModel = model('Order', orderSchema);
export default orderModel;
