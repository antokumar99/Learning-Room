// Makes an existing account an administrator, or removes the role with --remove.
import { MongoClient } from "mongodb";

try {
  process.loadEnvFile(".env.local");
} catch {
  // The variables may be set some other way.
}
const fail = (message) => {
  console.error(message);
  process.exit(1);
};
const args = process.argv.slice(2);
const remove = args.includes("--remove");
const email = args.find((a) => !a.startsWith("--"))?.trim().toLowerCase();
if (!email) fail("Give the email of an existing account: npm run admin -- name@example.com");
if (!process.env.MONGODB_URI) fail("MONGODB_URI is not set. Add it to .env.local.");

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 });
try {
  const db = client.db();
  const user = await db
    .collection("user")
    .findOneAndUpdate({ email }, remove ? { $unset: { role: "" } } : { $set: { role: "admin" } });
  if (!user) fail(`No account uses ${email}. Sign up in the app first, then run this again.`);
  await db.collection("audit_log").insertOne({
    at: new Date(),
    adminId: "",
    adminName: "Command line",
    action: remove ? "Removed administrator role" : "Made administrator",
    target: email,
  });
  console.log(remove ? `${email} is no longer an administrator.` : `${email} is now an administrator. Reload the app to see the Admin link.`);
} catch {
  fail("The database could not be reached. Run: npm run db:check");
} finally {
  await client.close();
}
