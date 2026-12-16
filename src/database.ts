import { User } from './auth/auth.ts';
import { Car, Part } from './catalogue/models.ts';
import { Order } from './orders/service.ts';

export async function ensureIndexes() {
  await Promise.all([
    User.createIndexes(),
    Car.createIndexes(),
    Part.createIndexes(),
    Order.createIndexes(),
  ]);
}
