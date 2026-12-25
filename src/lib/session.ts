import { cookies } from "next/headers";
import { createHmac } from "node:crypto";
import { db, demo } from "./db";
export function token(id: string) {
  return (
    id +
    "." +
    createHmac("sha256", process.env.JWT_SECRET!).update(id).digest("hex")
  );
}
export async function current() {
  const value = (await cookies()).get("pb")?.value;
  if (!demo() || !value) return null;
  const id = value.split(".")[0];
  if (token(id) !== value) return null;
  return db.user.findFirst({ where: { id, active: true } });
}
