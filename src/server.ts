import { buildApp } from './app/app.js';
import config from './config/index.js';

const start = async () => {
  try {
    const app = await buildApp();
    await app.listen({ port: config.port, host: '0.0.0.0' });
    console.log(`🚀 TaskFlow API Server running at http://localhost:${config.port}`);
  } catch (err) {
    console.error('Fatal error starting server:', err);
    process.exit(1);
  }
};

start();
