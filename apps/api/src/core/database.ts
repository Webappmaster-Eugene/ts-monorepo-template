import { database } from './storage';
if (!process.env.DATABASE_URL) throw Error('Set DATABASE_URL for migrations');
export default database(process.env.DATABASE_URL);
