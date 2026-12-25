import { PrismaClient, Prisma } from "@prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { config } from "dotenv";
config({ path: "server/.env", quiet: true });
const g = globalThis as unknown as { pack?: PrismaClient };
export const db = (g.pack ??= new PrismaClient({
  adapter: new PrismaBetterSqlite3({
    url: process.env.DATABASE_URL || "file:./packback.db",
  }),
}));
export type Tx = Prisma.TransactionClient;
export const demo = () => process.env.DEMO_MODE === "true";
