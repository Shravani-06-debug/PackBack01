"use client";
import hi from "@/lib/hi.json";
import mr from "@/lib/mr.json";
import { useState, useTransition, ReactNode } from "react";
import { useRouter } from "next/navigation";
export default function Form({
  op,
  children,
  id,
}: {
  op: string;
  children: ReactNode;
  id?: string;
}) {
  const [msg, set] = useState(""),
    router = useRouter();
  const [pending, start] = useTransition();
  return (
    <form
      data-action={op}
      onSubmit={async (e) => {
        e.preventDefault();
        const el = e.currentTarget,
          data = new FormData(
            el,
            e.nativeEvent instanceof SubmitEvent
              ? e.nativeEvent.submitter
              : null,
          );
        data.set("op", op);
        if (id) data.set("id", id);
        set("Saving…");
        try {
          const r = await fetch("/api", { method: "POST", body: data });
          const result = await r.json();
          if (!r.ok) return set(result.error);
          el.reset();
          set(
            [
              "point",
              "price",
              "addPoint",
              "addUser",
              "reset",
              "withdraw",
              "door",
            ].includes(op)
              ? "Saved"
              : "",
          );
          start(() => router.refresh());
        } catch {
          set("No connection, not saved");
        }
      }}
    >
      <fieldset disabled={pending || msg === "Saving…"}>{children}</fieldset>
      <output
        className={msg === "Saved" ? "text-emerald-800" : ""}
        aria-live="polite"
      >
        {msg &&
          ((
            (document.cookie.includes("language=hi")
              ? hi
              : document.cookie.includes("language=mr")
                ? mr
                : {}) as Record<string, string>
          )[msg] ||
            msg)}
      </output>
    </form>
  );
}
