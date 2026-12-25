"use client";
import { useState, useRef } from "react";
export default function Simulator({
  initial,
  result,
}: {
  initial: Record<string, number>;
  result: { margin: string; profit: string; target: string };
}) {
  const [out, set] = useState(result),
    [values, update] = useState(initial),
    [error, fail] = useState("");
  const version = useRef(0);
  return (
    <section>
      <h2>Economics simulator</h2>
      <p>All values are assumptions. Costs and sale prices are per kg.</p>
      <form
        className="grid grid-cols-2 gap-4 my-4"
        onChange={async (e) => {
          const data = new FormData(e.currentTarget),
            n = ++version.current;
          const target = e.nativeEvent.target;
          if (!(target instanceof HTMLInputElement)) return;
          update((v) => ({ ...v, [target.name]: Number(target.value) }));
          data.set("op", "economics");
          try {
            const r = await fetch("/api", { method: "POST", body: data });
            if (!r.ok) throw Error();
            const next = await r.json();
            if (n === version.current) {
              set(next);
              fail("");
            }
          } catch {
            if (n === version.current) fail("No connection, not saved");
          }
        }}
      >
        {Object.keys(initial).map((k) => {
          const monthly = ["fixed", "sponsor"].includes(k),
            volume = ["bulk", "household"].includes(k);
          return (
            <label key={k} className="capitalize">
              {k} · {volume ? "" : "₹"}
              {values[k]}
              {volume ? " t/mo" : monthly ? "/mo" : ""}
              <input
                className="accent-emerald-700 px-0"
                type="range"
                name={k}
                min="0"
                max={monthly ? 300000 : volume ? 200 : 40}
                step={monthly ? 1000 : volume ? 1 : 0.1}
                defaultValue={initial[k]}
              />
            </label>
          );
        })}
      </form>
      <output>{error}</output>
      <div aria-live="polite">
        <h3>
          {out.margin}/kg margin · {out.profit}/month profit
        </h3>
        Break-even volume · {out.target}
      </div>
    </section>
  );
}
