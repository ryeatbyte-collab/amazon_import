import { drizzle } from "drizzle-orm/libsql";
import { createClient } from "@libsql/client";
import * as schema from "./schema";
import path from "node:path";

const url = process.env.DATABASE_URL ?? `file:${path.join(process.cwd(), "data", "app.db")}`;

const client = createClient({ url });

export const db = drizzle(client, { schema });
export { schema };
