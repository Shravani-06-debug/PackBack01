"use client";
import { useState } from "react";
export default function Scanner({ code }: { code: string }) {
  const [message, set] = useState("");
  return (
    <div className="w-full">
      <label>
        Scan QR from camera or image
        <input
          type="file"
          accept="image/*"
          capture="environment"
          onChange={async (e) => {
            const field = e.currentTarget;
            const file = field.files?.[0];
            if (!file) return;
            const target = field.form?.elements.namedItem(
              "code",
            ) as HTMLInputElement;
            target.value = "";
            field.disabled = true;
            set("Reading label…");
            try {
              const { default: decode } = await import("jsqr");
              const bitmap = await createImageBitmap(file);
              const canvas = document.createElement("canvas");
              const scale = Math.min(
                1,
                1500 / Math.max(bitmap.width, bitmap.height),
              );
              canvas.width = Math.round(bitmap.width * scale);
              canvas.height = Math.round(bitmap.height * scale);
              const ctx = canvas.getContext("2d")!;
              ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
              bitmap.close();
              const result = decode(
                ctx.getImageData(0, 0, canvas.width, canvas.height).data,
                canvas.width,
                canvas.height,
              );
              if (!result) throw Error();
              if (result.data !== code) {
                set("Different bag. Use the matching intake card.");
                return;
              }
              target.value = code;
              set("Label verified · " + code);
            } catch {
              set("Could not read label. Try another photo or type the code.");
            } finally {
              field.disabled = false;
              field.value = "";
            }
          }}
        />
      </label>
      <p role="status">{message}</p>
    </div>
  );
}
