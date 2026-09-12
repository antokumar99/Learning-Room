// Checks the MONGODB_URI in .env.local without printing the password.
import { MongoClient } from "mongodb";

try {
  process.loadEnvFile(".env.local");
} catch {
  // The variable may be set some other way.
}
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const uri = process.env.MONGODB_URI;
if (!uri) fail("MONGODB_URI is not set. Add it to .env.local.");
if (/<[^>]*>/.test(uri)) fail("MONGODB_URI still has a <placeholder> in it. Replace it, including the < and >, with your own value.");

let client;
try {
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 10_000 });
} catch {
  fail("MONGODB_URI is not a valid address. If the password has characters such as @ : / or #, they must be URL-encoded.");
}
const place = uri.startsWith("mongodb+srv://") ? "Atlas" : "MongoDB";
try {
  await client.db().command({ ping: 1 });
  await client.db().listCollections().toArray();
  console.log(`Connected to ${place}, database "${client.db().databaseName}".`);
  if (client.db().databaseName === "test") {
    console.log('That is the default name. To choose your own, add it before the "?", for example ...mongodb.net/learning-room?...');
  }
} catch (error) {
  const text = String(error?.message);
  if (error?.code === 8000 || error?.code === 18 || /auth/i.test(text)) fail(`${place} refused the username or password.`);
  if (/ENOTFOUND|querySrv/.test(text)) fail("That cluster address does not exist. Copy the string again from Atlas: Connect > Drivers.");
  fail(
    place === "Atlas"
      ? "Atlas did not answer. Add your IP address under Network Access, wait a minute, then try again."
      : "MongoDB did not answer. For the local database, run: npm run db",
  );
} finally {
  await client.close();
}
