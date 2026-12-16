import { model, Schema } from 'mongoose';

const ref = Schema.Types.ObjectId;
const carSchema = new Schema(
  {
    carBrand: { type: String, required: true },
    carModel: { type: String, required: true },
    carModelYear: { type: Number, required: true },
    carVinCode: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      unique: true,
    },
    // Cars share compatibility only when assigned the same configuration.
    configurationId: { type: ref, required: true, index: true },
    generation: String,
    engine: String,
  },
  { versionKey: false },
);

export const Car = model('Car', carSchema);

const partSchema = new Schema(
  {
    partName: { type: String, required: true },
    partBrand: { type: String, required: true },
    partPrice: { type: Number, required: true, min: 0 },
    partDescription: { type: String, required: true },
    partQuantity: {
      type: Number,
      required: true,
      min: 0,
      validate: Number.isSafeInteger,
    },
    partForCar: { type: ref, ref: 'Car', required: true, index: true },
    configurationIds: { type: [ref], required: true },
    sku: {
      type: String,
      uppercase: true,
      trim: true,
      unique: true,
      sparse: true,
    },
    oemNumbers: [String],
  },
  { versionKey: false },
);
partSchema.index({ configurationIds: 1, _id: 1 });
partSchema.index({ oemNumbers: 1 });
export const Part = model('Part', partSchema);
