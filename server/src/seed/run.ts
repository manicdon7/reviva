import { loadConfig } from '../config.js';
import { connectDatabase } from '../db.js';
import { seed } from './seed.js';

const config = loadConfig();
const db = await connectDatabase(config.mongoUri, config.mongoDb);
try {
  console.log('Seeded', JSON.stringify(await seed(db)));
} finally {
  await db.close();
}
