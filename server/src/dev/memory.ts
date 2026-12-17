// Runs the API against a throwaway in-memory MongoDB with the quest library seeded and a fixed sign-in
// code (123456), so the whole app can be tried without an Atlas cluster or Twilio.
//   npm run dev:memory
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDatabase } from '../db.js';
import { seed } from '../seed/seed.js';

const mongo = await MongoMemoryServer.create();
process.env.NODE_ENV = 'development';
process.env.MONGODB_URI = mongo.getUri();
process.env.MONGODB_DB = 'reviva-dev';
process.env.DEV_OTP_CODE ??= '123456';
process.env.PORT ??= '4000';
process.env.MEDIA_STORAGE ??= 'memory'; // photos and videos kept in memory, so uploads can be tried locally

const db = await connectDatabase(process.env.MONGODB_URI, process.env.MONGODB_DB);
console.log('Seeded', JSON.stringify(await seed(db)));
await db.close();

process.on('exit', () => void mongo.stop());
await import('../index.js');
console.log('In-memory API ready. Sign in with any Indian mobile number and the code 123456.');
