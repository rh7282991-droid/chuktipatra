"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Dict } from "@/lib/i18n";
import { extractSignature, loadImageFile, type ExtractResult } from "@/lib/signature-image";

/** Part of the camera frame the signer aims the signature into (fractions). */
const GUIDE = { x: 0.08, y: 0.25, w: 0.84, h: 0.5 };

type Mode = "idle" | "camera" | "done";

/**
 * Camera (or photo) capture of a handwritten signature. Puts the cleaned-up
 * PNG into a hidden `signature_image` input, so the surrounding form sends it.
 */
export function SignatureCapture({
  t,
  signerName,
  onChange,
}: {
  t: Dict["capture"];
  signerName: string;
  onChange: (hasImage: boolean) => void;
}) {
  const [mode, setMode] = useState<Mode>("idle");
  const [image, setImage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stopCamera = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  // Attach the stream once the <video> element is on screen.
  useEffect(() => {
    const video = videoRef.current;
    if (mode === "camera" && video && streamRef.current) {
      video.srcObject = streamRef.current;
      video.play().catch(() => {});
    }
  }, [mode]);

  function applyResult(result: ExtractResult) {
    if (!result.ok) {
      setError(result.error === "empty" ? t.empty : t.messy);
      return;
    }
    stopCamera();
    setImage(result.dataUrl);
    setError(null);
    setMode("done");
    onChange(true);
  }

  async function openCamera() {
    setError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setError(t.noCamera);
      return;
    }
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
        audio: false,
      });
      setMode("camera");
    } catch (e) {
      setError(e instanceof DOMException && e.name === "NotAllowedError" ? t.denied : t.noCamera);
    }
  }

  function takePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const vw = video.videoWidth;
    const vh = video.videoHeight;
    applyResult(
      extractSignature(video, vw, vh, {
        x: Math.round(vw * GUIDE.x),
        y: Math.round(vh * GUIDE.y),
        w: Math.round(vw * GUIDE.w),
        h: Math.round(vh * GUIDE.h),
      }),
    );
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      const img = await loadImageFile(file);
      applyResult(extractSignature(img, img.naturalWidth, img.naturalHeight));
    } catch {
      setError(t.badFile);
    } finally {
      setBusy(false);
    }
  }

  function retake() {
    setImage("");
    setMode("idle");
    onChange(false);
  }

  function cancelCamera() {
    stopCamera();
    setMode("idle");
  }

  return (
    <div className="space-y-3 rounded-lg border border-slate-200 p-4">
      <div>
        <p className="label mb-0">{t.title}</p>
        {mode !== "done" && <p className="mt-1 text-sm text-slate-600">{t.help}</p>}
      </div>

      <input type="hidden" name="signature_image" value={image} />
      {/* capture="environment" opens the back camera directly on phones */}
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={onFile}
      />

      {mode === "idle" && (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary" onClick={openCamera} disabled={busy}>
            📷 {t.openCamera}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
          >
            🖼 {busy ? t.processing : t.upload}
          </button>
        </div>
      )}

      {mode === "camera" && (
        <div className="space-y-2">
          <div className="relative overflow-hidden rounded-lg bg-black">
            <video ref={videoRef} playsInline muted className="block h-auto w-full" />
            <div
              className="pointer-events-none absolute rounded-md border-2 border-dashed border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)]"
              style={{
                left: `${GUIDE.x * 100}%`,
                top: `${GUIDE.y * 100}%`,
                width: `${GUIDE.w * 100}%`,
                height: `${GUIDE.h * 100}%`,
              }}
            />
            <p className="absolute inset-x-0 top-2 text-center text-xs font-medium text-white">
              {t.aim}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-primary" onClick={takePhoto}>
              {t.take}
            </button>
            <button type="button" className="btn-secondary" onClick={cancelCamera}>
              {t.cancel}
            </button>
          </div>
        </div>
      )}

      {mode === "done" && image && (
        <div className="space-y-2">
          <p className="text-sm text-slate-600">{t.preview}</p>
          <div className="rounded-lg border border-slate-200 bg-white px-4 pt-3 pb-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image} alt={t.title} className="mx-auto max-h-24 w-auto" />
            <div className="mt-1 border-t border-slate-300 pt-1 text-center text-xs text-slate-500">
              {signerName || "—"}
            </div>
          </div>
          <button type="button" className="btn-secondary" onClick={retake}>
            ↺ {t.retake}
          </button>
        </div>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </div>
  );
}
