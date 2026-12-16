import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import mongoose, { Types } from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server-core';
import request from 'supertest';
import { createApp } from '../src/app.ts';
import { User } from '../src/auth/auth.ts';
import { Car, Part } from '../src/catalogue/models.ts';
import { configSchema } from '../src/config.ts';
import { ensureIndexes } from '../src/database.ts';
import { Order } from '../src/orders/service.ts';

const config = configSchema.parse({
  CONNECT_STRING: 'mongodb://localhost/unused',
  JWT_SECRET: 'test-only-signing-key-'.repeat(2),
});
const api = request(createApp(config));
let replica: MongoMemoryReplSet;
const account = {
  firstName: 'Test',
  lastName: 'Customer',
  email: 'test@example.com',
  password: 'test-password',
};
let admin: string;
let client: string;
let refresh: string;
const vehicle = {
  carBrand: 'Honda',
  carModel: 'Accord',
  carModelYear: 2003,
  carVinCode: '1HGCM82633A004352',
};
const part = {
  partName: 'Filter',
  partBrand: 'Sample',
  partDescription: 'Oil filter',
  partPrice: 12.34,
  partQuantity: 5,
};
const post = (path: string, token = admin) =>
  api.post('/v1/' + path).set('Authorization', 'Bearer ' + token);
async function addCar(vin: string, configurationId?: string) {
  const { body } = await post('car/create')
    .send({ ...vehicle, carVinCode: vin, configurationId })
    .expect(200);
  return body.data;
}
async function addPart(partForCar: string, extra = {}) {
  const { body } = await post('part/create')
    .send({ ...part, partForCar, ...extra })
    .expect(200);
  return body.data;
}
before(async () => {
  replica = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  await mongoose.connect(replica.getUri(), { autoIndex: false });
  await ensureIndexes();
  const registration = await api
    .post('/v1/auth/register/client')
    .send(account)
    .expect(200);
  client = registration.body.access_token;
  refresh = registration.body.refresh_token;
  const adminAccount = { ...account, email: 'admin@example.com' };
  await api.post('/v1/auth/register/client').send(adminAccount).expect(200);
  await User.updateOne({ email: adminAccount.email }, { role: 'Admin' });
  const login = await api
    .post('/v1/auth/login')
    .send({ email: adminAccount.email, password: account.password })
    .expect(200);
  admin = login.body.access_token;
});
after(async () => {
  await mongoose.disconnect();
  await replica?.stop();
});

test('access, refresh, profile and role boundaries', async () => {
  await api
    .post('/v1/auth/register/client')
    .send({ ...account, role: 'Admin' })
    .expect(400);
  await api.post('/v1/auth/register/client').send(account).expect(409);
  await api
    .post('/v1/auth/login')
    .send({ email: account.email, password: 'invalid' })
    .expect(401);
  const { body } = await api
    .get('/v1/auth/user')
    .set('Authorization', client)
    .expect(200);
  assert.equal(body.role, 'Client');
  assert.equal(body.password, undefined);
  await api.get('/v1/auth/user').set('Authorization', refresh).expect(401);
  await api.post('/v1/auth/token').send({ refresh_token: client }).expect(401);
  await api.post('/v1/auth/token').send({ refresh_token: refresh }).expect(200);
  await api.post('/v1/car/create').send(vehicle).expect(401);
  await post('part/create', client).send({}).expect(403);
  await api.get('/v1/shipment').set('Authorization', client).expect(403);
});

test('VIN lookup normalizes input, shares only explicit configurations and returns the matched vehicle', async () => {
  const first = await addCar('  ' + vehicle.carVinCode.toLowerCase() + ' ');
  const byVin = await api
    .post('/v1/car/search')
    .send({ vinCode: vehicle.carVinCode })
    .expect(200);
  assert.equal(byVin.body.data.id, first.id);
  await api
    .post('/v1/car/search')
    .send({ vinCode: '1HGCM82633A004356' })
    .expect(404);
  await post('car/create').send(vehicle).expect(409);
  const second = await addCar('1HGCM82633A004353', first.configurationId);
  const other = await addCar('1HGCM82633A004354');
  const extra = await addCar('1HGCM82633A004355');
  await post('part/create').send(part).expect(400);
  await post('part/create')
    .send({ ...part, partForCar: new Types.ObjectId() })
    .expect(400);
  const item = await addPart(first.id, {
    configurationIds: [extra.configurationId],
    sku: 'ab1',
    oemNumbers: ['OEM-1'],
  });
  await addPart(other.id);
  for (const car of [first, second, extra]) {
    const result = await post('part/search')
      .send({ vinCode: ' ' + car.carVinCode.toLowerCase() + ' ' })
      .expect(200);
    assert.equal(result.body.length, 1);
    assert.equal(result.body[0].id, item.id);
    assert.equal(result.body[0].partForCar.id, car.id);
    assert.equal(result.body[0]._id, undefined);
  }
  const unknown = await post('part/search')
    .send({ vinCode: '1HGCM82633A004356' })
    .expect(200);
  assert.deepEqual(unknown.body, []);
  for (const vinCode of ['bad', null, {}, '1HGCM82633A00435I']) {
    await post('part/search').send({ vinCode }).expect(400);
  }
  const list = await api.get('/v1/part?sku=ab1&oemNumber=oem-1').expect(200);
  assert.equal(list.body.data[0].id, item.id);
  assert.equal(list.body.data[0].partForCar.carVinCode, undefined);
  const cars = await api.get('/v1/car').expect(200);
  assert.equal(cars.body.data[0].carVinCode, undefined);
  const page = await api
    .get('/v1/catalogue/products?page=2&limit=1')
    .expect(200);
  assert.equal(page.body.length, 1);
  assert.equal(page.headers['x-page'], '2');
  await api.get('/v1/part?limit=101').expect(400);
  assert.ok(
    (await Car.listIndexes()).some(
      (index) => index.key.carVinCode === 1 && index.unique,
    ),
  );
  assert.ok(
    (await Part.listIndexes()).some(
      (index) => index.key.configurationIds === 1,
    ),
  );
});

