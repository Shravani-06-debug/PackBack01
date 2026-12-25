import { seed } from "../src/lib/seed";
import { db } from "../src/lib/db";
seed().finally(() => db.$disconnect());
