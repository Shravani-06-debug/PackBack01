import { InputError } from "@/lib/check";
import { act } from "@/lib/actions";
import { cookies } from "next/headers";
import { z } from "zod";
import { db, demo } from "@/lib/db";
import { current, token } from "@/lib/session";
import { economics } from "@/lib/admin";
import { roles, seed } from "@/lib/seed";
export async function POST(req: Request) {
  try {
    if (
      !demo() ||
      new URL(req.headers.get("origin") || "").host !== req.headers.get("host")
    )
      throw Error();
    const f = z
      .record(z.string().max(60), z.string().max(500))
      .parse(Object.fromEntries(await req.formData()));
    const jar = await cookies();
    if (f.op === "language")
      jar.set("language", z.enum(["en", "hi", "mr"]).parse(f.language), {
        path: "/",
        sameSite: "strict",
      });
    else if (f.op === "logout") jar.delete("pb");
    else if (f.op === "login" || f.op === "switch" || f.op === "account") {
      if (f.op === "login" && f.otp !== "123456")
        throw new InputError("Incorrect demo OTP. Enter 123456.");
      const where =
        f.op === "login"
          ? {
              phone: z
                .string()
                .regex(/^\d{10}$/)
                .parse(f.phone),
            }
          : f.op === "account"
            ? { id: z.string().min(1).parse(f.account) }
            : { role: z.enum(roles).parse(f.role) };
      const preferred =
        f.op === "switch"
          ? await db.user.findFirst({
              where: { id: f.role + "0", role: f.role, active: true },
            })
          : null;
      const user =
        preferred ??
        (await db.user.findFirstOrThrow({
          where: { ...where, active: true },
          orderBy: { phone: "asc" },
        }));
      jar.set("pb", token(user.id), {
        httpOnly: true,
        sameSite: "strict",
        path: "/",
      });
    } else {
      const user = await current();
      if (!user) throw Error();
      if (user.role === "Admin") {
        if (f.op === "reset" && f.verify === "RESET") {
          await seed(true);
          return Response.json({});
        }
        if (f.op === "economics") return Response.json(economics(f));
      }
      return Response.json(
        (await db.$transaction((t) => act(t, user, f))) ?? {},
      );
    }
    return Response.json({});
  } catch (error) {
    return Response.json(
      {
        error:
          error instanceof InputError
            ? error.message
            : "Check your details and permissions, then try again.",
      },
      { status: 400 },
    );
  }
}
