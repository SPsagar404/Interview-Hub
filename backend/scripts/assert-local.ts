import './env';
import { assertLocalDatabase } from '../src/db/local-only';

assertLocalDatabase(process.env.DATABASE_URL);
