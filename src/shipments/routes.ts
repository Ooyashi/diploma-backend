import { Router } from 'express';
import { model, Schema } from 'mongoose';
import { z } from 'zod';
import type { Auth } from '../auth/auth.ts';
import { Part } from '../catalogue/models.ts';
import {
  ApiError,
  name,
  objectId,
  pageOptions,
  publicRecord,
  quantity,
  success,
} from '../shared/http.ts';

export const Shipment = model(
  'Shipment',
  new Schema(
    {
      part: { type: Schema.Types.ObjectId, ref: 'Part', required: true },
      shipmentDate: { type: Date, default: Date.now, required: true },
      shipmentPartName: { type: String, required: true },
      shipmentPartBrand: { type: String, required: true },
      shipmentQuantity: { type: Number, required: true, min: 1 },
    },
    { versionKey: false },
  ),
);

const input = z.strictObject({
  part: objectId,
  shipmentQuantity: quantity,
  shipmentDate: z.iso.datetime({ offset: true }).optional(),
  shipmentPartName: name.optional(),
  shipmentPartBrand: name.optional(),
});

export function shipmentRouter({ authenticated, admin }: Auth) {
  const router = Router();
  router.use(authenticated, admin);
  router.get('/', async (req, res) => {
    const shipments = await Shipment.find(
      {},
      null,
      pageOptions(req.query, res),
    ).lean();
    res.json(success(shipments.map(publicRecord)));
  });
  router.post('/create', async (req, res) => {
    const data = input.parse(req.body);
    const part = await Part.findById(data.part)
      .select('partName partBrand')
      .lean();
    if (!part) throw new ApiError(400, 'Unknown part');
    const shipment = await Shipment.create({
      ...data,
      shipmentPartName: part.partName,
      shipmentPartBrand: part.partBrand,
    });
    res.json(
      success(publicRecord(shipment.toObject()), 'Created successfully'),
    );
  });
  return router;
}
