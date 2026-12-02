import app from './app.js';
import { env } from './config/env.js';
import { initDatabase } from './config/db.js';

async function startServer() {
  try {
    await initDatabase();
    console.log(`Connected to MySQL database "${env.db.database}"`);
  } catch (err) {
    console.error('Failed to initialize MySQL database:', err.message);
    process.exit(1);
  }

  app.listen(env.port, () => {
    console.log(`CodeFix AI backend listening on http://localhost:${env.port}`);
  });
}

startServer();
