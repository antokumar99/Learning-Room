import { existsSync } from "node:fs";
import path from "node:path";
import { MongoBinary, MongoMemoryServer } from "mongodb-memory-server-core";

const VERSION = "8.2.6";
// Kept inside the project: the library deletes binaries it does not recognise, so never share a folder with it.
const downloadDir = path.resolve(import.meta.dirname, "../.data/mongodb");

function configure(download) {
  process.env.MONGOMS_DOWNLOAD_DIR = downloadDir;
  process.env.MONGOMS_RUNTIME_DOWNLOAD = String(download);
}

/** Download the server, about 780 MB, from fastdl.mongodb.org. */
export async function installMongo() {
  configure(true);
  process.env.MONGOMS_MD5_CHECK = "true";
  return MongoBinary.getPath({ version: VERSION, downloadDir });
}

/** Start a server. Never downloads anything. */
export async function startMongo(instance = {}) {
  if (!existsSync(downloadDir)) throw new Error("MongoDB is not installed for this project. Run: npm run db:install");
  configure(false);
  return MongoMemoryServer.create({ binary: { version: VERSION, downloadDir }, instance });
}
