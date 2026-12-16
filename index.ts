import { once } from 'node:events';
import mongoose from 'mongoose';
import { createApp } from './src/app.ts';
import { configSchema } from './src/config.ts';
import { ensureIndexes } from './src/database.ts';

const result = configSchema.safeParse(process.env);
if (!result.success) {
  console.error(
    'Invalid configuration',
    result.error.issues.map((issue) => issue.path.join('.')),
  );
  process.exit(1);
}
const config = result.data;
try {
  await mongoose.connect(config.CONNECT_STRING, { autoIndex: false });
  await ensureIndexes();
  const server = createApp(config).listen(config.PORT);
  await once(server, 'listening');
  console.log(`Listening on port ${config.PORT}`);
  const close = () =>
    server.close(() => {
      void mongoose.disconnect();
    });
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
} catch (error) {
  console.error(
    'Startup failed',
    error instanceof Error ? error.name : 'Unknown error',
    error instanceof Error && 'code' in error ? error.code : '',
  );
  await mongoose.disconnect();
  process.exitCode = 1;
}
