"use client";

/* eslint-disable @next/next/no-img-element -- local data URL preview */
import { useRef, useState, type ReactNode } from "react";

async function load(file: File): Promise<{ img: HTMLImageElement; done: () => void }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
  return { img, done: () => URL.revokeObjectURL(url) };
}

function canvasOf(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext("2d")! };
}

/** Downscales to at most 480 px. PNG keeps transparency; a PNG that is too big becomes a JPEG. */
export async function toLogo(file: File): Promise<string> {
  const { img, done } = await load(file);
  try {
    const scale = Math.min(1, 480 / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const { canvas, ctx } = canvasOf(w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const png = canvas.toDataURL("image/png");
    if (png.length <= 380_000) return png;
    ctx.globalCompositeOperation = "destination-over";
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    done();
  }
}

/** Crops to a centred 256 px square JPEG. */
export async function toAvatar(file: File): Promise<string> {
  const { img, done } = await load(file);
  try {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const { canvas, ctx } = canvasOf(256, 256);
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 256, 256);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    done();
  }
}

/** A picture with buttons to choose, change or remove it; a round one is a face, and stands in the middle. The value travels in a hidden input. */
export function ImageField({
  name,
  label,
  hint,
  value,
  onChange,
  read,
  round = false,
  empty,
  text,
}: {
  name: string;
  label: string;
  hint: string;
  value: string | null;
  onChange: (value: string | null) => void;
  read: (file: File) => Promise<string>;
  round?: boolean;
  empty: ReactNode;
  text: { upload: string; change: string; remove: string; bad: string };
}) {
  const input = useRef<HTMLInputElement>(null);
  const [bad, setBad] = useState(false);
  return (
    <div className={round ? "flex flex-col items-center gap-4 text-center" : "flex items-center gap-4"}>
      <div
        className={`grid shrink-0 place-items-center overflow-hidden ${
          round ? "size-28 rounded-full bg-ink font-display text-4xl font-bold text-paper ring-4 ring-paper-dark" : `size-20 rounded-xl border bg-paper text-slate-400 ${value ? "border-line" : "border-dashed border-slate-300"}`
        }`}
      >
        {value ? <img src={value} alt="" className={round ? "size-full object-cover" : "max-h-full max-w-full object-contain p-1.5"} /> : empty}
      </div>
      <div className="min-w-0">
        <div className={`flex flex-wrap gap-2 ${round ? "justify-center" : ""}`}>
          <button type="button" onClick={() => input.current?.click()} aria-label={`${label}: ${value ? text.change : text.upload}`} className="btn-secondary px-3.5 py-1.5 text-[13px]">
            {value ? text.change : text.upload}
          </button>
          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              aria-label={`${label}: ${text.remove}`}
              className="rounded-lg px-3 py-1.5 text-[13px] font-semibold text-seal-700 hover:bg-seal-50"
            >
              {text.remove}
            </button>
          )}
        </div>
        <p className="mt-2 text-[13px] text-pretty text-slate-500">{hint}</p>
        {bad && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-seal-700">
            {text.bad}
          </p>
        )}
      </div>
      <input
        ref={input}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          try {
            onChange(await read(file));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
      <input type="hidden" name={name} value={value ?? ""} />
    </div>
  );
}
