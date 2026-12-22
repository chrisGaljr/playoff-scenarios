import "server-only";
import { MongoClient, Db } from "mongodb";

const uri = process.env.DATABASE_URL;

declare global {
  var _mongoClientPromise: Promise<MongoClient> | undefined;
}

function getClientPromise(): Promise<MongoClient> {
  if (!uri) throw new Error("DATABASE_URL is not set in .env");
  if (!global._mongoClientPromise) {
    global._mongoClientPromise = new MongoClient(uri).connect();
  }
  return global._mongoClientPromise;
}

// Uses the database named in DATABASE_URL's path.
export async function getDb(): Promise<Db> {
  const client = await getClientPromise();
  return client.db();
}
