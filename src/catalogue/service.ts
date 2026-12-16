import { Types, type FilterQuery, type InferSchemaType } from 'mongoose';
import type { z } from 'zod';
import { ApiError, type pageOptions, publicRecord } from '../shared/http.ts';
import type { carInput, partInput, partQuery } from './input.ts';
import { Car, Part } from './models.ts';

type Page = ReturnType<typeof pageOptions>;

export async function createCar({
  configurationId,
  ...vehicle
}: z.infer<typeof carInput>) {
  if (configurationId) {
    const existing = await Car.findOne({ configurationId }).lean();
    if (!existing) throw new ApiError(400, 'Unknown configuration');
    const keys = [
      'carBrand',
      'carModel',
      'carModelYear',
      'engine',
      'generation',
    ] as const;
    if (keys.some((key) => existing[key] !== vehicle[key])) {
      throw new ApiError(400, 'Car details do not match configuration');
    }
  }
  const _id = new Types.ObjectId();
  const car = await Car.create({
    ...vehicle,
    _id,
    configurationId: configurationId ?? _id,
  });
  return publicRecord(car.toObject());
}

export async function createPart({
  configurationIds,
  ...part
}: z.infer<typeof partInput>) {
  const car = await Car.findById(part.partForCar)
    .select('configurationId')
    .lean();
  if (!car) throw new ApiError(400, 'Unknown car');
  const primary = (car.configurationId ?? car._id).toString();
  const extra = [...new Set(configurationIds)].filter((id) => id !== primary);
  if (extra.length) {
    const found = await Car.distinct('configurationId', {
      configurationId: { $in: extra },
    });
    if (found.length !== extra.length)
      throw new ApiError(400, 'Unknown configuration');
  }
  const record = await Part.create({
    ...part,
    configurationIds: [primary, ...extra],
  });
  return publicRecord(record.toObject());
}

const carFields =
  'carBrand carModel carModelYear generation engine configurationId';
export async function listCars(page: Page) {
  return (await Car.find({}, carFields, page).lean()).map(publicRecord);
}

export function findCarByVin(vinCode: string) {
  return Car.findOne({ carVinCode: vinCode }, carFields + ' carVinCode')
    .lean()
    .exec();
}

export async function searchByVin(vinCode: string, page: Page) {
  const car = await findCarByVin(vinCode);
  if (!car) return [];
  const filter = car.configurationId
    ? { configurationIds: car.configurationId }
    : { partForCar: car._id };
  const parts = await Part.find(filter, null, page).lean();
  const matched = publicRecord(car);
  return parts.map((part) => ({ ...publicRecord(part), partForCar: matched }));
}

type CarSummary = {
  _id: Types.ObjectId;
  carBrand: string;
  carModel: string;
  carModelYear: number;
};
async function populatedParts(
  filter: FilterQuery<InferSchemaType<typeof Part.schema>>,
  page?: Page,
) {
  const parts = await Part.find(filter, null, page)
    .populate<{ partForCar: CarSummary | null }>('partForCar', carFields)
    .lean();
  return parts.map((part) => ({
    ...publicRecord(part),
    partForCar: part.partForCar && publicRecord(part.partForCar),
  }));
}

export function listParts(
  { sku, oemNumber }: z.infer<typeof partQuery>,
  page: Page,
) {
  return populatedParts(
    {
      ...(sku && { sku }),
      ...(oemNumber && { oemNumbers: oemNumber }),
    },
    page,
  );
}

export async function cartProducts(cart: Map<string, number>) {
  if (!cart.size) return [];
  const parts = await populatedParts({ _id: { $in: [...cart.keys()] } });
  return parts.map((part) => ({
    ...part,
    requestedQuantity: cart.get(part.id),
  }));
}
