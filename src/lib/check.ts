export type Fields = Record<string, string>;
export class InputError extends Error {}
export function check(ok: unknown, message?: string): asserts ok {
  if (!ok && message) throw new InputError(message);
  if (!ok) throw Error("Invalid operation");
}
