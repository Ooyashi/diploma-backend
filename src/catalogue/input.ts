import { z } from 'zod';
import { name, objectId, quantity, ApiError } from '../shared/http.ts';

export const vin = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NPR-Z0-9]{17}$/);
export const vinSearch = z.strictObject({ vinCode: vin });
export const carInput = z.strictObject({
  carVinCode: vin,
  carBrand: name,
  carModel: name,
  carModelYear: z.number().int().min(1886).max(2100),
  generation: name.optional(),
  engine: name.optional(),
  configurationId: objectId.optional(),
});
const code = z.string().trim().min(1).max(80).toUpperCase();
export const partQuery = z.object({
  sku: code.optional(),
  oemNumber: code.optional(),
});
export const partInput = z.strictObject({
  partName: name,
  partBrand: name,
  partDescription: z.string().trim().min(1).max(5000),
  partPrice: z.number().min(0).max(10_000_000).multipleOf(0.01),
  partQuantity: z.number().int().nonnegative().max(1_000_000),
  partForCar: objectId,
  configurationIds: z.array(objectId).max(100).default([]),
  sku: code.optional(),
  oemNumbers: z.array(code).max(100).default([]),
});

const cartInput = z
  .record(z.string().regex(/^[a-f0-9]{24}$/i), quantity)
  .refine((cart) => Object.keys(cart).length <= 100);
export function readCart(body: unknown) {
  let { cart } = z.strictObject({ cart: z.unknown() }).parse(body);
  if (typeof cart === 'string') {
    try {
      cart = JSON.parse(cart);
    } catch {
      throw new ApiError(400, 'Invalid cart JSON');
    }
  }
  const entries = Object.entries(cartInput.parse(cart));
  const result = new Map(
    entries.map(([id, count]) => [id.toLowerCase(), count]),
  );
  if (result.size !== entries.length) throw new ApiError(400, 'Duplicate part');
  return result;
}
