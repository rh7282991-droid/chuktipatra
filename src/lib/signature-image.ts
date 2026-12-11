/**
 * Browser-only: turns a photo of a handwritten signature (pen on paper)
 * into a small transparent PNG with only the ink, cropped tight.
 *
 * Steps: downscale → grayscale → local (adaptive) threshold, so shadows and
 * uneven light don't count as ink → drop specks and paper edges → crop →
 * redraw the ink in dark blue on a transparent background.
 */

export type ExtractError = "empty" | "messy";
export type ExtractResult = { ok: true; dataUrl: string } | { ok: false; error: ExtractError };

/** Region of the source to use, in source pixels. */
export interface Crop {
  x: number;
  y: number;
  w: number;
  h: number;
}

const WORK_MAX_WIDTH = 1000; // pixels used for analysis
const OUT_MAX_W = 600; // final PNG size limits
const OUT_MAX_H = 200;
const INK = [15, 32, 90]; // dark blue, like a pen

export function extractSignature(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  crop: Crop = { x: 0, y: 0, w: sourceWidth, h: sourceHeight },
): ExtractResult {
  // 1. Draw the crop region into a working canvas.
  const scale = Math.min(1, WORK_MAX_WIDTH / crop.w);
  const w = Math.max(1, Math.round(crop.w * scale));
  const h = Math.max(1, Math.round(crop.h * scale));
  const work = document.createElement("canvas");
  work.width = w;
  work.height = h;
  const wctx = work.getContext("2d", { willReadFrequently: true })!;
  wctx.drawImage(source, crop.x, crop.y, crop.w, crop.h, 0, 0, w, h);
  const px = wctx.getImageData(0, 0, w, h).data;

  // 2. Luminance.
  const lum = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) {
    lum[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  }

  // 3. Integral image → local mean over a large window.
  const iw = w + 1;
  const integral = new Float64Array(iw * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += lum[y * w + x];
      integral[(y + 1) * iw + x + 1] = integral[y * iw + x + 1] + row;
    }
  }
  const r = Math.max(8, Math.round(Math.min(w, h) / 10));
  const K = 0.18; // ink must be this much darker than its surroundings
  const threshold = new Float32Array(w * h);
  const mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const sum =
        integral[y1 * iw + x1] - integral[y0 * iw + x1] - integral[y1 * iw + x0] + integral[y0 * iw + x0];
      const mean = sum / ((y1 - y0) * (x1 - x0));
      const t = mean * (1 - K);
      threshold[y * w + x] = t;
      // Also require some absolute darkness so faint paper texture is ignored.
      if (lum[y * w + x] < t && mean - lum[y * w + x] > 25) mask[y * w + x] = 1;
    }
  }

  // 4. Connected components: drop specks and long shapes on the border
  //    (paper edges, table, fingers).
  const label = new Int32Array(w * h);
  const stack = new Int32Array(w * h);
  const minArea = Math.max(4, Math.round(w * h * 0.00003));
  let next = 0;
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || label[start]) continue;
    next++;
    let top = 0;
    stack[top++] = start;
    label[start] = next;
    const members: number[] = [];
    let minX = w, minY = h, maxX = 0, maxY = 0;
    while (top) {
      const p = stack[--top];
      members.push(p);
      const x = p % w;
      const y = (p - x) / w;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const q = ny * w + nx;
          if (mask[q] && !label[q]) {
            label[q] = next;
            stack[top++] = q;
          }
        }
      }
    }
    const touchesBorder = minX === 0 || minY === 0 || maxX === w - 1 || maxY === h - 1;
    const spansEdge = maxX - minX > w * 0.6 || maxY - minY > h * 0.6;
    if (members.length < minArea || (touchesBorder && spansEdge)) {
      for (const p of members) mask[p] = 0;
    }
  }

  // 5. Bounding box of the ink that is left.
  let count = 0;
  let minX = w, minY = h, maxX = -1, maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (!mask[y * w + x]) continue;
      count++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  const ratio = count / (w * h);
  if (count === 0 || ratio < 0.001 || maxX - minX < w * 0.08) return { ok: false, error: "empty" };
  if (ratio > 0.3) return { ok: false, error: "messy" };

  // 6. Paint the ink on a transparent canvas, with soft edges.
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04) + 2;
  const bx = Math.max(0, minX - pad);
  const by = Math.max(0, minY - pad);
  const bw = Math.min(w, maxX + pad + 1) - bx;
  const bh = Math.min(h, maxY + pad + 1) - by;
  const ink = document.createElement("canvas");
  ink.width = bw;
  ink.height = bh;
  const ictx = ink.getContext("2d")!;
  const out = ictx.createImageData(bw, bh);
  for (let y = 0; y < bh; y++) {
    for (let x = 0; x < bw; x++) {
      const i = (y + by) * w + (x + bx);
      if (!mask[i]) continue;
      // Darker than the threshold → more opaque.
      const strength = Math.min(1, 0.45 + (threshold[i] - lum[i]) / 60);
      const o = (y * bw + x) * 4;
      out.data[o] = INK[0];
      out.data[o + 1] = INK[1];
      out.data[o + 2] = INK[2];
      out.data[o + 3] = Math.round(255 * strength);
    }
  }
  ictx.putImageData(out, 0, 0);

  // 7. Fit into the output size and export.
  const fit = Math.min(1, OUT_MAX_W / bw, OUT_MAX_H / bh);
  const final = document.createElement("canvas");
  final.width = Math.max(1, Math.round(bw * fit));
  final.height = Math.max(1, Math.round(bh * fit));
  const fctx = final.getContext("2d")!;
  fctx.imageSmoothingQuality = "high";
  fctx.drawImage(ink, 0, 0, final.width, final.height);
  return { ok: true, dataUrl: final.toDataURL("image/png") };
}

/** Loads an image file (e.g. from a phone camera) so it can be processed. */
export function loadImageFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image"));
    };
    img.src = url;
  });
}
