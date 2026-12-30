import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Load variables from the project-root `.env` file when it exists.
// Imported first in server/index.js so db.js / auth.js see the values.
const here = path.dirname(fileURLToPath(import.meta.url));
const envFile = path.join(here, '..', '.env');
if (fs.existsSync(envFile) && typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile(envFile);
  } catch {
    // A malformed .env should not stop the server; real env vars still apply.
  }
}
