# Auto parts catalogue API

An Express and MongoDB backend for finding vehicles by VIN, browsing compatible parts, building a cart and placing orders. VIN lookup uses the vehicles stored in your catalogue. It does not call an external decoder.

## Run locally

Use Node.js 24 and npm. Order creation needs a MongoDB replica set, even on a development machine. The rest of the catalogue can use standalone MongoDB with a corresponding connection string.

```sh
npm ci
cp example.env .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Put the generated value in `JWT_SECRET` and set `CONNECT_STRING` in `.env`. The example assumes a local replica set called `rs0`. For an existing database, follow the migration steps below before starting the server.

- `npm run dev` runs the TypeScript source in watch mode.
- `npm run build && npm start` runs compiled JavaScript.
- `npm run typecheck` and `npm run lint` check source, scripts and tests.
- `npm test` uses Supertest with a temporary MongoDB replica set. The first run downloads a MongoDB binary. Tests never connect to the database in `.env`.

## Upgrade an existing database

Stop writers and take a backup. Check the database named in `CONNECT_STRING`, then run `npm run migrate` for a read-only report. Resolve invalid or duplicate VINs, missing or duplicate emails and orphaned part references reported by the check. Review existing Admin accounts because the previous registration handler accepted a role from the request.

Run `npm run migrate -- --apply` to normalize VINs and emails, default missing roles to Client, populate configuration IDs and create indexes. Each legacy car starts in a separate configuration. The migration preserves existing groups and does not merge vehicles based on make or year. It writes in stages and can be rerun after interruption. Rerun the read-only check to confirm zero pending changes.

Users must sign in again. Legacy orders with no client are visible only to admins. The new runtime uses npm and `package-lock.json`.

## Catalogue

Send JSON to `http://localhost:5000/v1`. List routes and part search accept `?page=1&limit=20` with a maximum of 100 records per page. Responses include `X-Page` and `X-Limit`. General lists omit VINs.

| Method and path | Result |
| --- | --- |
| POST /car/search | Vehicle in `data`, or 404 if the VIN is unknown |
| POST /part/search | Array of compatible parts with the matched vehicle in `partForCar`. Unknown VINs return an empty array |
| GET /car | Vehicles and configuration IDs in `data` |
| GET /part | Parts in `data`. Optional exact filters `sku` and `oemNumber` |
| GET /catalogue/products | Same filters, returns a plain array |
| POST /catalogue/products | Cart items as a plain array |

Both searches trim and uppercase the VIN and validate its 17-character format. They do not verify a check digit.

```sh
curl http://localhost:5000/v1/part/search \
  -H 'Content-Type: application/json' \
  -d '{"vinCode":"1HGCM82633A004352"}'
```

The cart accepts up to 100 distinct part IDs and positive integer quantities. The legacy JSON-encoded cart string is also accepted. Missing IDs are omitted. Use `requestedQuantity` for the selected amount and `partQuantity` for current stock.

```json
{ "cart": { "667a0907e2d7a564c25c0021": 2 } }
```

## Accounts and administration

Register with `POST /auth/register/client` using `firstName`, `lastName`, `email`, `password` and optional `phoneNumber`. Login at `POST /auth/login` with email and password. Both return `access_token` and `refresh_token`. Send `Authorization: Bearer <access_token>` to protected routes. The old raw token header also works. `GET /auth/user` returns your profile. To renew a session send only the refresh token in `{"refresh_token":"..."}` to `POST /auth/token`.

Registration always creates a Client. To bootstrap a trusted admin, register the account, verify its ID and set its role directly in your catalogue database using mongosh.

```js
db.users.updateOne({ _id: ObjectId('<verified user ID>') }, { $set: { role: 'Admin' } })
```

### Admin catalogue writes

Create a car with `POST /car/create`.

```json
{
  "carBrand": "Honda",
  "carModel": "Accord",
  "carModelYear": 2003,
  "carVinCode": "1HGCM82633A004352",
  "engine": "2.4L"
}
```

Use the returned `data.id` for a part's primary vehicle. To share parts with a second VIN, provide the first vehicle's `data.configurationId` when creating the second car. Brand, model, year, engine and optional generation must match. Only share a configuration when you have confirmed fitment.

Create a part with `POST /part/create`. Replace the example ID with an actual car ID. The primary configuration is included automatically. Optional `configurationIds` can list additional compatible configurations. SKU is unique when present.

```json
{
  "partForCar": "667a0907e2d7a564c25c0020",
  "partName": "Oil filter",
  "partBrand": "Example",
  "partPrice": 12.34,
  "partQuantity": 5,
  "partDescription": "Replacement oil filter",
  "sku": "FILTER-1",
  "oemNumbers": ["OEM-1"]
}
```

`POST /shipment/create` records a shipment with `part`, `shipmentQuantity` and optional ISO `shipmentDate`. The server copies the part name and brand. Shipment records do not adjust stock. `GET /shipment` lists shipments. Both routes require Admin access.

## Orders

Authenticated users can place orders with `POST /order/create` and list their own orders with `GET /order`. Admins see all orders.

```json
{ "items": [{ "part": "667a0907e2d7a564c25c0021", "quantity": 2 }] }
```

Send up to 100 distinct items. Legacy requests with `parts` and `quantity` apply that quantity to each ID. The server ignores a supplied legacy `sum`, calculates totals in cents and saves unit prices. Stock updates and order creation commit together. Missing parts or insufficient stock return 409.

The old payment and password recovery placeholders return 501 until actual providers are configured.
