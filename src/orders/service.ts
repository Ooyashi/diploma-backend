import mongoose, { model, Schema } from 'mongoose';
import { z } from 'zod';
import { Part } from '../catalogue/models.ts';
import { ApiError, objectId, publicRecord, quantity } from '../shared/http.ts';

const orderSchema = new Schema(
  {
    client: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    parts: [{ type: Schema.Types.ObjectId, ref: 'Part' }],
    items: [
      {
        _id: false,
        part: { type: Schema.Types.ObjectId, ref: 'Part', required: true },
        quantity: { type: Number, required: true },
        unitPrice: { type: Number, required: true },
      },
    ],
    quantity: { type: Number, required: true },
    sum: { type: Number, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false },
);
orderSchema.index({ client: 1, _id: 1 });
export const Order = model('Order', orderSchema);

const items = z
  .array(z.strictObject({ part: objectId, quantity }))
  .min(1)
  .max(100);
export const orderInput = z
  .union([
    z.strictObject({ items }),
    z
      .strictObject({
        parts: z.array(objectId).min(1).max(100),
        quantity,
        sum: z.number().optional(),
      })
      .transform(({ parts, quantity }) => ({
        items: parts.map((part) => ({ part, quantity })),
      })),
  ])
  .refine(
    ({ items }) =>
      new Set(items.map((item) => item.part)).size === items.length,
  );

export function createOrder(client: string, input: z.infer<typeof orderInput>) {
  // Acquire stock in a consistent order across concurrent requests.
  const lines = input.items.toSorted((a, b) => a.part.localeCompare(b.part));
  return mongoose.connection.transaction(async (session) => {
    const purchased = [];
    let totalCents = 0;
    let quantity = 0;
    for (const line of lines) {
      const part = await Part.findOneAndUpdate(
        { _id: line.part, partQuantity: { $gte: line.quantity } },
        { $inc: { partQuantity: -line.quantity } },
        { session, projection: { partPrice: 1 } },
      ).lean();
      if (!part) throw new ApiError(409, 'Unknown part or insufficient stock');
      const cents = Math.round(part.partPrice * 100);
      totalCents += cents * line.quantity;
      if (cents < 0 || !Number.isSafeInteger(totalCents))
        throw new ApiError(400, 'Invalid order total');
      quantity += line.quantity;
      purchased.push({ ...line, unitPrice: cents / 100 });
    }
    const order = new Order({
      client,
      items: purchased,
      parts: lines.map((line) => line.part),
      quantity,
      sum: totalCents / 100,
    });
    await order.save({ session });
    return publicRecord(order.toObject());
  });
}
