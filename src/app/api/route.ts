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
    else if (f.op === "login" || f.op === "switch") {
      if (f.op === "login") z.literal("123456").parse(f.otp);
      const where =
        f.op === "login"
          ? {
              phone: z
                .string()
                .regex(/^\d{10}$/)
                .parse(f.phone),
            }
          : { role: z.enum(roles).parse(f.role) };
      const user = await db.user.findFirstOrThrow({
        where: { ...where, active: true },
        orderBy: { phone: "asc" },
      });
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
  } catch {
    return Response.json(
      { error: "Check your details and permissions, then try again." },
      { status: 400 },
    );
  }
}
