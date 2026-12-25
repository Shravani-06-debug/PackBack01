import { it, expect } from "vitest";
import { log, verify } from "../src/lib/log";
import type { Event } from "@prisma/client";
import type { Tx } from "../src/lib/db";
it("detects historical edits", async () => {
  const rows: Event[] = [];
  const tx = {
    event: {
      findFirst: () => rows.at(-1),
      create: ({ data }: { data: Event }) => rows.push(data),
    },
  } as unknown as Tx;
  await log(tx, "one", "bag", "1", "open");
  await log(tx, "two", "bag", "1", "seal");
  expect(verify(rows)).toBe(true);
  rows[0].action = "changed";
  expect(verify(rows)).toBe(false);
});
