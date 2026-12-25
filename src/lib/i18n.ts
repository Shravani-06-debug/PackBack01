import { cookies } from "next/headers";
import hi from "./hi.json";
import mr from "./mr.json";
export async function translate(enabled = true) {
  const lang = (await cookies()).get("language")?.value;
  const dict: Record<string, string> = !enabled
    ? {}
    : lang === "hi"
      ? hi
      : lang === "mr"
        ? mr
        : {};
  return (s: string) => dict[s] ?? s;
}
