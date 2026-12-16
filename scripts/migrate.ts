import mongoose from 'mongoose';
import { migrate } from '../src/migration.ts';

const uri = process.env.CONNECT_STRING;
if (!uri) throw new Error('Set CONNECT_STRING first');
try {
  await mongoose.connect(uri, { autoIndex: false, autoCreate: false });
  const result = await migrate(process.argv.includes('--apply'));
  console.log(result);
  if (result.issues.length) process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
