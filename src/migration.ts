import { User } from './auth/auth.ts';
import { vin } from './catalogue/input.ts';
import { Car, Part } from './catalogue/models.ts';
import { ensureIndexes } from './database.ts';

// Run with the API stopped. Validate the whole data set before writing anything.
export async function migrate(apply = false) {
  const seenVins = new Set<string>();
  const seenEmails = new Set<string>();
  const issues: string[] = [];
  const counts = { cars: 0, parts: 0, users: 0 };
  for await (const car of Car.find()
    .select('carVinCode configurationId')
    .lean()
    .cursor()) {
    const parsed = vin.safeParse(car.carVinCode);
    if (!parsed.success || seenVins.has(parsed.data)) {
      issues.push(`Invalid or duplicate VIN on car ${car._id}`);
      continue;
    }
    seenVins.add(parsed.data);
    if (parsed.data !== car.carVinCode || !car.configurationId) counts.cars++;
  }
  for await (const user of User.find().select('email role').lean().cursor()) {
    const email = user.email?.trim().toLowerCase();
    if (!email || seenEmails.has(email)) {
      issues.push(`Missing or duplicate email on user ${user._id}`);
      continue;
    }
    seenEmails.add(email);
    if (email !== user.email || !user.role) counts.users++;
  }
  const missing = { 'configurationIds.0': { $exists: false } };
  counts.parts = await Part.countDocuments(missing);
  const orphans = await Part.aggregate([
    { $match: missing },
    {
      $lookup: {
        from: Car.collection.name,
        localField: 'partForCar',
        foreignField: '_id',
        as: 'car',
      },
    },
    { $match: { 'car.0': { $exists: false } } },
    { $project: { _id: 1 } },
  ]);
  for (const part of orphans) issues.push(`Missing car on part ${part._id}`);
  if (issues.length || !apply) return { counts, issues, applied: false };

  // Null coalescing preserves explicit groupings and makes retries safe.
  await Car.updateMany({}, [
    {
      $set: {
        configurationId: { $ifNull: ['$configurationId', '$_id'] },
        carVinCode: { $toUpper: { $trim: { input: '$carVinCode' } } },
      },
    },
  ]);
  await User.updateMany({}, [
    {
      $set: {
        email: { $toLower: { $trim: { input: '$email' } } },
        role: { $ifNull: ['$role', 'Client'] },
      },
    },
  ]);
  const parts = Part.aggregate([
    { $match: missing },
    {
      $lookup: {
        from: Car.collection.name,
        localField: 'partForCar',
        foreignField: '_id',
        as: 'car',
      },
    },
    { $project: { configurationIds: '$car.configurationId' } },
  ]).cursor();
  let updates = [];
  for await (const part of parts) {
    updates.push({
      updateOne: {
        filter: { _id: part._id, ...missing },
        update: { $set: { configurationIds: part.configurationIds } },
      },
    });
    if (updates.length === 500) {
      await Part.bulkWrite(updates);
      updates = [];
    }
  }
  if (updates.length) await Part.bulkWrite(updates);
  await ensureIndexes();
  return { counts, issues, applied: true };
}
