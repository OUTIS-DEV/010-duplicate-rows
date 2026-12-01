import { createApp } from './app.js';
import { config } from './config.js';
import { createPool } from './db.js';

const pool = createPool();

createApp({ pool }).listen(config.port, '127.0.0.1', () => {
  console.log(`Pantry Lane back office on http://127.0.0.1:${config.port} (orders API at /api/orders)`);
});
