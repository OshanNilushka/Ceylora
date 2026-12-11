import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.port, () => {
  console.log(`Ceylora API server listening on http://localhost:${env.port}/api/v1`);
});
