/** Browser only: downscales an image file and returns a PNG or JPEG data URL.
 *  PNG keeps transparency; large images fall back to JPEG to stay small. */
export async function resizeImage(file: File, maxSide = 1100, maxBytes = 600_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(img, 0, 0, w, h);
    let data = canvas.toDataURL("image/png");
    if (data.length > maxBytes) {
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, w, h);
      for (const q of [0.88, 0.75, 0.6]) {
        data = canvas.toDataURL("image/jpeg", q);
        if (data.length <= maxBytes) break;
      }
    }
    if (data.length > maxBytes) throw new Error("too big");
    return data;
  } finally {
    URL.revokeObjectURL(url);
  }
}
