import { installMongo } from "./mongo.mjs";

console.log(`MongoDB is installed at ${await installMongo()}`);