test('cart supports native and legacy JSON and leaves stock unchanged', async () => {
  const car = await addCar('1HGCM82633A004357');
  const item = await addPart(car.id);
  const contents = { [item.id]: 2 };
  for (const cart of [contents, JSON.stringify(contents)]) {
    const { body } = await post('catalogue/products')
      .send({ cart })
      .expect(200);
    assert.equal(body.length, 1);
    assert.equal(body[0].id, item.id);
    assert.equal(body[0].requestedQuantity, 2);
    assert.equal(body[0].partQuantity, 5);
  }
  await post('catalogue/products').send({ cart: {} }).expect(200, []);
  for (const cart of [
    null,
    'broken',
    { bad: 1 },
    { [item.id]: -2 },
    { [item.id]: 0.5 },
  ]) {
    await post('catalogue/products').send({ cart }).expect(400);
  }
  const shipment = await post('shipment/create')
    .send({ part: item.id, shipmentQuantity: 2 })
    .expect(200);
  assert.equal(shipment.body.data.shipmentPartName, part.partName);
  assert.ok(shipment.body.data.shipmentDate);
});

test('orders price from stock, roll back insufficient orders and prevent overselling', async () => {
  const car = await addCar('1HGCM82633A004358');
  const a = await addPart(car.id);
  const b = await addPart(car.id);
  const place = (body: object) => post('order/create', client).send(body);
  await place({
    items: [
      { part: a.id, quantity: 3 },
      { part: b.id, quantity: 6 },
    ],
  }).expect(409);
  assert.equal((await Part.findById(a.id))?.partQuantity, 5);
  assert.equal(await Order.countDocuments(), 0);
  const results = await Promise.all(
    [1, 2].map(() => place({ parts: [a.id], quantity: 3, sum: 1 })),
  );
  assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  assert.equal(results.find((r) => r.status === 200)?.body.data.sum, 37.02);
  assert.equal((await Part.findById(a.id))?.partQuantity, 2);
  const other = await api
    .post('/v1/auth/register/client')
    .send({ ...account, email: 'other@example.com' })
    .expect(200);
  const orders = await api
    .get('/v1/order')
    .set('Authorization', other.body.access_token)
    .expect(200);
  assert.deepEqual(orders.body.data, []);
});

test('legacy migration detects collisions, changes nothing by default and is idempotent', async () => {
  const { migrate } = await import('../src/migration.ts');
  const old = await Car.collection.insertOne({
    ...vehicle,
    carVinCode: ' 1hgcm82633a004359 ',
  });
  const duplicate = await Car.collection.insertOne({
    ...vehicle,
    carVinCode: '1HGCM82633A004359',
  });
  const stock = await Part.collection.insertOne({
    ...part,
    partForCar: old.insertedId,
  });
  const blocked = await migrate(true);
  assert.equal(blocked.applied, false);
  assert.equal(blocked.issues.length, 1);
  await Car.deleteOne({ _id: duplicate.insertedId });
  const dry = await migrate();
  assert.deepEqual(dry.counts, { cars: 1, parts: 1, users: 0 });
  assert.equal(
    (await Car.findById(old.insertedId).lean())?.configurationId,
    undefined,
  );
  assert.equal((await migrate(true)).applied, true);
  const found = await post('part/search')
    .send({ vinCode: '1HGCM82633A004359' })
    .expect(200);
  assert.equal(found.body[0].id, stock.insertedId.toString());
  assert.deepEqual((await migrate(true)).counts, {
    cars: 0,
    parts: 0,
    users: 0,
  });
});

test('selective VIN, compatibility and cart queries examine only matching records', async () => {
  const cars = Array.from({ length: 1000 }, (_, n) => {
    const _id = new Types.ObjectId();
    return {
      ...vehicle,
      _id,
      configurationId: _id,
      carVinCode: String(n + 1).padStart(17, '0'),
    };
  });
  await Car.collection.insertMany(cars);
  const parts = cars.flatMap((car) =>
    Array.from({ length: 10 }, () => ({
      ...part,
      _id: new Types.ObjectId(),
      partForCar: car._id,
      configurationIds: [car.configurationId],
    })),
  );
  await Part.collection.insertMany(parts);
  const selected = cars[500]!;
  const plans = [
    await Car.collection
      .find({ carVinCode: selected.carVinCode })
      .limit(1)
      .explain('executionStats'),
    await Part.collection
      .find({ configurationIds: selected.configurationId })
      .sort({ _id: 1 })
      .limit(20)
      .explain('executionStats'),
    await Part.collection
      .find({ _id: { $in: [parts[1]!._id, parts[5000]!._id] } })
      .explain('executionStats'),
  ];
  assert.deepEqual(
    plans.map((plan) => plan.executionStats.totalDocsExamined),
    [1, 10, 2],
  );
  const matched = await post('part/search')
    .send({ vinCode: selected.carVinCode })
    .expect(200);
  assert.equal(matched.body.length, 10);
});
