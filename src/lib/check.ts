export type Fields = Record<string, string>;
export function check(ok: unknown): asserts ok {
  if (!ok) throw Error("Invalid operation");
}
