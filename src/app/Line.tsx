"use client";
import { useState, useRef } from "react";
import type { Material } from "@prisma/client";
import Form from "./Form";
export default function Line({
  items,
  id,
  nonce,
}: {
  items: (Material & { rate: string; enabled: boolean })[];
  id: string;
  nonce: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [material, set] = useState(items[0].id),
    [grade, change] = useState("A");
  return (
    <Form op="line" id={id}>
      <input type="hidden" name="key" value={nonce} />
      <label>
        Material
        <select name="material" onChange={(e) => set(e.target.value)}>
          {items.map((m) => (
            <option key={m.id} value={m.id} disabled={!m.enabled}>
              {m.icon} {m.name}
            </option>
          ))}
        </select>
      </label>
      <p>
        {items.find((m) => m.id === material)?.rate} · A 100% / B 70% / Reject
        0%
      </p>
      <label>
        Grade
        <select name="grade" onChange={(e) => change(e.target.value)}>
          <option>A</option>
          <option>B</option>
          <option>Reject</option>
        </select>
      </label>
      <label>
        Grams
        <input ref={input} required type="number" min="1" name="grams" />
      </label>
      <button
        type="button"
        onClick={() => {
          input.current!.value = String(500 + Math.floor(Math.random() * 5000));
        }}
      >
        Simulate scale
      </button>
      {items.find((m) => m.id === material)?.unit === "piece" && (
        <label>
          Pieces
          <input
            type="number"
            min="1"
            defaultValue={1}
            name="quantity"
            required
          />
        </label>
      )}
      {grade === "Reject" && (
        <label>
          Reason
          <input required name="reason" />
        </label>
      )}
      <button>Add line</button>
      <button name="submit" value="send">
        Add & send OTP
      </button>
    </Form>
  );
}
