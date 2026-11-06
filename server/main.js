import { mkdirSync } from 'node:fs';
import { createApp } from './app.js';

mkdirSync('data', { recursive: true });
const port = Number(process.env.PORT || 3000);
const host = process.env.CASHATK_HOST || '127.0.0.1';
const server = createApp(process.env.DB_FILE || 'data/cashatk.sqlite').listen(port, host);

server.once('listening', () => {
  console.log(`Cashatk listening on ${host}:${port}`);
});
server.once('error', (error) => {
  console.error(
    error.code === 'EADDRINUSE'
      ? `Port ${port} is already in use. Check the existing server before starting another.`
      : error.message,
  );
  process.exitCode = 1;
});
