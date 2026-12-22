import mongoose from "mongoose";
import { config, isProduction } from "../config.js";

let memoryServer = null;

export async function connectDatabase(uriOverride) {
  mongoose.set("strictQuery", true);
  let uri = uriOverride || config.databaseUrl;

  if (!uri) {
    if (isProduction) throw new Error("DATABASE_URL is required in production");
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    memoryServer = await MongoMemoryServer.create({
      instance: { dbName: "twillerx-dev" },
    });
    uri = memoryServer.getUri();
    console.log("[DEV] No DATABASE_URL set. Started local MongoDB Memory Server:", uri);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB");
  return uri;
}

export async function disconnectDatabase() {
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
