import cors from 'cors';
import express from 'express';
import { createAuth } from './auth/auth.ts';
import { catalogueRouter } from './catalogue/routes.ts';
import type { Config } from './config.ts';
import { orderRouter } from './orders/routes.ts';
import { ApiError, errorHandler } from './shared/http.ts';
import { shipmentRouter } from './shipments/routes.ts';

export function createApp(config: Config) {
  const app = express();
  app.disable('x-powered-by');
  if (config.USE_CORS) app.use(cors({ exposedHeaders: ['X-Page', 'X-Limit'] }));
  app.use(express.json(), express.urlencoded({ extended: false }));
  const auth = createAuth(config);
  app.use('/v1/auth', auth.router);
  app.use('/v1', catalogueRouter(auth));
  app.use('/v1/order', orderRouter(auth));
  app.use('/v1/shipment', shipmentRouter(auth));
  app.use(() => {
    throw new ApiError(404, 'Route not found');
  });
  app.use(errorHandler);
  return app;
}
