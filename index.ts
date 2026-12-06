import mongoose from 'mongoose';

import { env } from '@utils';

import app from './src/app';

mongoose.connect(
  env.connectionString,
  {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  },
  () => {
    console.log('> Connected to db');
  },
);

mongoose.set('runValidators', true);

const port = env.port;
app.listen(port, () => {
  console.log(`> Listening on port ${port}`);
});
