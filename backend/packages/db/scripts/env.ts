import { existsSync } from 'node:fs';
import { resolve } from 'node:path';

// Variables already set in the environment win over the root .env file.
const file = resolve(__dirname, '../../../.env');
if (existsSync(file)) process.loadEnvFile(file);
