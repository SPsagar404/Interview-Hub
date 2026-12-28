import './env';
import { assertLocalDatabase } from '../src/local-only';

assertLocalDatabase(process.env.DATABASE_URL);
